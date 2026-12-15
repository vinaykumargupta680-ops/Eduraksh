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

export function getIntegrationStatus() {
  return {
    apaarGateway: getApaarGatewayStatus(),
    aicteRegistry: getAicteGatewayStatus(),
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
