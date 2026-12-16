import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  setMailTransportOverride,
  verifySmtpConnection,
} from "../src/integrations/emailProvider.js";
import { getSmsProviderStatus, isSmsProviderConfigured, sendSmsOtp } from "../src/integrations/smsProvider.js";
import {
  createPkceChallenge,
  setGoogleTestOverrides,
  verifyGoogleIdToken,
} from "../src/services/googleAuthService.js";
import {
  generateSixDigitOtp,
  hashOtpValue,
} from "../src/services/otpService.js";
import { sendOtpEmail } from "../src/integrations/emailProvider.js";
import {
  parseCookies,
  setOAuthStateCookie,
  timingSafeStringEqual,
  verifyAndClearOAuthStateCookie,
} from "../src/utils/cookies.js";

afterEach(() => {
  setGoogleTestOverrides({});
  setMailTransportOverride(null);
});

describe("Eduraksh Google OAuth, OTP & Cookie Security Units", () => {
  it("parses cookies, validates timing-safe strings, and enforces HMAC-signed OAuth state cookies", () => {
    const parsed = parseCookies("eduraksh_sid=jwt123; eduraksh_csrf=abc%20def; other=1");
    assert.equal(parsed.eduraksh_sid, "jwt123");
    assert.equal(parsed.eduraksh_csrf, "abc def");
    assert.equal(timingSafeStringEqual("secret", "secret"), true);
    assert.equal(timingSafeStringEqual("secret", "wrong!"), false);

    let storedCookie = "";
    const mockRes = {
      cookie(name, val) {
        if (name === "eduraksh_oauth") storedCookie = `${name}=${encodeURIComponent(val)}`;
      },
      clearCookie() {},
    };

    setOAuthStateCookie(mockRes, "state-xyz-123");
    assert.ok(storedCookie.startsWith("eduraksh_oauth=state-xyz-123."));

    assert.equal(
      verifyAndClearOAuthStateCookie({ headers: { cookie: storedCookie } }, mockRes, "state-xyz-123"),
      true
    );
    assert.equal(
      verifyAndClearOAuthStateCookie({ headers: { cookie: storedCookie } }, mockRes, "tampered-state"),
      false
    );
    assert.equal(
      verifyAndClearOAuthStateCookie({ headers: { cookie: `${storedCookie}tamper` } }, mockRes, "state-xyz-123"),
      false
    );
  });

  it("computes S256 PKCE challenges, 6-digit OTPs, and keyed HMAC digests", () => {
    const challenge = createPkceChallenge("test-verifier-string");
    assert.ok(challenge.length >= 40);
    assert.equal(challenge.includes("="), false);

    const otp = generateSixDigitOtp();
    assert.match(otp, /^\d{6}$/);

    const h1 = hashOtpValue({
      challengeId: "otp-1",
      email: "student@eduraksh.edu.in",
      purpose: "login",
      otp: "123456",
    });
    const h2 = hashOtpValue({
      challengeId: "otp-1",
      email: "other@eduraksh.edu.in",
      purpose: "login",
      otp: "123456",
    });
    const h3 = hashOtpValue({
      challengeId: "otp-1",
      email: "student@eduraksh.edu.in",
      purpose: "reset_password",
      otp: "123456",
    });
    assert.notEqual(h1, "123456");
    assert.notEqual(h1, h2);
    assert.notEqual(h1, h3);
  });

  it("strictly validates Google ID token issuer, audience, expiry, nonce, and email_verified", async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 600;
    const baseClaims = {
      iss: "https://accounts.google.com",
      aud: "google-client-123",
      exp: futureExp,
      nonce: "nonce-ok",
      email_verified: true,
      sub: "google-sub-999",
      email: "User@University.edu",
      name: "Aditi Google",
    };

    // Valid token
    setGoogleTestOverrides({ tokenVerifier: async () => baseClaims });
    const ok = await verifyGoogleIdToken({
      idToken: "fake.jwt.token",
      expectedNonce: "nonce-ok",
      expectedAudience: "google-client-123",
    });
    assert.equal(ok.sub, "google-sub-999");
    assert.equal(ok.email, "user@university.edu");

    // Bad issuer
    setGoogleTestOverrides({ tokenVerifier: async () => ({ ...baseClaims, iss: "https://evil.example" }) });
    await assert.rejects(
      () => verifyGoogleIdToken({ idToken: "t", expectedAudience: "google-client-123" }),
      /issuer/i
    );

    // Audience mismatch
    setGoogleTestOverrides({ tokenVerifier: async () => ({ ...baseClaims, aud: "other-app" }) });
    await assert.rejects(
      () => verifyGoogleIdToken({ idToken: "t", expectedAudience: "google-client-123" }),
      /audience/i
    );

    // Expired
    setGoogleTestOverrides({ tokenVerifier: async () => ({ ...baseClaims, exp: Math.floor(Date.now() / 1000) - 10 }) });
    await assert.rejects(
      () => verifyGoogleIdToken({ idToken: "t", expectedAudience: "google-client-123" }),
      /expired/i
    );

    // Nonce mismatch
    setGoogleTestOverrides({ tokenVerifier: async () => ({ ...baseClaims, nonce: "wrong-nonce" }) });
    await assert.rejects(
      () => verifyGoogleIdToken({ idToken: "t", expectedNonce: "nonce-ok", expectedAudience: "google-client-123" }),
      /nonce/i
    );

    // Unverified Google email
    setGoogleTestOverrides({ tokenVerifier: async () => ({ ...baseClaims, email_verified: false }) });
    await assert.rejects(
      () => verifyGoogleIdToken({ idToken: "t", expectedAudience: "google-client-123" }),
      /verified Google email/i
    );
  });

  it("keeps Mobile SMS OTP explicitly disabled without valid provider credentials & testing", async () => {
    assert.equal(isSmsProviderConfigured(), false);
    const status = getSmsProviderStatus();
    assert.equal(status.enabled, false);
    assert.equal(status.configured, false);
    assert.deepEqual(status.supportedProviders, ["twilio", "msg91"]);
    await assert.rejects(() => sendSmsOtp({ mobile: "+919810012345", otp: "123456" }), /disabled/i);
  });

  it("never falls back to simulated OTP delivery when SMTP transport fails", async () => {
    setMailTransportOverride({
      async verify() {
        return true;
      },
      async sendMail() {
        throw new Error("Simulated SMTP socket timeout");
      },
    });
    assert.deepEqual(await verifySmtpConnection(), { ok: true, mode: "SMTP" });
    await assert.rejects(
      () =>
        sendOtpEmail({
          to: "student@eduraksh.edu.in",
          otp: "654321",
          purpose: "login",
          recipientName: "Test Student",
        }),
      /Failed to send verification email via configured SMTP provider/i
    );
  });
});
