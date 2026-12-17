import crypto from 'node:crypto';
import prisma from './prisma';

// Crockford-style base32 alphabet (no I, L, O, U) for unambiguous tracking numbers.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RANDOM_PART_LENGTH = 8;

function randomTrackingNumber(): string {
  const bytes = crypto.randomBytes(RANDOM_PART_LENGTH);
  let suffix = '';
  for (let i = 0; i < RANDOM_PART_LENGTH; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `DT-${suffix}`;
}

export async function generateUniqueTrackingNumber(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = randomTrackingNumber();
    const existing = await prisma.delivery.findUnique({
      where: { trackingNumber: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error('Could not generate a unique tracking number');
}
