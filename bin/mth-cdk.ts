#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { MthCdkStack } from '../lib/mth-cdk-stack';

const app = new cdk.App();
const stage = app.node.getContext('stage') || 'dev';
const stackName = `mth-cdk-${stage}`;
new MthCdkStack(app, 'MthCdkStack', {
  stage,
  stackName,
});
