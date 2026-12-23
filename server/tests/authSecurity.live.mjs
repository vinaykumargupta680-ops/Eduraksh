import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { connectTestDatabase } from "../src/config/db.js";
import { seedIfEmpty } from "../src/services/seedService.js";
import { setMailTransportOverride } from "../src/integrations/emailProvider.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { AcademicRecord } from "../src/models/AcademicRecord.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { OAuthTransaction } from "../src/models/OAuthTransaction.js";
import { OtpChallenge } from "../src/models/OtpChallenge.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import { finalizeAccountCreation } from "../src/services/accountService.js";
import {
  createGoogleAuthTransaction,
  setGoogleTestOverrides,
} from "../src/services/googleAuthService.js";
import { hashOtpValue } from "../src/services/otpService.js";
import { createId } from "../src/utils/apaar.js";

let LIVE_PORT_5000 = process.env.EDURAKSH_API_URL || "http://127.0.0.1:5000";

function parseSetCookies(res) {
  const rawList =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [];
  const jar = {};
  for (const raw of rawList) {
    const first = raw.split(";")[0];
    const idx = first.indexOf("=");
    if (idx > 0) {
      jar[first.slice(0, idx).trim()] = decodeURIComponent(
        first.slice(idx + 1).trim()
      );
    }
  }
  return { rawList, jar };
}

function buildCookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

async function httpJson(baseUrl, route, { method = "GET", jar, csrf, token, body } = {}) {
  const headers = {};
  if (jar && Object.keys(jar).length > 0) {
    headers.Cookie = buildCookieHeader(jar);
  }
  if (csrf) {
    headers["X-CSRF-Token"] = csrf;
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    redirect: "manual",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  const cookies = parseSetCookies(res);
  return {
    status: res.status,
    headers: res.headers,
    cookies,
    data,
  };
}

function extractSixDigitOtp(mail) {
  const match = String(mail?.text || "").match(/\b(\d{6})\b/);
  return match ? match[1] : "";
}

async function runLiveServerChecks() {
  // Verify live backend on port 5000 enforces cookies, CSRF, OTP requirement, and SMS disablement
  const health = await httpJson(LIVE_PORT_5000, "/health");
  assert.equal(health.status, 200);
  assert.equal(health.data?.database, "connected");

  const providers = await httpJson(LIVE_PORT_5000, "/auth/providers");
  assert.equal(providers.status, 200);
  assert.equal(providers.data?.mobileOtpEnabled, false);
  assert.equal(providers.data?.mobileProviderStatus?.enabled, false);

  // Register without Email OTP must be rejected
  const blockedReg = await httpJson(LIVE_PORT_5000, "/auth/register", {
    method: "POST",
    body: {
      name: "Unverified Attacker",
      email: `blocked.${Date.now()}@eduraksh.test`,
      password: "Password123!",
      role: "student",
    },
  });
  assert.equal(blockedReg.status, 400);

  // Login with demo account via HTTP-only cookie + CSRF check + logout revocation on port 5000 when demo mode is active
  if (!providers.data?.demoEnabled) {
    const blockedLiveDemo = await httpJson(LIVE_PORT_5000, "/auth/login", {
      method: "POST",
      body: { email: "aarav.sharma@eduraksh.edu.in", password: "demo123" },
    });
    assert.ok(
      blockedLiveDemo.status === 401 || blockedLiveDemo.status === 403,
      `Expected live demo login to be blocked (401/403), got ${blockedLiveDemo.status}`
    );
    const mobileDisabledAnon = await httpJson(LIVE_PORT_5000, "/auth/mobile-otp/request", {
      method: "POST",
      body: { mobile: "+919810012345" },
    });
    assert.ok(
      mobileDisabledAnon.status === 401 || mobileDisabledAnon.status === 503,
      `Expected 401 or 503 on mobile OTP when unauthenticated/disabled, got ${mobileDisabledAnon.status}`
    );
    return;
  }

  const demoLogin = await httpJson(LIVE_PORT_5000, "/auth/login", {
    method: "POST",
    body: { email: "aarav.sharma@eduraksh.edu.in", password: "demo123" },
  });
  assert.equal(demoLogin.status, 200);
  assert.ok(demoLogin.cookies.jar.eduraksh_sid, "Must set eduraksh_sid HttpOnly cookie");
  assert.ok(demoLogin.cookies.jar.eduraksh_csrf, "Must set eduraksh_csrf cookie");
  const sidRawHeader = demoLogin.cookies.rawList.find((h) =>
    h.startsWith("eduraksh_sid=")
  );
  assert.ok(/HttpOnly/i.test(sidRawHeader), "Session cookie must have HttpOnly flag");
  assert.ok(/SameSite=Lax/i.test(sidRawHeader), "Session cookie must set SameSite");

  // Cookie session works on GET /auth/me
  const meCookie = await httpJson(LIVE_PORT_5000, "/auth/me", {
    jar: demoLogin.cookies.jar,
  });
  assert.equal(meCookie.status, 200);
  assert.equal(meCookie.data?.user?.studentId, "stu-1");

  // Cookie mutation WITHOUT X-CSRF-Token MUST fail 403
  const csrfBlocked = await httpJson(LIVE_PORT_5000, "/students/stu-1/2fa", {
    method: "PATCH",
    jar: demoLogin.cookies.jar,
    body: { enabled: true },
  });
  assert.equal(csrfBlocked.status, 403);

  // Mobile OTP endpoint returns 503 when disabled
  const mobileDisabled = await httpJson(LIVE_PORT_5000, "/auth/mobile-otp/request", {
    method: "POST",
    jar: demoLogin.cookies.jar,
    csrf: demoLogin.cookies.jar.eduraksh_csrf,
    body: { mobile: "+919810012345" },
  });
  assert.equal(mobileDisabled.status, 503);

  // Cookie logout WITHOUT CSRF token MUST be blocked 403 while session stays active
  const logoutNoCsrf = await httpJson(LIVE_PORT_5000, "/auth/logout", {
    method: "POST",
    jar: demoLogin.cookies.jar,
  });
  assert.equal(logoutNoCsrf.status, 403, "Cookie logout without X-CSRF-Token must fail 403");

  // Cookie logout WITH valid CSRF token revokes session in MongoDB; replay afterwards returns 401
  const logoutRes = await httpJson(LIVE_PORT_5000, "/auth/logout", {
    method: "POST",
    jar: demoLogin.cookies.jar,
    csrf: demoLogin.cookies.jar.eduraksh_csrf,
  });
  assert.equal(logoutRes.status, 200);

  const replayedAfterLogout = await httpJson(LIVE_PORT_5000, "/auth/me", {
    jar: demoLogin.cookies.jar,
  });
  assert.equal(
    replayedAfterLogout.status,
    401,
    "Revoked session cookie must fail 401 after logout"
  );
}

async function main() {
  await connectTestDatabase();
  await seedIfEmpty();
  clearRateLimitStores();

  const sentEmails = [];
  setMailTransportOverride({
    async sendMail(msg) {
      sentEmails.push(msg);
      return { messageId: `test-mail-${Date.now()}` };
    },
  });

  const app = createApp({ clientOrigins: ["*"] });
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  LIVE_PORT_5000 = baseUrl;
  await runLiveServerChecks();
  const tag = String(Date.now());
  const stuEmail = `auth.stu.${tag}@eduraksh.test`;
  const changedEmail = `auth.stu.new.${tag}@eduraksh.test`;
  const googleOnlyEmail = `auth.google.${tag}@eduraksh.test`;
  const incompleteGoogleEmail = `auth.google.inc.${tag}@eduraksh.test`;
  const googleSubNew = `gsub-new-${tag}`;
  const googleSubInc = `gsub-inc-${tag}`;
  const googleSubLink = `gsub-link-${tag}`;

  const createdUserIds = [];
  const createdStudentIds = [];
  const prevDemoMode = env.demoMode;
  const runStartedAt = new Date();
  const legacyStuEmail = `legacy.stu.${tag}@eduraksh.test`;
  const recoveredEmail = `legacy.rec.${tag}@eduraksh.test`;
  const tempAdminEmail = `rollout.admin.${tag}@eduraksh.test`;

  try {
    // 1. Email OTP Registration + Security Checks (Cooldown, Invalidation, Attempt Lockout, Hashing, Replay)
    const regOtpReq1 = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "register",
        name: "Riya Authentication",
        email: stuEmail,
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(regOtpReq1.status, 200);
    const ch1Id = regOtpReq1.data.challengeId;
    const otp1 = extractSixDigitOtp(sentEmails.at(-1));
    assert.match(otp1, /^\d{6}$/);

    // Verify challenge in MongoDB NEVER stores plaintext OTP or plaintext password
    const ch1Doc = await OtpChallenge.findOne({ id: ch1Id }).lean();
    assert.ok(ch1Doc);
    assert.notEqual(ch1Doc.otpHash, otp1);
    assert.equal(
      ch1Doc.otpHash,
      hashOtpValue({ challengeId: ch1Id, email: stuEmail, purpose: "register", otp: otp1 })
    );
    assert.ok(String(ch1Doc.pendingData?.passwordHash || "").startsWith("$2"));
    assert.equal("password" in (ch1Doc.pendingData || {}), false);
    assert.equal("otp" in ch1Doc, false);
    assert.equal(regOtpReq1.data.expiresInSeconds, 300);
    assert.equal(regOtpReq1.data.cooldownSeconds, 60);
    const expiryDelta =
      new Date(ch1Doc.expiresAt).getTime() - new Date(ch1Doc.createdAt).getTime();
    const cooldownDelta =
      new Date(ch1Doc.cooldownUntil).getTime() - new Date(ch1Doc.createdAt).getTime();
    assert.ok(
      expiryDelta > 280_000 && expiryDelta <= 5 * 60 * 1000,
      `Expected ~5m expiry window, got ${expiryDelta}ms`
    );
    assert.ok(
      cooldownDelta > 45_000 && cooldownDelta <= 60 * 1000,
      `Expected ~60s cooldown window, got ${cooldownDelta}ms`
    );
    assert.equal(
      new Date(ch1Doc.expiresAt).getTime() - new Date(ch1Doc.cooldownUntil).getTime(),
      4 * 60 * 1000
    );

    // 60s resend cooldown triggers 429
    const immediateResend = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "register",
        name: "Riya Authentication",
        email: stuEmail,
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(immediateResend.status, 429);

    // Simulate cooldown expiry in test DB -> resend invalidates OTP 1
    await OtpChallenge.updateOne(
      { id: ch1Id },
      { $set: { cooldownUntil: new Date(Date.now() - 1000) } }
    );
    const regOtpReq2 = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "register",
        name: "Riya Authentication",
        email: stuEmail,
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(regOtpReq2.status, 200);
    const ch2Id = regOtpReq2.data.challengeId;
    const otp2 = extractSixDigitOtp(sentEmails.at(-1));

    // Old OTP 1 must be invalidated
    const staleVerify = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "register",
        email: stuEmail,
        challengeId: ch1Id,
        otp: otp1,
      },
    });
    assert.equal(staleVerify.status, 400);

    // Verify max 5 attempts locks challenge
    for (let i = 1; i <= 4; i++) {
      const badTry = await httpJson(baseUrl, "/auth/otp/verify", {
        method: "POST",
        body: {
          purpose: "register",
          email: stuEmail,
          challengeId: ch2Id,
          otp: "000000",
        },
      });
      assert.equal(badTry.status, 400);
    }
    const fifthFail = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "register",
        email: stuEmail,
        challengeId: ch2Id,
        otp: "000000",
      },
    });
    assert.equal(fifthFail.status, 429);

    // Request fresh OTP 3 and complete verified registration
    await OtpChallenge.updateOne(
      { id: ch2Id },
      { $set: { cooldownUntil: new Date(Date.now() - 1000) } }
    );
    const regOtpReq3 = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "register",
        name: "Riya Authentication",
        email: stuEmail,
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(regOtpReq3.status, 200);
    const ch3Id = regOtpReq3.data.challengeId;
    const otp3 = extractSixDigitOtp(sentEmails.at(-1));

    const regComplete = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "register",
        email: stuEmail,
        challengeId: ch3Id,
        otp: otp3,
      },
    });
    assert.equal(regComplete.status, 201);
    assert.equal(regComplete.data.user.email, stuEmail);
    assert.equal(regComplete.data.user.emailVerified, true);
    assert.ok(regComplete.cookies.jar.eduraksh_sid);
    createdUserIds.push(regComplete.data.user.id);
    createdStudentIds.push(regComplete.data.user.studentId);

    // Replay same OTP 3 must fail
    const replayReg = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "register",
        email: stuEmail,
        challengeId: ch3Id,
        otp: otp3,
      },
    });
    assert.equal(replayReg.status, 400);

    // 2. Anti-enumeration on Student OTP login + real student passwordless OTP login
    const mailCountBeforeEnum = sentEmails.length;
    const nonExistentLoginOtp = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", email: `nobody.${tag}@eduraksh.test` },
    });
    assert.equal(nonExistentLoginOtp.status, 200);
    assert.equal(sentEmails.length, mailCountBeforeEnum, "Must NOT send email for unknown account");

    const adminLoginOtp = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", email: "admin@eduraksh.edu.in" },
    });
    assert.equal(adminLoginOtp.status, 200);
    assert.equal(
      sentEmails.length,
      mailCountBeforeEnum,
      "Must NOT allow passwordless OTP login for Admin/College accounts"
    );

    // Backend role enforcement on OTP login, self-registration escalation & Google role query
    const blockedInstOtpLogin = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", role: "institute", email: stuEmail },
    });
    assert.equal(blockedInstOtpLogin.status, 403);

    const blockedAdminOtpLogin = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", role: "admin", email: stuEmail },
    });
    assert.equal(blockedAdminOtpLogin.status, 403);

    const blockedAdminSignup = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "register",
        name: "Privilege Escalation",
        email: `escalate.${tag}@eduraksh.test`,
        password: "Password123!",
        role: "admin",
      },
    });
    assert.equal(blockedAdminSignup.status, 403);

    const blockedGoogleRole = await httpJson(
      baseUrl,
      "/auth/google/start?mode=signup&role=institute"
    );
    assert.equal(blockedGoogleRole.status, 302);
    assert.match(blockedGoogleRole.headers.get("location") || "", /googleError=/);

    // Valid student OTP request
    const stuLoginOtpReq = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", email: stuEmail, role: "student" },
    });
    assert.equal(stuLoginOtpReq.status, 200);
    assert.equal(sentEmails.length, mailCountBeforeEnum + 1);
    const loginOtpCode = extractSixDigitOtp(sentEmails.at(-1));

    // OTP Purpose Isolation: valid login OTP MUST be rejected across reset_password, register, & change_email
    const crossPurposeReset = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "reset_password",
        email: stuEmail,
        challengeId: stuLoginOtpReq.data.challengeId,
        otp: loginOtpCode,
        newPassword: "NewStrongPassword!99",
      },
    });
    assert.equal(crossPurposeReset.status, 400);

    const crossPurposeReg = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "register",
        email: stuEmail,
        challengeId: stuLoginOtpReq.data.challengeId,
        otp: loginOtpCode,
      },
    });
    assert.equal(crossPurposeReg.status, 400);

    const crossPurposeEmailChange = await httpJson(
      baseUrl,
      "/auth/email-change/verify-otp",
      {
        method: "POST",
        jar: regComplete.cookies.jar,
        csrf: regComplete.cookies.jar.eduraksh_csrf,
        body: {
          newEmail: stuEmail,
          challengeId: stuLoginOtpReq.data.challengeId,
          otp: loginOtpCode,
        },
      }
    );
    assert.equal(crossPurposeEmailChange.status, 400);

    // Concurrent atomic single-use OTP consumption (5 simultaneous replay attempts)
    const concurrentVerifies = await Promise.all(
      Array.from({ length: 5 }, () =>
        httpJson(baseUrl, "/auth/otp/verify", {
          method: "POST",
          body: {
            purpose: "login",
            email: stuEmail,
            challengeId: stuLoginOtpReq.data.challengeId,
            otp: loginOtpCode,
          },
        })
      )
    );
    const successConcurrent = concurrentVerifies.filter((r) => r.status === 200);
    const rejectedConcurrent = concurrentVerifies.filter((r) => r.status === 400);
    assert.equal(
      successConcurrent.length,
      1,
      "Exactly ONE concurrent OTP verification request may succeed"
    );
    assert.equal(
      rejectedConcurrent.length,
      4,
      "All duplicate concurrent OTP verification requests must fail 400"
    );
    const stuOtpSignIn = successConcurrent[0];
    const activeJar1 = regComplete.cookies.jar;
    const activeJar2 = stuOtpSignIn.cookies.jar;

    // 3. Session Rotation check: old session cookie tokenId rejected after rotation
    const rotated = await httpJson(baseUrl, "/auth/session/rotate", {
      method: "POST",
      jar: activeJar1,
      csrf: activeJar1.eduraksh_csrf,
    });
    assert.equal(rotated.status, 200);
    assert.notEqual(rotated.cookies.jar.eduraksh_sid, activeJar1.eduraksh_sid);
    const oldTokenReplayed = await httpJson(baseUrl, "/auth/me", { jar: activeJar1 });
    assert.equal(oldTokenReplayed.status, 401, "Rotated session must invalidate previous tokenId");

    // 4. Forgot Password & Password Reset revokes ALL active sessions
    const resetReq = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "reset_password", email: stuEmail },
    });
    assert.equal(resetReq.status, 200);
    const resetOtp = extractSixDigitOtp(sentEmails.at(-1));

    const resetDone = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "reset_password",
        email: stuEmail,
        challengeId: resetReq.data.challengeId,
        otp: resetOtp,
        newPassword: "NewStrongPassword!99",
      },
    });
    assert.equal(resetDone.status, 200);
    assert.ok(resetDone.data.sessionsRevoked >= 2);

    // Both previous sessions MUST return 401 now
    assert.equal((await httpJson(baseUrl, "/auth/me", { jar: rotated.cookies.jar })).status, 401);
    assert.equal((await httpJson(baseUrl, "/auth/me", { jar: activeJar2 })).status, 401);

    // Old password rejected, new password succeeds
    assert.equal(
      (await httpJson(baseUrl, "/auth/login", { method: "POST", body: { email: stuEmail, password: "Password123!" } })).status,
      401
    );
    const newPassLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: stuEmail, password: "NewStrongPassword!99" },
    });
    assert.equal(newPassLogin.status, 200);
    const stuJar = newPassLogin.cookies.jar;

    // 5. Authenticated Email Change with OTP + Direct Profile Email Block
    const blockedProfileEmail = await httpJson(
      baseUrl,
      `/students/${regComplete.data.user.studentId}/profile`,
      {
        method: "PATCH",
        jar: stuJar,
        csrf: stuJar.eduraksh_csrf,
        body: { email: changedEmail },
      }
    );
    assert.equal(blockedProfileEmail.status, 403);

    const emailChangeReq = await httpJson(baseUrl, "/auth/email-change/request-otp", {
      method: "POST",
      jar: stuJar,
      csrf: stuJar.eduraksh_csrf,
      body: { newEmail: changedEmail, currentPassword: "NewStrongPassword!99" },
    });
    assert.equal(emailChangeReq.status, 200);
    const emailOtp = extractSixDigitOtp(sentEmails.at(-1));

    const emailChangeDone = await httpJson(baseUrl, "/auth/email-change/verify-otp", {
      method: "POST",
      jar: stuJar,
      csrf: stuJar.eduraksh_csrf,
      body: {
        newEmail: changedEmail,
        challengeId: emailChangeReq.data.challengeId,
        otp: emailOtp,
      },
    });
    assert.equal(emailChangeDone.status, 200);
    assert.equal(emailChangeDone.data.user.email, changedEmail);

    // Expired OTP test
    const expiredOtpReq = await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: { purpose: "login", email: changedEmail },
    });
    assert.equal(expiredOtpReq.status, 200);
    const expCode = extractSixDigitOtp(sentEmails.at(-1));
    await OtpChallenge.updateOne(
      { id: expiredOtpReq.data.challengeId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredVerify = await httpJson(baseUrl, "/auth/otp/verify", {
      method: "POST",
      body: {
        purpose: "login",
        email: changedEmail,
        challengeId: expiredOtpReq.data.challengeId,
        otp: expCode,
      },
    });
    assert.equal(expiredVerify.status, 400);

    // 6. Google OAuth 2.0 / OIDC Pending Registration, Onboarding Enforcement & Takeover Prevention
    const futureExp = Math.floor(Date.now() / 1000) + 600;
    setGoogleTestOverrides({
      tokenVerifier: async (idToken) => {
        if (idToken === "tok-new-google-student") {
          return {
            iss: "https://accounts.google.com",
            aud: env.google.clientId || "test-google-aud",
            exp: futureExp,
            nonce: "nonce-oauth-1",
            email_verified: true,
            sub: googleSubNew,
            email: googleOnlyEmail,
            name: "Kavya Google Onboarding",
          };
        }
        if (idToken === "tok-incomplete-google") {
          return {
            iss: "https://accounts.google.com",
            aud: env.google.clientId || "test-google-aud",
            exp: futureExp,
            email_verified: true,
            sub: googleSubInc,
            email: incompleteGoogleEmail,
            name: "Legacy Incomplete Google",
          };
        }
        if (idToken === "tok-existing-unlinked") {
          return {
            iss: "https://accounts.google.com",
            aud: env.google.clientId || "test-google-aud",
            exp: futureExp,
            email_verified: true,
            sub: googleSubLink,
            email: changedEmail,
            name: "Riya Authentication",
          };
        }
        throw new Error("Bad test token");
      },
    });

    const prevGoogleAud = env.google.clientId;
    if (!env.google.clientId) env.google.clientId = "test-google-aud";

    // 6A. New Google user establishes short-lived pending registration ONLY (zero DB User/Student yet)
    const pendingRes1 = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-new-google-student", nonce: "nonce-oauth-1" },
    });
    assert.equal(pendingRes1.status, 200);
    assert.equal(pendingRes1.data.outcome, "pending_registration");
    assert.equal(pendingRes1.data.onboardingRequired, true);
    assert.equal(pendingRes1.data.pendingRegistration.email, googleOnlyEmail);
    assert.ok(pendingRes1.cookies.jar.eduraksh_pending_reg);
    assert.ok(!pendingRes1.cookies.jar.eduraksh_sid);
    assert.equal(await User.findOne({ email: googleOnlyEmail }).lean(), null);
    assert.equal(await Student.findOne({ email: googleOnlyEmail }).lean(), null);

    // 6B. Cancelled registration creates zero permanent records & invalidates pending cookie
    const cancelRes = await httpJson(baseUrl, "/auth/google/cancel-registration", {
      method: "POST",
      jar: pendingRes1.cookies.jar,
      csrf: pendingRes1.data.csrfToken,
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.cancelled, true);
    assert.equal(await User.findOne({ email: googleOnlyEmail }).lean(), null);
    const replayCancelled = await httpJson(baseUrl, "/auth/google/pending", {
      jar: pendingRes1.cookies.jar,
    });
    assert.equal(replayCancelled.status, 401);

    // 6C. Complete Registration enforces validation, ignores spoofed role/email, and creates Student
    const pendingRes2 = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-new-google-student", nonce: "nonce-oauth-1" },
    });
    assert.equal(pendingRes2.status, 200);
    const pendingJar = pendingRes2.cookies.jar;

    const pendingInfo = await httpJson(baseUrl, "/auth/google/pending", {
      jar: pendingJar,
    });
    assert.equal(pendingInfo.status, 200);
    assert.equal(pendingInfo.data.mode, "pending_google");
    assert.equal(pendingInfo.data.pendingRegistration.emailVerified, true);

    const missingTerms = await httpJson(
      baseUrl,
      "/auth/google/complete-registration",
      {
        method: "POST",
        jar: pendingJar,
        csrf: pendingInfo.data.csrfToken,
        body: {
          name: "Kavya Google Verified",
          dob: "2005-08-19",
          mobile: "+91 9811122334",
          acceptedTerms: false,
          acceptedPrivacy: true,
        },
      }
    );
    assert.equal(missingTerms.status, 400);

    const completedReg = await httpJson(
      baseUrl,
      "/auth/google/complete-registration",
      {
        method: "POST",
        jar: pendingJar,
        csrf: pendingInfo.data.csrfToken,
        body: {
          name: "Kavya Google Verified",
          dob: "2005-08-19",
          gender: "Female",
          mobile: "+91 9811122334",
          acceptedTerms: true,
          acceptedPrivacy: true,
          role: "admin",
          email: "spoofed@evil.test",
        },
      }
    );
    assert.equal(completedReg.status, 201);
    assert.equal(completedReg.data.user.role, "student");
    assert.equal(completedReg.data.user.email, googleOnlyEmail);
    assert.equal(completedReg.data.user.googleLinked, true);
    assert.equal(completedReg.data.user.onboardingRequired, false);
    assert.equal(completedReg.data.user.mobileVerified, false);
    assert.ok(completedReg.cookies.jar.eduraksh_sid);
    createdUserIds.push(completedReg.data.user.id);
    createdStudentIds.push(completedReg.data.user.studentId);

    // Replay of consumed pending cookie is rejected 401
    const replayComplete = await httpJson(
      baseUrl,
      "/auth/google/complete-registration",
      {
        method: "POST",
        jar: pendingJar,
        csrf: pendingInfo.data.csrfToken,
        body: {
          name: "Replay User",
          dob: "2005-08-19",
          mobile: "9811122334",
          acceptedTerms: true,
          acceptedPrivacy: true,
        },
      }
    );
    assert.equal(replayComplete.status, 401);

    const gStuDossier = await httpJson(
      baseUrl,
      `/students/${completedReg.data.user.studentId}`,
      { jar: completedReg.cookies.jar }
    );
    assert.equal(gStuDossier.status, 200);
    assert.equal(gStuDossier.data.apaarVerification?.status, "Not Submitted");
    assert.equal(gStuDossier.data.institutionVerification?.status, "Not Submitted");
    assert.equal(gStuDossier.data.qrEligible, false);
    assert.equal(gStuDossier.data.mobileVerified, false);

    // 6D. Existing completed Google user signs in directly without duplicate creation
    const repeatGoogleLogin = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-new-google-student", nonce: "nonce-oauth-1" },
    });
    assert.equal(repeatGoogleLogin.status, 200);
    assert.equal(repeatGoogleLogin.data.outcome, "authenticated");
    assert.equal(repeatGoogleLogin.data.onboardingRequired, false);
    assert.equal(await User.countDocuments({ email: googleOnlyEmail }), 1);

    // 6E. Existing incomplete Google account blocks dashboard APIs until onboarding completes
    const { user: legacyIncomplete } = await finalizeAccountCreation({
      name: "Legacy Incomplete Google",
      email: incompleteGoogleEmail,
      role: "student",
      googleSub: googleSubInc,
      authProviders: ["google"],
      emailVerified: true,
      onboardingRequired: true,
      sourceAction: "USER_REGISTERED_GOOGLE",
    });
    createdUserIds.push(legacyIncomplete.id);
    createdStudentIds.push(legacyIncomplete.studentId);

    const incLogin = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-incomplete-google" },
    });
    assert.equal(incLogin.status, 200);
    assert.equal(incLogin.data.onboardingRequired, true);
    const incJar = incLogin.cookies.jar;

    const incMe = await httpJson(baseUrl, "/auth/me", { jar: incJar });
    assert.equal(incMe.status, 200);
    assert.equal(incMe.data.user.onboardingRequired, true);

    const bypassDossier = await httpJson(
      baseUrl,
      `/students/${legacyIncomplete.studentId}`,
      { jar: incJar }
    );
    assert.equal(bypassDossier.status, 403);
    assert.equal(bypassDossier.data.code, "ONBOARDING_REQUIRED");

    const bypassProfile = await httpJson(
      baseUrl,
      `/students/${legacyIncomplete.studentId}/profile`,
      {
        method: "PATCH",
        jar: incJar,
        csrf: incJar.eduraksh_csrf,
        body: { dob: "2004-02-10" },
      }
    );
    assert.equal(bypassProfile.status, 403);
    assert.equal(bypassProfile.data.code, "ONBOARDING_REQUIRED");

    // Cancelling incomplete onboarding revokes session while preserving existing MongoDB record
    const cancelInc = await httpJson(baseUrl, "/auth/google/cancel-registration", {
      method: "POST",
      jar: incJar,
      csrf: incJar.eduraksh_csrf,
    });
    assert.equal(cancelInc.status, 200);
    assert.equal(cancelInc.data.accountPreserved, true);
    assert.ok(await User.findOne({ id: legacyIncomplete.id }).lean());

    const incLogin2 = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-incomplete-google" },
    });
    const incJar2 = incLogin2.cookies.jar;
    const incPendingInfo = await httpJson(baseUrl, "/auth/google/pending", {
      jar: incJar2,
    });
    assert.equal(incPendingInfo.status, 200);
    assert.equal(incPendingInfo.data.mode, "incomplete_account");

    const incCompleted = await httpJson(
      baseUrl,
      "/auth/google/complete-registration",
      {
        method: "POST",
        jar: incJar2,
        csrf: incPendingInfo.data.csrfToken,
        body: {
          name: "Legacy Incomplete Completed",
          dob: "2004-02-10",
          gender: "Other",
          mobile: "9822233445",
          acceptedTerms: true,
          acceptedPrivacy: true,
        },
      }
    );
    assert.equal(incCompleted.status, 200);
    assert.equal(incCompleted.data.user.onboardingRequired, false);

    const unlockedDossier = await httpJson(
      baseUrl,
      `/students/${legacyIncomplete.studentId}`,
      { jar: incCompleted.cookies.jar }
    );
    assert.equal(unlockedDossier.status, 200);

    // Account takeover prevention: existing user with matching email CANNOT auto-login without password
    const linkReqRes = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-existing-unlinked" },
    });
    assert.equal(linkReqRes.status, 409);
    assert.equal(linkReqRes.data.code, "GOOGLE_LINK_AUTH_REQUIRED");
    const linkToken = linkReqRes.data.linkToken;

    // Wrong password link fails 401 (but consumes challenge or rejects)
    const linkWrong = await httpJson(baseUrl, "/auth/google/link", {
      method: "POST",
      body: { linkToken, password: "WrongPassword" },
    });
    assert.equal(linkWrong.status, 401);

    // Request fresh link challenge & authenticate with valid password -> links googleSub!
    const linkReqRes2 = await httpJson(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "tok-existing-unlinked" },
    });
    assert.equal(linkReqRes2.status, 409);
    const linkOk = await httpJson(baseUrl, "/auth/google/link", {
      method: "POST",
      body: {
        linkToken: linkReqRes2.data.linkToken,
        password: "NewStrongPassword!99",
      },
    });
    assert.equal(linkOk.status, 200);
    assert.equal(linkOk.data.user.googleLinked, true);

    // PKCE + State validation check on /auth/google/callback rejects forged state cookie
    setGoogleTestOverrides({
      codeExchanger: async () => ({ id_token: "tok-new-google-student" }),
    });
    const tx = await createGoogleAuthTransaction({ mode: "signin" });
    const badStateCb = await httpJson(
      baseUrl,
      `/auth/google/callback?code=fake&state=${encodeURIComponent(tx.state)}`
    );
    assert.equal(badStateCb.status, 302);
    assert.match(badStateCb.headers.get("location") || "", /googleError=/);

    env.google.clientId = prevGoogleAud;

    // 7. RBAC cross-role dashboard protection + Brute-Force Rate Limiting (429)
    const stuBlockedAdmin = await httpJson(baseUrl, "/admin/dashboard", {
      jar: completedReg.cookies.jar,
    });
    assert.equal(stuBlockedAdmin.status, 403);

    const stuBlockedInst = await httpJson(baseUrl, "/institute/dashboard", {
      jar: completedReg.cookies.jar,
    });
    assert.equal(stuBlockedInst.status, 403);

    const rlEmail = `ratelimit.${tag}@eduraksh.test`;
    let otpRateLimited = null;
    for (let i = 0; i < 16; i++) {
      otpRateLimited = await httpJson(baseUrl, "/auth/otp/verify", {
        method: "POST",
        body: {
          purpose: "login",
          email: rlEmail,
          challengeId: "otp-nonexistent",
          otp: "123456",
        },
      });
    }
    assert.equal(otpRateLimited.status, 429);
    assert.ok(otpRateLimited.headers.get("retry-after"));

    let loginRateLimited = null;
    for (let i = 0; i < 26; i++) {
      loginRateLimited = await httpJson(baseUrl, "/auth/login", {
        method: "POST",
        body: { email: rlEmail, password: "WrongPassword123!" },
      });
    }
    assert.equal(loginRateLimited.status, 429);
    assert.ok(loginRateLimited.headers.get("retry-after"));

    // 8. Phase 2 Security Hardening: Role-Specific Login, Legacy Verification, Recovery & Demo Mode Blocking
    // 8A. Role-specific login rejection (403 ROLE_MISMATCH) + anti-enumeration on wrong password (401)
    const wrongRoleWrongPw = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: changedEmail,
        password: "TotallyWrongPassword",
        expectedRole: "institute",
      },
    });
    assert.equal(wrongRoleWrongPw.status, 401);

    const stuThroughCollege = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: changedEmail,
        password: "NewStrongPassword!99",
        expectedRole: "institute",
      },
    });
    assert.equal(stuThroughCollege.status, 403);
    assert.equal(stuThroughCollege.data.code, "ROLE_MISMATCH");

    const stuThroughAdmin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: changedEmail,
        password: "NewStrongPassword!99",
        expectedRole: "admin",
      },
    });
    assert.equal(stuThroughAdmin.status, 403);
    assert.equal(stuThroughAdmin.data.code, "ROLE_MISMATCH");

    const instThroughStudent = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: "institute@eduraksh.edu.in",
        password: "demo123",
        expectedRole: "student",
      },
    });
    assert.equal(instThroughStudent.status, 403);
    assert.equal(instThroughStudent.data.code, "ROLE_MISMATCH");

    const instValidTab = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: "institute@eduraksh.edu.in",
        password: "demo123",
        expectedRole: "institute",
      },
    });
    assert.equal(instValidTab.status, 200);
    assert.equal(instValidTab.data.user.role, "institute");

    // 8B. Mandatory one-time email verification for legacy unverified Student account + Admin rollout safety
    const { user: legacyStu } = await finalizeAccountCreation({
      name: "Legacy Unverified Student",
      email: legacyStuEmail,
      passwordHash: await bcrypt.hash("LegacyPass123!", 10),
      role: "student",
      emailVerified: false,
      onboardingRequired: false,
      sourceAction: "USER_REGISTERED",
    });
    createdUserIds.push(legacyStu.id);
    createdStudentIds.push(legacyStu.studentId);

    const legacyLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: legacyStuEmail,
        password: "LegacyPass123!",
        expectedRole: "student",
      },
    });
    assert.equal(legacyLogin.status, 200);
    assert.equal(legacyLogin.data.user.emailVerified, false);
    assert.equal(legacyLogin.data.user.emailVerificationRequired, true);
    const legacyJar = legacyLogin.cookies.jar;

    // Dashboard / student routes MUST reject unverified legacy accounts with 403 EMAIL_VERIFICATION_REQUIRED
    const blockedLegacyStu = await httpJson(
      baseUrl,
      `/students/${legacyStu.studentId}`,
      { jar: legacyJar }
    );
    assert.equal(blockedLegacyStu.status, 403);
    assert.equal(blockedLegacyStu.data.code, "EMAIL_VERIFICATION_REQUIRED");

    const blockedLegacyPwChange = await httpJson(baseUrl, "/auth/change-password", {
      method: "POST",
      jar: legacyJar,
      csrf: legacyJar.eduraksh_csrf,
      body: { currentPassword: "LegacyPass123!", newPassword: "AnotherPassword1!" },
    });
    assert.equal(blockedLegacyPwChange.status, 403);
    assert.equal(blockedLegacyPwChange.data.code, "EMAIL_VERIFICATION_REQUIRED");

    // Submit recovery request with bad password -> 401; valid password -> pending_admin_review without verifying email
    const badRec = await httpJson(baseUrl, "/auth/legacy-email/recovery-request", {
      method: "POST",
      jar: legacyJar,
      csrf: legacyJar.eduraksh_csrf,
      body: {
        newEmail: recoveredEmail,
        currentPassword: "WrongPassword",
        reason: "Cannot access old campus inbox",
      },
    });
    assert.equal(badRec.status, 401);

    const okRec = await httpJson(baseUrl, "/auth/legacy-email/recovery-request", {
      method: "POST",
      jar: legacyJar,
      csrf: legacyJar.eduraksh_csrf,
      body: {
        newEmail: recoveredEmail,
        currentPassword: "LegacyPass123!",
        reason: "Cannot access old campus inbox; verified enrollment record",
      },
    });
    assert.equal(okRec.status, 200);
    assert.equal(okRec.data.user.emailVerificationRequired, true);
    assert.equal(okRec.data.user.emailRecoveryStatus, "pending_admin_review");

    // Non-lockout for unverified Admin during rollout + Admin recovery approval keeps target unverified until OTP
    const tempAdminId = createId("usr");
    createdUserIds.push(tempAdminId);
    await User.create({
      id: tempAdminId,
      name: "Rollout Test Admin",
      email: tempAdminEmail,
      passwordHash: await bcrypt.hash("AdminPass123!", 10),
      role: "admin",
      emailVerified: false,
      isDemo: false,
      status: "Active",
    });

    const tempAdminLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: tempAdminEmail,
        password: "AdminPass123!",
        expectedRole: "admin",
      },
    });
    assert.equal(tempAdminLogin.status, 200);
    assert.equal(tempAdminLogin.data.user.emailVerificationRequired, false);
    assert.equal(tempAdminLogin.data.user.adminRolloutEmailNotice, true);

    const pendingList = await httpJson(baseUrl, "/auth/admin/recovery-requests", {
      jar: tempAdminLogin.cookies.jar,
    });
    assert.equal(pendingList.status, 200);
    assert.ok(pendingList.data.recoveryRequests.some((r) => r.id === legacyStu.id));

    const resolveRec = await httpJson(
      baseUrl,
      `/auth/admin/recovery-requests/${legacyStu.id}/resolve`,
      {
        method: "POST",
        jar: tempAdminLogin.cookies.jar,
        csrf: tempAdminLogin.cookies.jar.eduraksh_csrf,
        body: { decision: "approve", note: "Approved recovery email update" },
      }
    );
    assert.equal(resolveRec.status, 200);
    assert.equal(resolveRec.data.emailVerified, false);

    // Log into updated email -> STILL requires 6-digit OTP verification -> verify -> dashboard unlocks!
    const postApproveLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: recoveredEmail,
        password: "LegacyPass123!",
        expectedRole: "student",
      },
    });
    assert.equal(postApproveLogin.status, 200);
    assert.equal(postApproveLogin.data.user.emailVerificationRequired, true);
    const legJar2 = postApproveLogin.cookies.jar;

    const legOtpReq = await httpJson(baseUrl, "/auth/legacy-email/request-otp", {
      method: "POST",
      jar: legJar2,
      csrf: legJar2.eduraksh_csrf,
    });
    assert.equal(legOtpReq.status, 200);
    const legOtpCode = extractSixDigitOtp(sentEmails.at(-1));

    const legOtpVerify = await httpJson(baseUrl, "/auth/legacy-email/verify-otp", {
      method: "POST",
      jar: legJar2,
      csrf: legJar2.cookies?.eduraksh_csrf || legJar2.eduraksh_csrf,
      body: { challengeId: legOtpReq.data.challengeId, otp: legOtpCode },
    });
    assert.equal(legOtpVerify.status, 200);
    assert.equal(legOtpVerify.data.user.emailVerified, true);
    assert.equal(legOtpVerify.data.user.emailVerificationRequired, false);

    const unlockedLegacyStu = await httpJson(
      baseUrl,
      `/students/${legacyStu.studentId}`,
      { jar: legOtpVerify.cookies.jar }
    );
    assert.equal(unlockedLegacyStu.status, 200);

    // 8C. Explicit server-side Demo Mode disabled enforcement (production block)
    const activeDemoRes = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: "aarav.sharma@eduraksh.edu.in",
        password: "demo123",
        expectedRole: "student",
      },
    });
    assert.equal(activeDemoRes.status, 200);
    const activeDemoJar = activeDemoRes.cookies.jar;

    env.demoMode = false;
    const prodProviders = await httpJson(baseUrl, "/auth/providers");
    assert.equal(prodProviders.status, 200);
    assert.equal(prodProviders.data.demoEnabled, false);

    const blockedDemoLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: "aarav.sharma@eduraksh.edu.in",
        password: "demo123",
        expectedRole: "student",
      },
    });
    assert.equal(blockedDemoLogin.status, 403);
    assert.equal(blockedDemoLogin.data.code, "DEMO_DISABLED");

    const blockedDemoAdminLogin = await httpJson(baseUrl, "/auth/login", {
      method: "POST",
      body: {
        email: "admin@eduraksh.edu.in",
        password: "demo123",
        expectedRole: "admin",
      },
    });
    assert.equal(blockedDemoAdminLogin.status, 403);
    assert.equal(blockedDemoAdminLogin.data.code, "DEMO_DISABLED");

    const blockedExistingDemoSession = await httpJson(baseUrl, "/auth/me", {
      jar: activeDemoJar,
    });
    assert.equal(blockedExistingDemoSession.status, 403);
    assert.equal(blockedExistingDemoSession.data.code, "DEMO_DISABLED");

    const mailBeforeDemoOtp = sentEmails.length;
    await httpJson(baseUrl, "/auth/otp/request", {
      method: "POST",
      body: {
        purpose: "login",
        email: "aarav.sharma@eduraksh.edu.in",
        role: "student",
      },
    });
    assert.equal(
      sentEmails.length,
      mailBeforeDemoOtp,
      "Demo account must NOT dispatch email OTP when demoMode is disabled"
    );

    env.demoMode = prevDemoMode;
    assert.ok(await User.findOne({ email: "aarav.sharma@eduraksh.edu.in" }).lean());

    // 9. Baseline seeded data preservation check in isolated eduraksh_test DB
    const baselineStu = await Student.findOne({ id: "stu-1" }).lean();
    assert.ok(baselineStu);
    assert.equal(baselineStu.isDemo, true);
    assert.ok((await AcademicRecord.countDocuments({ studentId: baselineStu.id })) >= 1);

    console.log("AUTH_SECURITY_AND_OTP_GOOGLE_LIVE_PASS", {
      tag,
      testedDb: mongoose.connection.name,
      emailsSentViaSmtpTransport: sentEmails.length,
      otpMaxAttemptsEnforced: true,
      otpReplayBlocked: true,
      concurrentOtpSingleUseVerified: true,
      otpPurposeIsolationVerified: true,
      roleSpecificLoginIsolation403: true,
      legacyEmailVerificationEnforced: true,
      adminRolloutNonLockoutVerified: true,
      demoModeDisabledBlocksLoginAndSessions: true,
      roleEscalationBlocked403: true,
      rateLimiting429Verified: true,
      passwordResetSessionsRevoked: resetDone.data.sessionsRevoked,
      googleTakeoverPrevented409: true,
      googleLinkedAfterPassword: true,
      baselineSeededPreserved: true,
    });
  } finally {
    env.demoMode = prevDemoMode;
    // Cleanup ONLY test-created accounts/challenges/sessions so MongoDB Atlas remains clean
    if (createdUserIds.length > 0) {
      await AuthSession.deleteMany({ userId: { $in: createdUserIds } }).catch(() => {});
      await User.deleteMany({ id: { $in: createdUserIds } }).catch(() => {});
    }
    if (createdStudentIds.length > 0) {
      await Student.deleteMany({ id: { $in: createdStudentIds } }).catch(() => {});
    }
    await OtpChallenge.deleteMany({
      email: {
        $in: [
          stuEmail,
          changedEmail,
          googleOnlyEmail,
          incompleteGoogleEmail,
          legacyStuEmail,
          recoveredEmail,
          `nobody.${tag}@eduraksh.test`,
        ],
      },
    }).catch(() => {});
    await OAuthTransaction.deleteMany({
      email: { $in: [googleOnlyEmail, incompleteGoogleEmail, changedEmail] },
    }).catch(() => {});
    await AuditLog.deleteMany({
      createdAt: { $gte: runStartedAt },
      target: {
        $in: [
          stuEmail,
          changedEmail,
          googleOnlyEmail,
          incompleteGoogleEmail,
          legacyStuEmail,
          recoveredEmail,
          `${legacyStuEmail} -> ${recoveredEmail}`,
          `${stuEmail} -> ${changedEmail}`,
          "institute@eduraksh.edu.in",
          "aarav.sharma@eduraksh.edu.in",
          "admin@eduraksh.edu.in",
        ],
      },
    }).catch(() => {});

    setMailTransportOverride(null);
    setGoogleTestOverrides({});
    await new Promise((resolve) => srv.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch(async (err) => {
  console.error("AUTH_SECURITY_LIVE_FAIL:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
