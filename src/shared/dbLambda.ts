import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { createRdsPostgres } from './rdsPostgres';

export type DbLambdaProps = {
  stackName: string;
  dbUsername?: string;
  stage: string;
};

export function createDbLambda(scope: Construct, props: DbLambdaProps) {
  // Create RDS and VPC
  const { rdsInstance, rdsSecurityGroup } = createRdsPostgres(scope, props);

  // Lambda function with access to RDS
  const dbLambda = new NodejsFunction(scope, `${props.stackName}-db-lambda`, {
    entry: 'src/lambda/dbHandler.ts', // Update this path to your handler
    runtime: cdk.aws_lambda.Runtime.NODEJS_18_X,
    environment: {
      PGHOST: rdsInstance.dbInstanceEndpointAddress,
      PGPORT: rdsInstance.dbInstanceEndpointPort,
      PGDATABASE: `${props.stackName}_db`,
      PGUSER: props.dbUsername || 'postgres',
      // Password should be retrieved securely, e.g., from Secrets Manager
    },
    vpc: rdsInstance.vpc,
    securityGroups: [rdsSecurityGroup],
    vpcSubnets: { subnetType: cdk.aws_ec2.SubnetType.PRIVATE_WITH_EGRESS },
  });

  // Grant Lambda access to connect to RDS
  rdsInstance.grantConnect(dbLambda);

  // Optionally, grant Lambda access to Secrets Manager for DB password

  return { dbLambda, rdsInstance };
}
