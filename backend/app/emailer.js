import nodemailer from 'nodemailer';
import { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, APP_ORIGIN } from './config.js';

export async function send_verification_email(to_email, token) {
  if (!SMTP_HOST) return;
  const link = `${APP_ORIGIN}/verify?token=${encodeURIComponent(token)}`;
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: false,
    auth: SMTP_USER && SMTP_PASS ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: to_email,
    subject: 'Verify your PyChatX email',
    text: `Click to verify your account: ${link}`,
  });
}
