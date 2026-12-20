import 'dotenv/config';
import { createApp } from './app';
import { env } from './config/env';
import prisma from './lib/prisma';

// Safety net for environments where the pre-deploy migration step did not run.
async function ensureOnHoldEnum(): Promise<void> {
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ exists: boolean }>>(
      `SELECT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DeliveryStatus') AS exists`,
    );
    if (!rows[0]?.exists) return;
    await prisma.$executeRawUnsafe(
      `ALTER TYPE "DeliveryStatus" ADD VALUE IF NOT EXISTS 'ON_HOLD'`,
    );
  } catch (error) {
    console.warn('Could not ensure DeliveryStatus.ON_HOLD exists:', error);
  }
}

async function main() {
  await prisma.$connect();
  await ensureOnHoldEnum();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Delivery Tracker API running on port ${env.PORT}`);
  });
}

main().catch((error) => {
  console.error('Failed to start API:', error);
  process.exit(1);
});
