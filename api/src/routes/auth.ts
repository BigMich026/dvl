import { Router } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import prisma from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../lib/errors';
import {
  verifyPassword,
  hashPassword,
  decryptSecret,
  encryptSecret,
  generateToken,
  sha256,
} from '../lib/crypto';
import { generateTotpSecret, buildTotpUri, verifyTotp } from '../lib/totp';
import { signAccessToken, signMfaToken, requireAuth } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();

const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: false, message: 'Too many attempts. Please try again later.' },
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

// Step 1: verify email + password. When TOTP is required return a short-lived
// MFA challenge token; otherwise issue the access token directly.
router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AppError(401, 'Invalid credentials');
  }

  if (!env.TOTP_REQUIRED) {
    const token = signAccessToken({ id: user.id, email: user.email, role: user.role });
    await writeAudit({ userId: user.id, action: 'auth.login', target: user.email });
    res.json({
      status: true,
      data: {
        mfaRequired: false,
        token,
        user: { id: user.id, email: user.email, role: user.role },
      },
    });
    return;
  }

  const challengeToken = signMfaToken({ id: user.id, email: user.email, role: user.role });
  res.json({ status: true, data: { mfaRequired: true, challengeToken } });
});

const totpSchema = z.object({
  challengeToken: z.string().min(1),
  code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

// Step 2: verify the TOTP code against the challenge token, issue the access JWT.
router.post('/totp', authLimiter, async (req, res) => {
  if (!env.TOTP_REQUIRED) {
    throw new AppError(400, 'Two-factor authentication is disabled');
  }
  const { challengeToken, code } = totpSchema.parse(req.body);

  let payload: any;
  try {
    payload = jwt.verify(challengeToken, env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Invalid or expired challenge');
  }
  if (!payload || payload.purpose !== 'mfa' || typeof payload.sub !== 'string') {
    throw new AppError(401, 'Invalid challenge');
  }

  const user = await prisma.adminUser.findUnique({ where: { id: payload.sub } });
  if (!user) throw new AppError(401, 'Invalid challenge');

  const secret = decryptSecret(user.totpSecret);
  if (!verifyTotp(secret, code)) {
    throw new AppError(401, 'Invalid authentication code');
  }

  const token = signAccessToken({ id: user.id, email: user.email, role: user.role });
  await writeAudit({ userId: user.id, action: 'auth.login', target: user.email });

  res.json({
    status: true,
    data: { token, user: { id: user.id, email: user.email, role: user.role } },
  });
});

const inviteAcceptSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});

// Accept a one-time invite: create the account and return a TOTP setup URI.
router.post('/invite/accept', async (req, res) => {
  const { token, password } = inviteAcceptSchema.parse(req.body);

  const tokenHash = sha256(token);
  const invite = await prisma.invite.findUnique({ where: { tokenHash } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    throw new AppError(400, 'Invite is invalid or expired');
  }

  const existing = await prisma.adminUser.findUnique({ where: { email: invite.email } });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const totpSecret = generateTotpSecret();
  const user = await prisma.adminUser.create({
    data: {
      email: invite.email,
      passwordHash: hashPassword(password),
      totpSecret: encryptSecret(totpSecret),
      role: invite.role,
    },
  });

  await prisma.invite.update({ where: { id: invite.id }, data: { usedAt: new Date() } });
  await writeAudit({ userId: user.id, action: 'auth.invite_accept', target: user.email });

  res.status(201).json({
    status: true,
    data: {
      user: { id: user.id, email: user.email, role: user.role },
      totpUri: buildTotpUri(totpSecret, invite.email),
      totpSecret,
    },
  });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ status: true, data: { user: req.user } });
});

export default router;
