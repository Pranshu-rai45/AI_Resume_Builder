const nodemailer = require('nodemailer');
const { Resend } = require('resend');

let customProviderOverride = null;

const setEmailProviderForTesting = (provider) => {
  customProviderOverride = provider;
};

const isConfiguredValue = (val, placeholders = []) => {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !placeholders.some((p) => trimmed.toLowerCase().includes(p.toLowerCase()));
};

const hasValidResendConfig = () =>
  isConfiguredValue(process.env.RESEND_API_KEY, ['your_resend_api_key', 're_placeholder']);

const hasValidSmtpConfig = () =>
  isConfiguredValue(process.env.EMAIL_USER, ['your_email@gmail.com', 'example.com']) &&
  isConfiguredValue(process.env.EMAIL_PASS, ['your_app_password', 'changeme']);

const createTransporter = () => {
  const port = parseInt(process.env.EMAIL_PORT, 10) || 587;
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

const getFromAddress = () =>
  process.env.EMAIL_FROM || 'ResumeAI <onboarding@resend.dev>';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getSmtpFromAddress = () => {
  const configured = process.env.EMAIL_FROM || '';
  if (configured && !configured.toLowerCase().includes('@resend.dev')) {
    return configured;
  }
  return process.env.EMAIL_USER ? `ResumeAI <${process.env.EMAIL_USER}>` : getFromAddress();
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (customProviderOverride) {
    return customProviderOverride.sendEmail({ to, subject, html, text });
  }

  const from = getFromAddress();
  const plainText = text || html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  let resendFailure = null;

  // Primary: Resend HTTPS API (recommended for Render & cloud hosts when custom domain is verified)
  if (hasValidResendConfig()) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { data, error } = await resend.emails.send({
        from,
        to: [to],
        subject,
        html,
        text: plainText
      });

      if (!error) {
        if (process.env.NODE_ENV !== 'test') {
          console.log(`📧 Email sent via Resend: ${data?.id || 'ok'}`);
        }
        return { provider: 'resend', id: data?.id };
      }

      resendFailure = error.message || error.name || 'Unknown error';
      console.warn('⚠️ Resend delivery warning:', resendFailure);
    } catch (error) {
      resendFailure = error.message || 'Unknown error';
      console.warn('⚠️ Resend delivery warning:', resendFailure);
    }
  }

  // Fallback (or primary when Resend isn't configured): SMTP via Nodemailer
  if (hasValidSmtpConfig()) {
    try {
      const transporter = createTransporter();
      const info = await transporter.sendMail({
        from: getSmtpFromAddress(),
        to,
        subject,
        html,
        text: plainText
      });
      if (process.env.NODE_ENV !== 'test') {
        console.log(`📧 Email sent via SMTP: ${info.messageId}`);
      }
      return { provider: 'smtp', id: info.messageId };
    } catch (error) {
      console.error('❌ Email delivery error (SMTP):', error.code || error.message);
      const err = new Error('Email could not be sent. Please try again.');
      err.statusCode = 502;
      throw err;
    }
  }

  if (resendFailure) {
    console.error('❌ Email delivery error (Resend):', resendFailure);
    const err = new Error('Email could not be sent. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  console.error('❌ Email configuration error: Neither RESEND_API_KEY nor valid SMTP credentials (EMAIL_USER / EMAIL_PASS) are configured.');
  const configErr = new Error('Email delivery service is not configured on the server.');
  configErr.statusCode = 503;
  throw configErr;
};

const sendOtpEmail = async ({ to, name, otp, purposeLabel = 'verification', expiryMinutes = 5 }) => {
  const safeName = escapeHtml(name || 'there');
  const safePurpose = escapeHtml(purposeLabel);
  const safeOtp = escapeHtml(otp);

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><title>Your ResumeAI Verification Code</title></head>
    <body style="font-family: 'Inter', Arial, sans-serif; background-color: #F8F3EB; margin: 0; padding: 32px 16px; color: #292321;">
      <div style="max-width: 580px; margin: 0 auto; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E5D9C9; box-shadow: 0 8px 30px rgba(41, 35, 33, 0.08);">
        <div style="background: linear-gradient(135deg, #6B172B 0%, #521020 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #C6A15B;">
          <h1 style="color: #F8F3EB; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.02em;">ResumeAI</h1>
          <p style="color: #DFC690; margin: 6px 0 0; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase;">Security Verification</p>
        </div>
        <div style="padding: 36px 28px;">
          <p style="color: #292321; font-size: 16px; font-weight: 600; margin: 0 0 12px;">Hello ${safeName},</p>
          <p style="color: #625851; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
            Use the six-digit verification code below to complete your ${safePurpose} on ResumeAI:
          </p>
          <div style="background-color: #F8F3EB; border: 1.5px solid #C6A15B; border-radius: 12px; padding: 22px 16px; text-align: center; margin: 0 0 24px;">
            <span style="font-family: 'Courier New', monospace; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #6B172B; display: inline-block;">${safeOtp}</span>
          </div>
          <p style="color: #292321; font-size: 14px; font-weight: 600; margin: 0 0 16px;">
            ⏳ This code expires in ${expiryMinutes} minutes and can only be used once.
          </p>
          <div style="background-color: #F8F3EB; border-left: 4px solid #C87D28; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px;">
            <p style="color: #625851; font-size: 13px; line-height: 1.5; margin: 0;">
              <strong style="color: #292321;">Security Warning:</strong> Never share this code with anyone. ResumeAI support will never ask for your verification code or password.
            </p>
          </div>
          <p style="color: #625851; font-size: 13px; line-height: 1.6; margin: 0;">
            If you did not request this verification code, you can safely ignore this email—your account remains secure. If you suspect unauthorized activity, please change your password immediately.
          </p>
        </div>
        <div style="background-color: #292321; padding: 20px 28px; text-align: center;">
          <p style="color: #DFC690; font-size: 12px; font-weight: 600; margin: 0 0 4px;">ResumeAI — AI Resume Builder</p>
          <p style="color: #C9BAB2; font-size: 11px; margin: 0;">This is an automated security message. Please do not reply.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: 'Your ResumeAI Verification Code',
    html,
    text: `Hello ${name || 'there'}, your ResumeAI ${purposeLabel} verification code is ${otp}. It expires in ${expiryMinutes} minutes. Never share this code with anyone. If you did not request this code, please ignore this email.`
  });
};

const sendPasswordChangedEmail = async (email, name) => {
  const safeName = escapeHtml(name || 'there');
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><title>Password Changed</title></head>
    <body style="font-family: 'Inter', Arial, sans-serif; background-color: #F8F3EB; margin: 0; padding: 32px 16px; color: #292321;">
      <div style="max-width: 580px; margin: 0 auto; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E5D9C9;">
        <div style="background: linear-gradient(135deg, #6B172B 0%, #521020 100%); padding: 28px 24px; text-align: center; border-bottom: 3px solid #C6A15B;">
          <h1 style="color: #F8F3EB; margin: 0; font-size: 24px; font-weight: 700;">ResumeAI</h1>
        </div>
        <div style="padding: 32px 28px;">
          <h2 style="color: #6B172B; margin: 0 0 12px; font-size: 20px;">Password Changed Successfully</h2>
          <p style="color: #625851; font-size: 15px; line-height: 1.6;">Hi ${safeName},</p>
          <p style="color: #625851; font-size: 15px; line-height: 1.6;">
            Your ResumeAI account password was just updated, and all previous login sessions have been signed out for your protection.
          </p>
          <p style="color: #625851; font-size: 13px; line-height: 1.6; margin-top: 20px;">
            If you did not make this change, please contact support and recover your account immediately.
          </p>
        </div>
        <div style="background-color: #292321; padding: 18px 28px; text-align: center;">
          <p style="color: #C9BAB2; font-size: 11px; margin: 0;">© ${new Date().getFullYear()} ResumeAI. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  return sendEmail({
    to: email,
    subject: 'Your ResumeAI Password Was Changed',
    html
  });
};

const sendWelcomeEmail = async (email, name) => {
  const safeName = escapeHtml(name || 'there');
  const dashboardUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/dashboard`;
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><title>Welcome to ResumeAI</title></head>
    <body style="font-family: 'Inter', Arial, sans-serif; background-color: #F8F3EB; margin: 0; padding: 32px 16px; color: #292321;">
      <div style="max-width: 580px; margin: 0 auto; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E5D9C9;">
        <div style="background: linear-gradient(135deg, #6B172B 0%, #521020 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #C6A15B;">
          <h1 style="color: #F8F3EB; margin: 0; font-size: 26px; font-weight: 700;">ResumeAI</h1>
        </div>
        <div style="padding: 32px 28px;">
          <h2 style="color: #6B172B; margin: 0 0 12px;">Welcome, ${safeName}!</h2>
          <p style="color: #625851; font-size: 15px; line-height: 1.6;">Your ResumeAI account is verified and ready. Start building your dream resume with the power of AI!</p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${dashboardUrl}" style="background: linear-gradient(135deg, #6B172B, #521020); color: #FFFFFF; padding: 13px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 15px; display: inline-block;">Go to Dashboard →</a>
          </div>
        </div>
        <div style="background-color: #292321; padding: 18px 28px; text-align: center;">
          <p style="color: #C9BAB2; font-size: 11px; margin: 0;">© ${new Date().getFullYear()} ResumeAI. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  return sendEmail({ to: email, subject: 'Welcome to ResumeAI!', html });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  sendPasswordChangedEmail,
  sendWelcomeEmail,
  setEmailProviderForTesting
};
