import 'dotenv/config';
import { createApp } from './app';
import { env } from './config/env';
import prisma from './lib/prisma';

async function main() {
  await prisma.$connect();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Delivery Tracker API running on port ${env.PORT}`);
  });
}

main().catch((error) => {
  console.error('Failed to start API:', error);
  process.exit(1);
});
