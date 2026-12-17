import { env } from "../config/env.js";

/**
 * Modular External Intelligence & Registry Provider Interface.
 *
 * Clearly separates local explainable rule-based/statistical scoring from any
 * future authorized ML scoring service or official APAAR/NAD/AICTE registry APIs.
 * Never transmits student PII or APAAR identifiers to external AI services.
 */
export function isExternalIntelligenceConfigured() {
  const cfg = env.intelligenceProvider || {};
  return Boolean(cfg.enabled && cfg.baseUrl && cfg.apiKey);
}

export function getIntelligenceProviderStatus() {
  const configured = isExternalIntelligenceConfigured();
  return {
    provider: "EduRaksh Explainable Rule & Statistical Engine",
    ruleVersion: "1.1.0-rules",
    mode: configured ? "HYBRID_LOCAL_AND_SANDBOX" : "RULE_BASED_STATISTICAL",
    trainedMlActive: false,
    externalAiSendingPii: false,
    officialGovernmentApaarConnected: false,
    officialAicteConnected: false,
    externalProviderConfigured: configured,
    note: "Initial implementation operates strictly locally using explainable rules and historical cohort statistics (0-100 risk indicator, not a fraud probability).",
  };
}

/**
 * Future integration hook for authorized registry/ML scoring providers.
 * Always returns non-authoritative local status while external APIs are disabled.
 */
export async function evaluateWithExternalProviderIfConfigured(_payload = {}) {
  if (!isExternalIntelligenceConfigured()) {
    return {
      configured: false,
      mode: "RULE_BASED_STATISTICAL",
      advisorySignal: null,
      note: "External intelligence provider is not configured; using explainable local rules.",
    };
  }
  return {
    configured: true,
    mode: "CONFIGURED_STANDBOX",
    advisorySignal: null,
    note: "Adapter scaffold present; external calls require explicitly authorized endpoint mapping without PII exposure.",
  };
}
