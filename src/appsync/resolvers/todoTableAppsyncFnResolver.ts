import { util, type Context, DynamoDBGetItemRequest } from '@aws-appsync/utils';
import * as ddb from '@aws-appsync/utils/dynamodb';

export function request(ctx: Context<{ id: string }>): DynamoDBGetItemRequest {
  const { id } = ctx.args;
  return ddb.get({ key: { id } });
}

export function response(ctx: Context) {
  console.log('Context: ' + ctx);
  const { error, result } = ctx;
  if (error) {
    console.log('Error detected: ' + error.message);
    return util.appendError(error.message, error.type, result);
  }
  if (ctx.result.completed === 0) {
    ctx.result.completed = false;
  } else {
    ctx.result.completed = true;
  }
  return ctx.result;
}
