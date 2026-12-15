import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

/**
 * Configurable Mobile SMS OTP Provider Adapter (Twilio or MSG91).
 * Intentionally remains disabled until valid provider credentials AND actual
 * delivery testing are verified in the target environment.
 */
export function isSmsProviderConfigured() {
  if (!env.sms.enabled) return false;
  if (env.sms.provider === "twilio") {
    return Boolean(
      env.sms.twilioAccountSid &&
        env.sms.twilioAuthToken &&
        (env.sms.twilioFromNumber || env.sms.twilioVerifyServiceSid)
    );
  }
  if (env.sms.provider === "msg91") {
    return Boolean(env.sms.msg91AuthKey && env.sms.msg91TemplateId);
  }
  return false;
}

export function getSmsProviderStatus() {
  const configured = isSmsProviderConfigured();
  return {
    enabled: Boolean(env.sms.enabled && configured),
    configured,
    provider: env.sms.provider || "none",
    supportedProviders: ["twilio", "msg91"],
    reason: configured
      ? `SMS adapter configured for ${env.sms.provider.toUpperCase()}.`
      : "Mobile SMS OTP is disabled: valid Twilio or MSG91 credentials and delivery verification are not configured.",
  };
}

export async function sendSmsOtp({ mobile, otp }) {
  if (!env.sms.enabled || !isSmsProviderConfigured()) {
    throw new HttpError(
      503,
      "Mobile SMS OTP is disabled until a supported SMS provider (Twilio or MSG91) is configured and delivery-tested."
    );
  }

  const normalizedMobile = String(mobile || "").trim();
  if (!/^\+?[1-9]\d{7,14}$/.test(normalizedMobile.replace(/[\s-]/g, ""))) {
    throw new HttpError(400, "Enter a valid mobile number with country code");
  }

  if (env.sms.provider === "twilio") {
    const authHeader = Buffer.from(
      `${env.sms.twilioAccountSid}:${env.sms.twilioAuthToken}`
    ).toString("base64");
    const params = new URLSearchParams({
      To: normalizedMobile,
      From: env.sms.twilioFromNumber,
      Body: `Your Eduraksh verification code is ${otp}. Valid for 5 minutes.`,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.sms.twilioAccountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );
    if (!res.ok) {
      throw new HttpError(502, `Twilio SMS dispatch failed (${res.status})`);
    }
    return { provider: "twilio", accepted: true };
  }

  if (env.sms.provider === "msg91") {
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        authkey: env.sms.msg91AuthKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_id: env.sms.msg91TemplateId,
        mobile: normalizedMobile.replace(/^\+/, ""),
        otp,
      }),
    });
    if (!res.ok) {
      throw new HttpError(502, `MSG91 SMS dispatch failed (${res.status})`);
    }
    return { provider: "msg91", accepted: true };
  }

  throw new HttpError(503, "Unsupported SMS OTP provider configured");
}
