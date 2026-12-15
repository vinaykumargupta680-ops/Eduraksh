import { env } from "../config/env.js";
import { isValidApaar, maskApaarId } from "../utils/apaar.js";

/**
 * Official APAAR / NAD Verification Gateway Adapter.
 * Never invents live government endpoints or credentials; operates strictly in
 * simulated mode until APAAR_GATEWAY_ENABLED=true and authorized credentials are configured.
 */
export function isApaarGatewayConfigured() {
  const cfg = env.apaarGateway;
  if (!cfg.enabled || !cfg.baseUrl || !cfg.clientId || !cfg.clientSecret) {
    return false;
  }
  try {
    const parsed = new URL(cfg.baseUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getApaarGatewayStatus() {
  const configured = isApaarGatewayConfigured();
  return {
    provider: "Official APAAR / DigiLocker Verification Gateway",
    configured,
    mode: configured ? "CONFIGURED_SANDBOX" : "SIMULATED",
    baseUrlConfigured: Boolean(env.apaarGateway.baseUrl),
    credentialsConfigured: Boolean(
      env.apaarGateway.clientId && env.apaarGateway.clientSecret
    ),
    reason: configured
      ? "Official gateway environment parameters are loaded."
      : "Official APAAR API endpoint and credentials are not configured. Simulated validation is active.",
  };
}

/**
 * Verifies a 12-digit APAAR identifier via the configured gateway when authorized,
 * or returns an explicit simulated verification envelope without outbound calls.
 */
export async function verifyApaarRecord({
  apaarId,
  name = "",
  dob = "",
  requestPath = "",
} = {}) {
  const cleaned = String(apaarId || "").trim();
  const checkedAt = new Date().toISOString();

  if (!isValidApaar(cleaned)) {
    return {
      ok: false,
      simulated: true,
      gatewayConfigured: false,
      officialStatus: "Invalid Format",
      formatValid: false,
      maskedApaar: maskApaarId(cleaned),
      checkedAt,
      note: "APAAR ID must contain exactly 12 numeric digits.",
    };
  }

  if (!isApaarGatewayConfigured()) {
    return {
      ok: true,
      simulated: true,
      gatewayConfigured: false,
      officialStatus: "Not Connected (Simulation Only)",
      formatValid: true,
      maskedApaar: maskApaarId(cleaned),
      checkedAt,
      note: "Simulated format verification only. Live official APAAR verification requires authorized government API access.",
    };
  }

  const endpointPath = String(requestPath || "").trim();
  if (!endpointPath) {
    return {
      ok: false,
      simulated: false,
      gatewayConfigured: true,
      officialStatus: "Pending Official Gateway",
      formatValid: true,
      maskedApaar: maskApaarId(cleaned),
      checkedAt,
      note: "Gateway is configured; supply the authorized verification resource path for live dispatch.",
    };
  }

  const targetUrl = new URL(endpointPath, env.apaarGateway.baseUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.apaarGateway.timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Id": env.apaarGateway.clientId,
        "X-Client-Secret": env.apaarGateway.clientSecret,
      },
      body: JSON.stringify({ apaarId: cleaned, name, dob }),
      signal: controller.signal,
    });
    const body = await response.json().catch(() => ({}));
    return {
      ok: response.ok,
      simulated: false,
      gatewayConfigured: true,
      officialStatus: response.ok ? "Officially Verified" : "Pending Official Gateway",
      formatValid: true,
      maskedApaar: maskApaarId(cleaned),
      checkedAt,
      rawStatus: response.status,
      note: body?.message || (response.ok ? "Gateway check passed" : "Gateway rejected request"),
    };
  } finally {
    clearTimeout(timeout);
  }
}
