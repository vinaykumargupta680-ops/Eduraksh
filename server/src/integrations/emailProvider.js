import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

let customTransportOverride = null;

export function setMailTransportOverride(transport) {
  if (!["development", "test"].includes(env.nodeEnv)) {
    throw new Error("Mail transport override is disabled outside development/test.");
  }
  customTransportOverride = transport || null;
}

export function isEmailOtpConfigured() {
  return Boolean(customTransportOverride || env.smtp.enabled);
}

export function getEmailProviderStatus() {
  return {
    configured: isEmailOtpConfigured(),
    mode: isEmailOtpConfigured() ? "SMTP" : "UNCONFIGURED",
    hostConfigured: Boolean(env.smtp.host),
    credentialsConfigured: Boolean(
      (env.smtp.user && env.smtp.pass) || env.smtp.allowUnauth
    ),
    reason: isEmailOtpConfigured()
      ? "SMTP email OTP transport is configured."
      : "SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.",
  };
}

function createSmtpTransporter() {
  if (customTransportOverride) {
    return customTransportOverride;
  }
  if (!env.smtp.enabled) {
    throw new HttpError(
      503,
      "Email OTP delivery is unavailable: SMTP credentials are not configured on the server."
    );
  }
  const config = {
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 12000,
  };
  if (env.smtp.user && env.smtp.pass) {
    config.auth = {
      user: env.smtp.user,
      pass: env.smtp.pass,
    };
  }
  if (env.smtp.allowUnauth) {
    config.tls = { rejectUnauthorized: false };
  }
  return nodemailer.createTransport(config);
}

export function verifySmtpConnection() {
  const transporter = createSmtpTransporter();
  return transporter.verify().then(() => ({ ok: true, mode: "SMTP" }));
}

const PURPOSE_META = {
  register: {
    subject: "Eduraksh — Verify your email to create your account",
    heading: "Complete Your Eduraksh Registration",
    action: "create your new Eduraksh account",
  },
  login: {
    subject: "Eduraksh — Your One-Time Sign-In Code",
    heading: "Passwordless Student Sign-In",
    action: "sign in to your Eduraksh Student Workspace",
  },
  reset_password: {
    subject: "Eduraksh — Password Reset Verification Code",
    heading: "Reset Your Eduraksh Password",
    action: "reset your account password",
  },
  change_email: {
    subject: "Eduraksh — Confirm Your New Email Address",
    heading: "Verify New Email Address",
    action: "update the verified email address on your account",
  },
  verify_legacy_email: {
    subject: "Eduraksh — One-Time Email Verification Required",
    heading: "Verify Your Account Email",
    action: "complete mandatory one-time email verification for your account",
  },
};

export async function sendOtpEmail({
  to,
  otp,
  purpose,
  recipientName = "Student",
  expiresMinutes = 5,
}) {
  const meta = PURPOSE_META[purpose] || PURPOSE_META.login;
  const transporter = createSmtpTransporter();
  const safeName = String(recipientName || "User").replace(/[<>]/g, "");

  const textBody = [
    `Hello ${safeName},`,
    "",
    `Use the following 6-digit verification code to ${meta.action}:`,
    "",
    `    ${otp}`,
    "",
    `This code expires in ${expiresMinutes} minutes and can only be used once.`,
    "Security Warning: Never share this code with anyone. Eduraksh support or campus officers will never ask for your OTP.",
    "If you did not request this code, please ignore this email and review your account security.",
    "",
    "— Eduraksh APAAR Academic Verification Platform",
  ].join("\n");

  const htmlBody = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #F4F7FC; color: #0F254A;">
      <div style="background: #FFFFFF; border-radius: 18px; border: 1px solid #C7D8F4; padding: 28px;">
        <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #1D4ED8;">
          Eduraksh · Secure Identity Verification
        </p>
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #0F254A;">${meta.heading}</h2>
        <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.55; color: #3D5278;">
          Hello ${safeName}, enter this one-time 6-digit verification code to ${meta.action}:
        </p>
        <div style="margin: 18px 0; padding: 16px; border-radius: 14px; background: #0F254A; text-align: center;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 28px; font-weight: 800; letter-spacing: 0.28em; color: #FFFFFF;">
            ${otp}
          </span>
        </div>
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #556B8D;">
          This code expires in <strong>${expiresMinutes} minutes</strong> and works once.<br />
          <strong>Security Warning:</strong> Never share this OTP with anyone. Eduraksh or campus staff will never ask for your verification code.
        </p>
      </div>
    </div>
  `.trim();

  try {
    await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject: meta.subject,
      text: textBody,
      html: htmlBody,
    });
  } catch (err) {
    throw new HttpError(
      502,
      `Failed to send verification email via configured SMTP provider: ${err?.message || "SMTP error"}`
    );
  }
}
