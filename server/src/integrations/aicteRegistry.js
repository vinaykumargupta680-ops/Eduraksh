import { env } from "../config/env.js";

/**
 * Official AICTE Institutional & AISHE Registry Integration Module.
 * Operates strictly in non-authoritative simulated/local mode until authorized
 * AICTE API base URL and API credentials are provisioned via server environment.
 */
export function isAicteGatewayConfigured() {
  const cfg = env.aicteRegistry;
  if (!cfg.enabled || !cfg.baseUrl || !cfg.apiKey) {
    return false;
  }
  try {
    const parsed = new URL(cfg.baseUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getAicteGatewayStatus() {
  const configured = isAicteGatewayConfigured();
  return {
    provider: "Official AICTE Institutional Registry API",
    configured,
    mode: configured ? "CONFIGURED_SANDBOX" : "SIMULATED",
    baseUrlConfigured: Boolean(env.aicteRegistry.baseUrl),
    credentialsConfigured: Boolean(env.aicteRegistry.apiKey),
    reason: configured
      ? "Official AICTE API environment parameters are loaded."
      : "Official AICTE API endpoint and API key are not configured. Platform Admin approval governs local onboarding.",
  };
}

/**
 * Checks institutional accreditation via configured AICTE gateway when available,
 * or returns structured local/simulated status without external HTTP guesses.
 */
export async function verifyInstitutionAffiliation({
  name = "",
  code = "",
  aisheCode = "",
  lookupPath = "",
} = {}) {
  const checkedAt = new Date().toISOString();

  if (!isAicteGatewayConfigured()) {
    return {
      ok: true,
      simulated: true,
      gatewayConfigured: false,
      officialAicteStatus: "Not Connected (Simulation Only)",
      aisheVerified: false,
      checkedAt,
      note: `Local institution check for ${name || code || "campus"} (${aisheCode || "AISHE pending"}); official AICTE API is not configured.`,
    };
  }

  const endpointPath = String(lookupPath || "").trim();
  if (!endpointPath) {
    return {
      ok: false,
      simulated: false,
      gatewayConfigured: true,
      officialAicteStatus: "Pending Official Gateway",
      aisheVerified: false,
      checkedAt,
      note: "AICTE gateway is configured; supply the authorized lookup path for live registry query.",
    };
  }

  const targetUrl = new URL(endpointPath, env.aicteRegistry.baseUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.aicteRegistry.timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": env.aicteRegistry.apiKey,
      },
      body: JSON.stringify({ name, code, aisheCode }),
      signal: controller.signal,
    });
    const body = await response.json().catch(() => ({}));
    return {
      ok: response.ok,
      simulated: false,
      gatewayConfigured: true,
      officialAicteStatus: response.ok ? "AICTE API Verified" : "Pending Official Gateway",
      aisheVerified: Boolean(response.ok && body?.verified),
      checkedAt,
      rawStatus: response.status,
      note: body?.message || (response.ok ? "Registry check passed" : "Registry lookup failed"),
    };
  } finally {
    clearTimeout(timeout);
  }
}
