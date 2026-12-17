import 'dotenv/config';
import prisma from '../src/lib/prisma';
import { hashPassword, encryptSecret } from '../src/lib/crypto';
import { generateTotpSecret, buildTotpUri } from '../src/lib/totp';

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@dvlexpress.services';
  const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists — skipping.`);
    return;
  }

  const totpSecret = generateTotpSecret();
  const user = await prisma.adminUser.create({
    data: {
      email,
      passwordHash: hashPassword(password),
      totpSecret: encryptSecret(totpSecret),
      role: 'ADMIN',
    },
  });

  console.log('Created admin user:');
  console.log(`  Email:    ${user.email}`);
  console.log(`  Password: ${password}`);
  console.log('\nAdd this to your authenticator app (TOTP):');
  console.log(`  URI:    ${buildTotpUri(totpSecret, email)}`);
  console.log(`  Secret: ${totpSecret}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
