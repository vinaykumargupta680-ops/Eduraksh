import {
  getApaarGatewayStatus,
  isApaarGatewayConfigured,
  verifyApaarRecord,
} from "./apaarGateway.js";
import {
  getAicteGatewayStatus,
  isAicteGatewayConfigured,
  verifyInstitutionAffiliation,
} from "./aicteRegistry.js";
import { getEmailProviderStatus } from "./emailProvider.js";
import { getIntelligenceProviderStatus } from "./intelligenceProvider.js";
import { getSmsProviderStatus } from "./smsProvider.js";

export function getIntegrationStatus() {
  return {
    apaarGateway: getApaarGatewayStatus(),
    aicteRegistry: getAicteGatewayStatus(),
    emailOtp: getEmailProviderStatus(),
    mobileOtp: getSmsProviderStatus(),
    intelligenceEngine: getIntelligenceProviderStatus(),
  };
}

export const apaarGateway = {
  isConfigured: isApaarGatewayConfigured,
  getStatus: getApaarGatewayStatus,
  verifyApaarRecord,
};

export const aicteRegistry = {
  isConfigured: isAicteGatewayConfigured,
  getStatus: getAicteGatewayStatus,
  verifyInstitutionAffiliation,
};
