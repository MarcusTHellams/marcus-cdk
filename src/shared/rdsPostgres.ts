import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import {
  Vpc,
  Instance,
  InstanceType,
  InstanceClass,
  InstanceSize,
  SubnetType,
  SecurityGroup,
  Peer,
  Port,
} from 'aws-cdk-lib/aws-ec2';

export type RdsPostgresProps = {
  stackName: string;
  dbUsername?: string;
  stage: string;
};

export function createRdsPostgres(scope: Construct, props: RdsPostgresProps) {
  // Helper to create a secret with DB connection info
  function createDbSecret() {
    return new cdk.aws_secretsmanager.Secret(
      scope,
      `${props.stackName}-db-connection-secret`,
      {
        secretObjectValue: {
          host: cdk.SecretValue.unsafePlainText(
            rdsInstance.dbInstanceEndpointAddress,
          ),
          port: cdk.SecretValue.unsafePlainText(
            rdsInstance.dbInstanceEndpointPort,
          ),
          dbname: cdk.SecretValue.unsafePlainText(`${props.stackName}_db`),
          username: cdk.SecretValue.unsafePlainText(
            props.dbUsername || 'postgres',
          ),
          password:
            rdsInstance.secret?.secretValue ??
            cdk.SecretValue.unsafePlainText(''),
        },
      },
    );
  }
  // Create a custom VPC for RDS
  const vpc = new Vpc(scope, `${props.stackName}-custom-vpc`, {
    maxAzs: 2,
    natGateways: 1,
    subnetConfiguration: [
      {
        name: 'private-egress',
        subnetType: SubnetType.PRIVATE_WITH_EGRESS,
      },
      {
        name: 'public',
        subnetType: SubnetType.PUBLIC,
      },
    ],
  });

  const rdsSecurityGroup = new SecurityGroup(
    scope,
    `${props.stackName}-rds-sg`,
    {
      vpc,
      description: 'Allow inbound PostgreSQL access from bastion host',
      allowAllOutbound: true,
    },
  );

  // Security group for Bastion host
  const bastionSecurityGroup = new SecurityGroup(
    scope,
    'BastionSecurityGroup',
    {
      vpc,
      description: 'Allow SSH access from your IP',
      allowAllOutbound: true,
    },
  );
  // No SSH ingress needed for SSM Session Manager

  // Allow Bastion to access RDS
  rdsSecurityGroup.addIngressRule(
    bastionSecurityGroup,
    Port.tcp(15432),
    'Allow PostgreSQL from Bastion',
  );

  const rdsInstance = new cdk.aws_rds.DatabaseInstance(
    scope,
    `${props.stackName}-postgres-rds`,
    {
      engine: cdk.aws_rds.DatabaseInstanceEngine.postgres({
        version: cdk.aws_rds.PostgresEngineVersion.VER_15,
      }),
      instanceType: cdk.aws_ec2.InstanceType.of(
        cdk.aws_ec2.InstanceClass.T3,
        cdk.aws_ec2.InstanceSize.MICRO,
      ),
      vpc,
      vpcSubnets: { subnetType: cdk.aws_ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [rdsSecurityGroup],
      publiclyAccessible: false,
      allocatedStorage: 20,
      storageType: cdk.aws_rds.StorageType.GP2,
      databaseName: `${props.stage}DB`,
      credentials: cdk.aws_rds.Credentials.fromGeneratedSecret(
        props.dbUsername || 'postgres',
      ),
      backupRetention: cdk.Duration.days(7),
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      deletionProtection: false,
      multiAz: false,
    },
  );

  const dbSecret = createDbSecret();

  // Bastion host in public subnet with SSM permissions
  const bastionHost = new Instance(scope, 'BastionHost', {
    vpc,
    vpcSubnets: { subnetType: cdk.aws_ec2.SubnetType.PUBLIC },
    instanceType: InstanceType.of(InstanceClass.T3, InstanceSize.MICRO),
    machineImage: cdk.aws_ec2.MachineImage.latestAmazonLinux2(),
    securityGroup: bastionSecurityGroup,
  });

  // Attach SSM managed policy to Bastion host
  bastionHost.role.addManagedPolicy(
    cdk.aws_iam.ManagedPolicy.fromAwsManagedPolicyName(
      'AmazonSSMManagedInstanceCore',
    ),
  );

  // Outputs
  new cdk.CfnOutput(scope, 'RdsEndpoint', {
    value: rdsInstance.dbInstanceEndpointAddress,
    description: 'RDS PostgreSQL endpoint (private)',
  });
  new cdk.CfnOutput(scope, 'BastionHostInstructions', {
    value:
      'Use AWS SSM Session Manager to connect: aws ssm start-session --target <bastion-instance-id>. For port forwarding: aws ssm start-session --target <bastion-instance-id> --document-name AWS-StartPortForwardingSession --parameters "portNumber"=["5432"],"localPortNumber"=["5432"]',
    description: 'Instructions for connecting to Bastion host via SSM',
  });

  return { rdsInstance, rdsSecurityGroup, dbSecret };
}
