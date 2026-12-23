import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { assessSecretPolicy } from "../src/config/env.js";
import {
  setMailTransportOverride,
  verifySmtpConnection,
} from "../src/integrations/emailProvider.js";
import { getSmsProviderStatus, isSmsProviderConfigured, sendSmsOtp } from "../src/integrations/smsProvider.js";
import { buildSafeSessionUser } from "../src/middleware/auth.js";
import { errorHandler, sanitizePublicError } from "../src/middleware/errorHandler.js";
import {
  validateAndDecodeDataUrl,
  validateDocumentMagicBytes,
} from "../src/middleware/upload.js";
import {
  computeKeyedApaarHmac,
  verifyApaarHashMatch,
} from "../src/services/integrityService.js";
import {
  maskVerificationToken,
  sanitizeDownloadFilename,
  sanitizeHistoricalTokenText,
} from "../src/utils/apaar.js";
import { inspectZipDecompressionLimits } from "../src/utils/bulkImportParser.js";
import {
  createPkceChallenge,
  setGoogleTestOverrides,
  validateGoogleOnboardingInput,
  verifyGoogleIdToken,
} from "../src/services/googleAuthService.js";
import {
  generateSixDigitOtp,
  hashOtpValue,
} from "../src/services/otpService.js";
import { sendOtpEmail } from "../src/integrations/emailProvider.js";
import {
  parseCookies,
  readPendingRegistrationCookie,
  setOAuthStateCookie,
  setPendingRegistrationCookies,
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

  it("enforces HMAC signing on pending Google registration cookies and rejects tampering", () => {
    const cookieHeaderParts = [];
    let pendingCookie = "";
    const mockRes = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      cookie(name, val) {
        const entry = `${name}=${encodeURIComponent(val)}`;
        cookieHeaderParts.push(entry);
        if (name === "eduraksh_pending_reg") pendingCookie = entry;
      },
      clearCookie() {},
    };

    setPendingRegistrationCookies(mockRes, {
      pendingId: "grp-test-pending-01",
      csrfToken: "csrf-pending-abc",
    });

    const cookieHeader = cookieHeaderParts.join("; ");
    assert.ok(pendingCookie.startsWith("eduraksh_pending_reg=grp-test-pending-01."));
    assert.equal(
      readPendingRegistrationCookie({ headers: { cookie: cookieHeader } }),
      "grp-test-pending-01"
    );
    assert.equal(
      readPendingRegistrationCookie({ headers: { cookie: `${pendingCookie}bad` } }),
      ""
    );
    assert.equal(readPendingRegistrationCookie({ headers: {} }), "");
  });

  it("validates mandatory Google onboarding fields strictly and normalizes safe output", () => {
    assert.throws(
      () =>
        validateGoogleOnboardingInput({
          name: "A",
          dob: "2004-06-15",
          mobile: "9876543210",
          acceptedTerms: true,
          acceptedPrivacy: true,
        }),
      /Full name/i
    );
    assert.throws(
      () =>
        validateGoogleOnboardingInput({
          name: "Ananya Sharma",
          dob: "2099-01-01",
          mobile: "9876543210",
          acceptedTerms: true,
          acceptedPrivacy: true,
        }),
      /Date of birth cannot be in the future/i
    );
    assert.throws(
      () =>
        validateGoogleOnboardingInput({
          name: "Ananya Sharma",
          dob: "2004-06-15",
          mobile: "12345",
          acceptedTerms: true,
          acceptedPrivacy: true,
        }),
      /10 and 15 digits/i
    );
    assert.throws(
      () =>
        validateGoogleOnboardingInput({
          name: "Ananya Sharma",
          dob: "2004-06-15",
          mobile: "+91 98765 43210",
          acceptedTerms: false,
          acceptedPrivacy: true,
        }),
      /Terms and Conditions/i
    );
    assert.throws(
      () =>
        validateGoogleOnboardingInput({
          name: "Ananya Sharma",
          dob: "2004-06-15",
          mobile: "+91 98765 43210",
          acceptedTerms: true,
          acceptedPrivacy: false,
        }),
      /Privacy Policy/i
    );

    const valid = validateGoogleOnboardingInput({
      name: "  Ananya Sharma  ",
      dob: "2004-06-15",
      gender: "female",
      mobile: "+91 98765-43210",
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
    assert.deepEqual(valid, {
      name: "Ananya Sharma",
      dob: "2004-06-15",
      gender: "Female",
      mobile: "+919876543210",
      acceptedTerms: true,
      acceptedPrivacy: true,
    });

    const safeIncomplete = buildSafeSessionUser({
      id: "usr-1",
      name: "Incomplete User",
      email: "inc@eduraksh.test",
      role: "student",
      googleSub: "sub-123",
      onboardingRequired: true,
      mobileVerified: true,
    });
    assert.equal(safeIncomplete.onboardingRequired, true);
    assert.equal(safeIncomplete.googleLinked, true);
  });

  it("enforces Phase 2.3 production secret policy and legacy verification eligibility flags", () => {
    const devWeak = assessSecretPolicy({
      nodeEnv: "development",
      jwtSecret: "eduraksh-dev-secret-change-this-in-production",
      sessionSecret: "eduraksh-dev-secret-change-this-in-production",
      sessionSecretExplicit: false,
      otpHmacSecret: "short",
      otpHmacExplicit: false,
      apaarHmacSecret: "",
      apaarHmacExplicit: false,
    });
    assert.equal(devWeak.productionReadySecrets, false);
    assert.equal(devWeak.otpHmacExplicit, false);
    assert.equal(devWeak.apaarHmacExplicit, false);
    assert.equal(devWeak.sessionSecretExplicit, false);
    assert.equal(devWeak.qrTokenStrategy, "OPAQUE_CSPRNG_192BIT_DB_REVOCABLE");

    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "x".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: false,
          otpHmacSecret: "y".repeat(48),
          otpHmacExplicit: true,
          apaarHmacSecret: "p".repeat(48),
          apaarHmacExplicit: true,
        }),
      /SESSION_SECRET must be explicitly configured/i
    );
    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "x".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: true,
          otpHmacSecret: "y".repeat(48),
          otpHmacExplicit: false,
          apaarHmacSecret: "p".repeat(48),
          apaarHmacExplicit: true,
        }),
      /OTP_HMAC_SECRET must be explicitly configured/i
    );
    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "x".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: true,
          otpHmacSecret: "y".repeat(48),
          otpHmacExplicit: true,
          apaarHmacSecret: "",
          apaarHmacExplicit: false,
        }),
      /APAAR_HMAC_SECRET must be explicitly configured/i
    );
    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "z".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: true,
          otpHmacSecret: "z".repeat(48),
          otpHmacExplicit: true,
          apaarHmacSecret: "p".repeat(48),
          apaarHmacExplicit: true,
        }),
      /OTP_HMAC_SECRET must be distinct from JWT_SECRET/i
    );
    const prodReady = assessSecretPolicy({
      nodeEnv: "production",
      jwtSecret: "a".repeat(48),
      sessionSecret: "s".repeat(48),
      sessionSecretExplicit: true,
      otpHmacSecret: "b".repeat(48),
      otpHmacExplicit: true,
      apaarHmacSecret: "c".repeat(48),
      apaarHmacExplicit: true,
    });
    assert.equal(prodReady.productionReadySecrets, true);
    assert.equal(prodReady.issues.length, 0);

    const legacyStudent = buildSafeSessionUser({
      id: "usr-leg-stu",
      name: "Legacy Student",
      email: "leg@eduraksh.test",
      role: "student",
      emailVerified: false,
      isDemo: false,
    });
    assert.equal(legacyStudent.emailVerificationRequired, true);

    const demoCollege = buildSafeSessionUser({
      id: "usr-demo-inst",
      name: "Demo College",
      email: "institute@eduraksh.edu.in",
      role: "institute",
      emailVerified: false,
      isDemo: true,
    });
    assert.equal(demoCollege.emailVerificationRequired, false);

    const rolloutAdmin = buildSafeSessionUser({
      id: "usr-admin-real",
      name: "Rollout Admin",
      email: "admin.real@eduraksh.edu.in",
      role: "admin",
      emailVerified: false,
      isDemo: false,
    });
    assert.equal(rolloutAdmin.emailVerificationRequired, false);
    assert.equal(rolloutAdmin.adminRolloutEmailNotice, true);
  });

  it("sanitizes raw OpenSSL TLS Alert 80 and MongoServerSelectionError without leaking internals", () => {
    const rawSslErr = new Error(
      "80680000:error:0A000438:SSL routines:ssl3_read_bytes:tlsv1 alert internal error:openssl\\ssl\\record\\rec_layer_s3.c:918:SSL alert number 80"
    );
    rawSslErr.name = "MongoServerSelectionError";
    rawSslErr.cause = Object.assign(new Error("tlsv1 alert internal error"), {
      code: "ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR",
    });

    const sanitized = sanitizePublicError(rawSslErr);
    assert.equal(sanitized.status, 503);
    assert.equal(sanitized.code, "SERVICE_UNAVAILABLE");
    assert.equal(/ssl|openssl|0A000438|tlsv1|rec_layer/i.test(sanitized.message), false);

    let sentStatus = 0;
    let sentBody = null;
    const prevErrLog = console.error;
    console.error = () => {};
    try {
      errorHandler(
        rawSslErr,
        {},
        {
          status(s) {
            sentStatus = s;
            return {
              json(body) {
                sentBody = body;
              },
            };
          },
        },
        () => {}
      );
    } finally {
      console.error = prevErrLog;
    }
    assert.equal(sentStatus, 503);
    assert.equal(sentBody?.code, "SERVICE_UNAVAILABLE");
    assert.equal(
      /ssl|openssl|0A000438|tlsv1|rec_layer/i.test(sentBody?.message || ""),
      false
    );
  });

  it("enforces Fast-Track MVP COOKIE_SECRET, CORS wildcard rejection, magic-byte validation, and dual-key rotation ring", () => {
    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "a".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: true,
          cookieSecret: "s".repeat(48),
          cookieSecretExplicit: false,
          otpHmacSecret: "b".repeat(48),
          otpHmacExplicit: true,
          apaarHmacSecret: "c".repeat(48),
          apaarHmacExplicit: true,
        }),
      /COOKIE_SECRET must be explicitly configured/i
    );

    assert.throws(
      () =>
        assessSecretPolicy({
          nodeEnv: "production",
          jwtSecret: "a".repeat(48),
          sessionSecret: "s".repeat(48),
          sessionSecretExplicit: true,
          cookieSecret: "k".repeat(48),
          cookieSecretExplicit: true,
          otpHmacSecret: "b".repeat(48),
          otpHmacExplicit: true,
          apaarHmacSecret: "c".repeat(48),
          apaarHmacExplicit: true,
          clientOrigins: ["*"],
        }),
      /CLIENT_ORIGIN must not contain wildcard/i
    );

    // Magic-byte verification blocks disguised scripts
    assert.equal(validateDocumentMagicBytes(Buffer.from("%PDF-1.7"), "application/pdf"), true);
    assert.equal(validateDocumentMagicBytes(Buffer.from("<script>alert(1)</script>"), "application/pdf"), false);
    assert.equal(validateDocumentMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
    assert.throws(
      () =>
        validateAndDecodeDataUrl(
          `data:application/pdf;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`,
          "application/pdf"
        ),
      /signature does not match/i
    );

    // Masking & filename sanitization
    assert.equal(maskVerificationToken("er-1234567890abcdef"), "er-1234...cdef");
    assert.equal(sanitizeDownloadFilename('../../bad";name=x.pdf'), 'bad__name_x.pdf');

    // Dual-key ring preserves previous APAAR digests
    const prevKey = "previous-secret-at-least-32-characters!";
    const nextKey = "current-secret-at-least-32-characters!!";
    const digest = computeKeyedApaarHmac("901234567890", prevKey);
    assert.equal(verifyApaarHashMatch(digest, "901234567890", [nextKey, prevKey]), true);
    assert.equal(verifyApaarHashMatch(digest, "901234567890", [nextKey]), false);

    // Historical raw QR token text sanitization
    assert.equal(
      sanitizeHistoricalTokenText("Verified via token er-abcdefghijklmnop123456"),
      "Verified via token er-abcd...3456"
    );
    assert.equal(
      sanitizeHistoricalTokenText("Demo scan verify-priya-2026 ok"),
      "Demo scan verify-...2026 ok"
    );

    // ZIP decompression limit check rejects oversized uncompressed Central Directory headers before inflate
    const fakeCdName = Buffer.from("xl/worksheets/sheet1.xml");
    const cd = Buffer.alloc(46 + fakeCdName.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt32LE(1024, 20);
    cd.writeUInt32LE(50 * 1024 * 1024, 24);
    cd.writeUInt16LE(fakeCdName.length, 28);
    fakeCdName.copy(cd, 46);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(cd.length, 12);
    eocd.writeUInt32LE(4, 16);
    const fakeZip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), cd, eocd]);
    assert.throws(() => inspectZipDecompressionLimits(fakeZip), /exceeds|ratio/i);
  });
});
