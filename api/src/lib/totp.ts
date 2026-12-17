import { Secret, TOTP } from 'otpauth';

const ISSUER = 'DVL Express';

export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

function buildTotp(secretBase32: string, label: string): TOTP {
  return new TOTP({
    issuer: ISSUER,
    label,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
}

export function buildTotpUri(secretBase32: string, label: string): string {
  return buildTotp(secretBase32, label).toString();
}

export function verifyTotp(secretBase32: string, code: string): boolean {
  const totp = buildTotp(secretBase32, 'verify');
  return totp.validate({ token: code, window: 1 }) !== null;
}
