import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { AppsyncFunction, GraphqlApi, Resolver } from 'aws-cdk-lib/aws-appsync';
import { join } from 'node:path';
import { Table } from 'aws-cdk-lib/aws-dynamodb';
import { inlineBuilder } from '../src/shared/inlineBuilder';
import { createRdsPostgres } from '../src/shared/rdsPostgres';

type MthCdkStackProps = {
  stage: string;
} & cdk.StackProps & { stackName: string };

export class MthCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: MthCdkStackProps) {
    super(scope, id, props);
    const stage = props?.stage || 'dev';
    const stackName = props?.stackName || 'stack-name';

    const apiName = `${stackName}-appsync-api`;
    const api = new GraphqlApi(this, apiName, {
      name: apiName,
      definition: cdk.aws_appsync.Definition.fromFile(
        join(__dirname, '../src/appsync/schema.graphql'),
      ),
      logConfig: {
        fieldLogLevel: cdk.aws_appsync.FieldLogLevel.ALL
      },
      xrayEnabled: true,
      authorizationConfig: {
        defaultAuthorization: {
          authorizationType: cdk.aws_appsync.AuthorizationType.IAM,
        },
      },
    });

    const tableName = `${stackName}-todo-table`;
    const table = new Table(this, tableName, {
      tableName,
      partitionKey: {
        name: 'id',
        type: cdk.aws_dynamodb.AttributeType.STRING,
      },
      billingMode: cdk.aws_dynamodb.BillingMode.PROVISIONED,
      readCapacity: 2,
      writeCapacity: 4,
      deletionProtection: false,
    });

    const tableDataSourceName = 'todoTableDataSource';
    const tableDataSource = api.addDynamoDbDataSource(
      tableDataSourceName,
      table,
    );

    const tableAppsyncFnName = `tableAppsyncFnName`;
    const tableAppsyncFn = new AppsyncFunction(this, tableAppsyncFnName, {
      api,
      dataSource: tableDataSource,
      name: tableAppsyncFnName,
      description: 'Appsync Function for todo table data source',
      runtime: cdk.aws_appsync.FunctionRuntime.JS_1_0_0,
      code: cdk.aws_appsync.Code.fromInline(
        inlineBuilder({
          entryPoint: join(
            __dirname,
            '../src/appsync/resolvers/todoTableAppsyncFnResolver.ts',
          ),
          sourceMap: 'inline',
        }),
      ),
    });
    const resolverName = `${stackName}-todo-resolver`;
    new Resolver(this, resolverName, {
      api,
      typeName: 'Query',
      fieldName: 'getTodo',
      pipelineConfig: [tableAppsyncFn],
      runtime: cdk.aws_appsync.FunctionRuntime.JS_1_0_0,
      code: cdk.aws_appsync.Code.fromInline(`
          export function request(ctx) {
            ctx.stash.resource = '/types/query/getTodo';
            return {};
          }

          export function response(ctx) {
            return ctx.result;
          }
        `),
    });

    // const { rdsInstance, rdsSecurityGroup, dbSecret } = createRdsPostgres(this, {
    //   stackName,
    //   dbUsername: 'mhellams',
    //   stage,
    // });

    // // Lambda function to access RDS using Prisma and credentials from Secrets Manager
    // const dbLambda = new cdk.aws_lambda_nodejs.NodejsFunction(this, `${stackName}-db-lambda`, {
    //   entry: join(__dirname, '../src/lambda/dbHandler.ts'),
    //   runtime: cdk.aws_lambda.Runtime.NODEJS_18_X,
    //   vpc: rdsInstance.vpc,
    //   securityGroups: [rdsSecurityGroup],
    //   vpcSubnets: { subnetType: cdk.aws_ec2.SubnetType.PRIVATE_WITH_EGRESS },
    //   environment: {
    //     DB_SECRET_ARN: dbSecret.secretArn,
    //   },
    // });

    // Grant Lambda permission to read the secret
    // dbSecret.grantRead(dbLambda);
    // Grant Lambda permission to connect to RDS
    // rdsInstance.grantConnect(dbLambda);

    // END OF CONSTRUCTOR
  }
}
