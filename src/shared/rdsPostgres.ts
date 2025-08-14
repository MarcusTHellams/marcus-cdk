import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';

export type RdsPostgresProps = {
  stackName: string;
  dbUsername?: string;
  stage: string;
};

export function createRdsPostgres(scope: Construct, props: RdsPostgresProps) {
  // Helper to create a secret with DB connection info
  function createDbSecret() {
    return new cdk.aws_secretsmanager.Secret(scope, `${props.stackName}-db-connection-secret`, {
      secretObjectValue: {
        host: cdk.SecretValue.unsafePlainText(rdsInstance.dbInstanceEndpointAddress),
        port: cdk.SecretValue.unsafePlainText(rdsInstance.dbInstanceEndpointPort),
        dbname: cdk.SecretValue.unsafePlainText(`${props.stackName}_db`),
        username: cdk.SecretValue.unsafePlainText(props.dbUsername || 'postgres'),
        password: rdsInstance.secret?.secretValue ?? cdk.SecretValue.unsafePlainText(''),
      },
    });
  }
  // Create a custom VPC for RDS
  const vpc = new cdk.aws_ec2.Vpc(scope, `${props.stackName}-custom-vpc`, {
    maxAzs: 2,
    natGateways: 1,
    subnetConfiguration: [
      {
        name: 'private-egress',
        subnetType: cdk.aws_ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      {
        name: 'public',
        subnetType: cdk.aws_ec2.SubnetType.PUBLIC,
      },
    ],
  });

  const rdsSecurityGroup = new cdk.aws_ec2.SecurityGroup(scope, `${props.stackName}-rds-sg`, {
    vpc,
    description: 'Allow PostgreSQL access from laptop only',
    allowAllOutbound: true,
  });
  // Replace '1.2.3.4' with your laptop's public IP
  rdsSecurityGroup.addIngressRule(
    cdk.aws_ec2.Peer.ipv4('136.226.107.105/32'),
    cdk.aws_ec2.Port.tcp(5432),
    'Allow PostgreSQL from laptop'
  );

  const rdsInstance = new cdk.aws_rds.DatabaseInstance(scope, `${props.stackName}-postgres-rds`, {
    engine: cdk.aws_rds.DatabaseInstanceEngine.postgres({ version: cdk.aws_rds.PostgresEngineVersion.VER_15 }),
    instanceType: cdk.aws_ec2.InstanceType.of(cdk.aws_ec2.InstanceClass.T3, cdk.aws_ec2.InstanceSize.MICRO),
    vpc,
    vpcSubnets: { subnetType: cdk.aws_ec2.SubnetType.PRIVATE_WITH_EGRESS },
    securityGroups: [rdsSecurityGroup],
    publiclyAccessible: false,
    allocatedStorage: 20,
    storageType: cdk.aws_rds.StorageType.GP2,
    databaseName: `${props.stage}DB`,
    credentials: cdk.aws_rds.Credentials.fromGeneratedSecret(props.dbUsername || 'postgres'),
    backupRetention: cdk.Duration.days(7),
    removalPolicy: cdk.RemovalPolicy.DESTROY,
    deletionProtection: false,
    multiAz: false,
  });

  const dbSecret = createDbSecret();
  return { rdsInstance, rdsSecurityGroup, dbSecret };
}
