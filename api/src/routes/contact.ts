import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from '../lib/errors';

// node-mailjet is CommonJS without clean TS types; require it to keep typing simple.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Mailjet = require('node-mailjet');

const router = Router();

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('A valid email is required').max(200),
  message: z.string().trim().min(1, 'Message is required').max(5000),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

router.post('/', async (req, res) => {
  const { name, email, message } = contactSchema.parse(req.body);

  if (!env.MJ_APIKEY_PUBLIC || !env.MJ_APIKEY_PRIVATE) {
    throw new AppError(500, 'Email service is not configured');
  }

  const html = `
    <div style="max-width:600px;margin:40px auto;background:#fff;padding:30px;border-radius:10px;box-shadow:0 2px 5px rgba(0,0,0,.1);">
      <h2 style="font-size:24px;margin-bottom:20px;">Client Details</h2>
      <p><strong>Name:</strong><br/>${escapeHtml(name)}</p>
      <p><strong>Email:</strong><br/>${escapeHtml(email)}</p>
      <p><strong>Message:</strong><br/>${escapeHtml(message)}</p>
    </div>`;

  const mailjet = Mailjet.connect(env.MJ_APIKEY_PUBLIC, env.MJ_APIKEY_PRIVATE);
  await mailjet.post('send', { version: 'v3.1' }).request({
    Messages: [
      {
        From: { Email: env.CONTACT_FROM_EMAIL, Name: 'DVL Express Support' },
        To: [{ Email: env.CONTACT_TO_EMAIL, Name: 'DVL Express Support' }],
        ReplyTo: { Email: email, Name: name },
        Subject: `Contact Form Submission — ${name}`,
        TextPart: 'DVL Express Contact Form',
        HTMLPart: html,
      },
    ],
  });

  res.json({ status: true, message: 'Form submitted successfully!' });
});

export default router;
