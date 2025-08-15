// Lambda handler using Prisma ORM and AWS Secrets Manager for RDS credentials
import { PrismaClient } from '@prisma/client';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const secretsClient = new SecretsManagerClient({});

async function getDbCredentials(secretId: string) {
  const command = new GetSecretValueCommand({ SecretId: secretId });
  const response = await secretsClient.send(command);
  if (!response.SecretString) throw new Error('No secret string found');
  return JSON.parse(response.SecretString);
}

export const handler = async (event: any) => {
  // Replace with your actual secret ARN or name
  const secretId = process.env.DB_SECRET_ARN || 'your-db-secret-arn';
  let prisma: PrismaClient | undefined;
  try {
    const creds = await getDbCredentials(secretId);
    // Build connection string
    const url = `postgresql://${creds.username}:${creds.password}@${creds.host}:${creds.port}/${creds.dbname}`;
    prisma = new PrismaClient({ datasources: { db: { url } } });
    // Example query: get all users (replace with your model/table)
    const users = await prisma.user.findMany();
    return {
      statusCode: 200,
      body: JSON.stringify(users),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: (error as Error).message }),
    };
  } finally {
    if (prisma) await prisma.$disconnect();
  }
};

// Note: Set DB_SECRET_ARN in Lambda environment variables or update the secretId above.
