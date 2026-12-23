import api, { BASE_API_URL, setCsrfToken } from "./axios";

const USE_REAL_API = import.meta.env.VITE_USE_API === "true";

async function getMockService() {
  if (USE_REAL_API) {
    throw new Error("Mock data fallback is disabled when VITE_USE_API=true.");
  }
  const { mockService } = await import("./mockData");
  return mockService;
}

export const apaarApi = {
  async getAuthProviders() {
    if (USE_REAL_API) {
      const res = await api.get("/auth/providers");
      return res.data;
    }
    return {
      googleEnabled: false,
      googleIdTokenEnabled: false,
      emailOtpEnabled: false,
      mobileOtpEnabled: false,
      demoEnabled: false,
    };
  },

  async login(email, password, expectedRole = null) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/login", {
        email,
        password,
        ...(expectedRole ? { expectedRole } : {}),
      });
      if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      return res.data;
    }
    return (await getMockService()).login(email, password);
  },

  async requestLegacyEmailOtp() {
    const res = await api.post("/auth/legacy-email/request-otp");
    return res.data;
  },

  async verifyLegacyEmailOtp(payload) {
    const res = await api.post("/auth/legacy-email/verify-otp", payload);
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async requestLegacyEmailRecovery(payload) {
    const res = await api.post("/auth/legacy-email/recovery-request", payload);
    return res.data;
  },

  async requestEmailOtp(payload) {
    const res = await api.post("/auth/otp/request", payload);
    return res.data;
  },

  async verifyEmailOtp(payload) {
    const res = await api.post("/auth/otp/verify", payload);
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async requestEmailChangeOtp(payload) {
    const res = await api.post("/auth/email-change/request-otp", payload);
    return res.data;
  },

  async verifyEmailChangeOtp(payload) {
    const res = await api.post("/auth/email-change/verify-otp", payload);
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  getGoogleStartUrl(mode = "signin") {
    return `${BASE_API_URL}/auth/google/start?mode=${encodeURIComponent(mode)}`;
  },

  async verifyGoogleIdToken(idToken, nonce) {
    const res = await api.post("/auth/google/verify-token", { idToken, nonce });
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async getGoogleLinkContext() {
    const res = await api.get("/auth/google/link-context");
    return res.data;
  },

  async linkGoogleAccount(linkToken, password) {
    const res = await api.post("/auth/google/link", {
      ...(linkToken ? { linkToken } : {}),
      password,
    });
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async getPendingGoogleRegistration() {
    const res = await api.get("/auth/google/pending");
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async completeGoogleRegistration(payload) {
    const res = await api.post("/auth/google/complete-registration", payload);
    if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
    return res.data;
  },

  async cancelGoogleRegistration() {
    const res = await api.post("/auth/google/cancel-registration");
    return res.data;
  },

  async requestMobileOtp(mobile) {
    const res = await api.post("/auth/mobile-otp/request", { mobile });
    return res.data;
  },

  async logout() {
    if (USE_REAL_API) {
      await api.post("/auth/logout").catch(() => {});
      setCsrfToken("");
      return { ok: true };
    }
    return { ok: true };
  },

  async logoutAll() {
    if (USE_REAL_API) {
      const res = await api.post("/auth/logout-all");
      setCsrfToken("");
      return res.data;
    }
    return { ok: true, revokedCount: 0 };
  },

  async getActiveSessions() {
    if (USE_REAL_API) {
      const res = await api.get("/auth/sessions");
      return res.data?.sessions || [];
    }
    return [];
  },

  async revokeSession(sessionId) {
    if (USE_REAL_API) {
      const res = await api.delete(`/auth/sessions/${sessionId}`);
      return res.data;
    }
    return { ok: true };
  },

  async register(payload) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/register", payload);
      if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      return res.data;
    }
    return (await getMockService()).register(payload);
  },

  async getApprovedInstitutions() {
    if (USE_REAL_API) {
      const res = await api.get("/auth/institutions");
      return res.data?.institutions || [];
    }
    const mock = await getMockService();
    if (typeof mock.getApprovedInstitutions === "function") {
      return mock.getApprovedInstitutions();
    }
    return [];
  },

  async getMe() {
    if (USE_REAL_API) {
      const res = await api.get("/auth/me");
      if (res.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      return res.data;
    }
    return { user: null };
  },

  async getInstituteDashboard(instituteId) {
    if (USE_REAL_API) {
      const res = await api.get("/institute/dashboard", {
        params: instituteId ? { instituteId } : undefined,
      });
      return res.data;
    }
    return (await getMockService()).getInstituteDashboardData(instituteId);
  },

  async addStudent(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/students", payload);
      return res.data;
    }
    return (await getMockService()).addStudent(payload, actor);
  },

  async bulkAddStudents(rows, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/students/bulk", { students: rows });
      return res.data;
    }
    return (await getMockService()).bulkAddStudents(rows, actor);
  },

  async bulkUploadSpreadsheetFile(file) {
    if (USE_REAL_API) {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/students/bulk-upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    }
    throw new Error("Multipart Excel upload requires real API mode");
  },

  async downloadBulkTemplate(format = "xlsx") {
    if (USE_REAL_API) {
      const res = await api.get("/students/bulk-template", {
        params: { format },
        responseType: "blob",
      });
      return res.data;
    }
    return null;
  },

  async linkStudentInstitution(studentId, payload) {
    if (USE_REAL_API) {
      const res = await api.post(
        `/students/${studentId}/link-institution`,
        payload
      );
      return res.data;
    }
    throw new Error("Institution linking requires real API mode");
  },

  async reviewStudentLinkRequest(instituteId, studentId, decision) {
    if (USE_REAL_API) {
      const res = await api.patch(
        `/institutes/${instituteId}/student-links/${studentId}`,
        { decision }
      );
      return res.data;
    }
    throw new Error("Link approval requires real API mode");
  },

  async getStudentById(studentId) {
    if (USE_REAL_API) {
      const res = await api.get(`/students/${studentId}`);
      return res.data;
    }
    return (await getMockService()).getStudentById(studentId);
  },

  async addRecord(studentId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/records`, payload);
      return res.data;
    }
    return (await getMockService()).addRecord(studentId, payload, actor);
  },

  async updateRecord(studentId, recordId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(
        `/students/${studentId}/records/${recordId}`,
        payload
      );
      return res.data;
    }
    const mock = await getMockService();
    if (typeof mock.updateRecord === "function") {
      return mock.updateRecord(studentId, recordId, payload, actor);
    }
    throw new Error("Record update requires real API mode");
  },

  async generateVerificationQr(studentId, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/verify/generate", { studentId });
      return res.data;
    }
    return (await getMockService()).generateVerificationToken(studentId, actor);
  },

  async verifyToken(token, options) {
    if (USE_REAL_API) {
      const res = await api.get(`/verify/${token}`, {
        params: { _ts: Date.now() },
      });
      return res.data;
    }
    return (await getMockService()).verifyToken(token, options);
  },

  async toggleConsent(studentId, consentGiven, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/consent`, {
        consentGiven,
      });
      return res.data;
    }
    return (await getMockService()).toggleStudentConsent(
      studentId,
      consentGiven,
      actor
    );
  },

  async updateStudentProfile(studentId, patch, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/profile`, patch);
      return res.data;
    }
    return (await getMockService()).updateStudentProfile(studentId, patch, actor);
  },

  async submitApaarVerification(studentId, apaarId, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/apaar-verify`, {
        apaarId,
      });
      return res.data;
    }
    return (await getMockService()).submitApaarVerification(
      studentId,
      apaarId,
      actor
    );
  },

  async simulateApaarStatus(studentId, status, correctionNote, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/apaar-verify`, {
        status,
        correctionNote,
      });
      return res.data;
    }
    return (await getMockService()).simulateApaarStatus(
      studentId,
      status,
      correctionNote,
      actor
    );
  },

  async uploadStudentDocument(studentId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/documents`, payload);
      return res.data;
    }
    return (await getMockService()).uploadStudentDocument(
      studentId,
      payload,
      actor
    );
  },

  async replaceStudentDocument(studentId, docId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.put(
        `/students/${studentId}/documents/${docId}`,
        payload
      );
      return res.data;
    }
    return (await getMockService()).replaceStudentDocument(
      studentId,
      docId,
      payload,
      actor
    );
  },

  async deleteStudentDocument(studentId, docId, actor) {
    if (USE_REAL_API) {
      const res = await api.delete(`/students/${studentId}/documents/${docId}`);
      return res.data;
    }
    return (await getMockService()).deleteStudentDocument(
      studentId,
      docId,
      actor
    );
  },

  async respondVerificationRequest(studentId, requestId, decision, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(
        `/students/${studentId}/requests/${requestId}`,
        { decision }
      );
      return res.data;
    }
    return (await getMockService()).respondVerificationRequest(
      studentId,
      requestId,
      decision,
      actor
    );
  },

  async getCorrectionRequests(studentId) {
    if (USE_REAL_API) {
      const res = await api.get(`/students/${studentId}/correction-requests`);
      return res.data;
    }
    return [];
  },

  async submitCorrectionRequest(studentId, payload) {
    const res = await api.post(`/students/${studentId}/correction-requests`, payload);
    return res.data;
  },

  async reviewCorrectionRequest(studentId, requestId, decision, reviewNote = "") {
    const res = await api.patch(
      `/students/${studentId}/correction-requests/${requestId}`,
      { decision, reviewNote }
    );
    return res.data;
  },

  async markNotificationRead(studentId, notificationId) {
    if (USE_REAL_API) {
      const res = await api.patch(
        `/students/${studentId}/notifications/${notificationId}`
      );
      return res.data;
    }
    return (await getMockService()).markNotificationRead(
      studentId,
      notificationId
    );
  },

  async markAllNotificationsRead(studentId) {
    if (USE_REAL_API) {
      const res = await api.patch(
        `/students/${studentId}/notifications/read-all`
      );
      return res.data;
    }
    return (await getMockService()).markAllNotificationsRead(studentId);
  },

  async changePassword(userId, currentPassword, newPassword, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/change-password", {
        currentPassword,
        newPassword,
      });
      return res.data;
    }
    return (await getMockService()).changePassword(
      userId,
      currentPassword,
      newPassword,
      actor
    );
  },

  async toggleTwoFactor(studentId, enabled, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/2fa`, { enabled });
      return res.data;
    }
    return (await getMockService()).toggleTwoFactor(studentId, enabled, actor);
  },

  async getAdminDashboard(scope = "all") {
    if (USE_REAL_API) {
      const res = await api.get("/admin/dashboard", {
        params: scope && scope !== "all" ? { scope } : undefined,
      });
      return res.data;
    }
    return (await getMockService()).getAdminDashboardData();
  },

  async addCollegeDepartment(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(
        `/institutes/${instituteId}/departments`,
        payload
      );
      return res.data;
    }
    return (await getMockService()).addCollegeDepartment(
      instituteId,
      payload,
      actor
    );
  },

  async updateCollegeProfile(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/institutes/${instituteId}/profile`, payload);
      return res.data;
    }
    return (await getMockService()).updateCollegeProfile(
      instituteId,
      payload,
      actor
    );
  },

  async sendCollegeNotice(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/institutes/${instituteId}/notices`, payload);
      return res.data;
    }
    return (await getMockService()).sendCollegeNotice(
      instituteId,
      payload,
      actor
    );
  },

  async createCollegeVerificationRequest(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(
        `/institutes/${instituteId}/verification-requests`,
        payload
      );
      return res.data;
    }
    return (await getMockService()).createCollegeVerificationRequest(
      instituteId,
      payload,
      actor
    );
  },

  async toggleUserStatus(userId, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/users/${userId}/toggle`);
      return res.data;
    }
    return (await getMockService()).toggleUserStatus(userId, actor);
  },

  async registerInstitution(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/institutions", payload);
      return res.data;
    }
    return (await getMockService()).registerInstitution(payload, actor);
  },

  async updateAdminInstitutionStatus(instituteId, status, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/institutions/${instituteId}`, {
        status,
        note,
      });
      return res.data;
    }
    return (await getMockService()).updateAdminInstitutionStatus(
      instituteId,
      status,
      note,
      actor
    );
  },

  async logAdminStudentAccess(studentId, actor) {
    if (USE_REAL_API) {
      await api.post(`/admin/students/${studentId}/access-log`);
      return;
    }
    return (await getMockService()).logAdminStudentAccess(studentId, actor);
  },

  async flagStudentDuplicate(studentId, flagged, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/students/${studentId}/duplicate`, {
        flagged,
      });
      return res.data;
    }
    return (await getMockService()).flagStudentDuplicate(
      studentId,
      flagged,
      actor
    );
  },

  async updateStudentRecordStatus(studentId, nextStatus, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/students/${studentId}/status`, {
        status: nextStatus,
        note,
      });
      return res.data;
    }
    return (await getMockService()).updateStudentRecordStatus(
      studentId,
      nextStatus,
      note,
      actor
    );
  },

  async adminUpdateVerificationStatus(
    studentId,
    status,
    note,
    actor,
    track = "institution"
  ) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/verification/${studentId}`, {
        status,
        note,
        track,
      });
      return res.data;
    }
    return (await getMockService()).adminUpdateVerificationStatus(
      studentId,
      status,
      note,
      actor
    );
  },

  async adminReviewDocument(studentId, docId, status, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/documents/${studentId}/${docId}`, {
        status,
        note,
      });
      return res.data;
    }
    return (await getMockService()).adminReviewDocument(
      studentId,
      docId,
      status,
      note,
      actor
    );
  },

  async sendAdminAnnouncement(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/announcements", payload);
      return res.data;
    }
    return (await getMockService()).sendAdminAnnouncement(payload, actor);
  },

  async assignAdminRoleUser(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/roles/assign", payload);
      return res.data;
    }
    return (await getMockService()).assignAdminRoleUser(payload, actor);
  },

  async logAdminExport(format, reportTitle, actor, scope = null) {
    if (USE_REAL_API) {
      await api.post("/admin/exports/log", { format, reportTitle, ...(scope ? { scope } : {}) });
      return;
    }
    return (await getMockService()).logAdminExport(format, reportTitle, actor);
  },

  async resetDemo() {
    if (USE_REAL_API) {
      const res = await api.post("/demo/reset");
      return res.data;
    }
    return (await getMockService()).resetDemo();
  },

  async getAdminIntelligenceOverview(params = {}) {
    const res = await api.get("/intelligence/admin/overview", { params });
    return res.data;
  },

  async runAdminIntelligenceScan(payload = {}) {
    const res = await api.post("/intelligence/admin/scan", payload);
    return res.data;
  },

  async getInstituteIntelligenceOverview(params = {}) {
    const res = await api.get("/intelligence/institute/overview", { params });
    return res.data;
  },

  async runInstituteIntelligenceScan(payload = {}) {
    const res = await api.post("/intelligence/institute/scan", payload);
    return res.data;
  },

  async getIntelligenceAlertDetail(alertId) {
    const res = await api.get(`/intelligence/alerts/${alertId}`);
    return res.data;
  },

  async reviewIntelligenceAlert(alertId, payload) {
    const res = await api.patch(`/intelligence/alerts/${alertId}/review`, payload);
    return res.data;
  },

  async saveSeatIntakeConfig(payload) {
    const res = await api.post("/intelligence/seat-intake", payload);
    return res.data;
  },

  async verifySeatIntakeConfig(id, payload) {
    const res = await api.patch(`/intelligence/seat-intake/${id}/verify`, payload);
    return res.data;
  },

  async getIntelligenceTrends(params = {}) {
    const res = await api.get("/intelligence/trends", { params });
    return res.data;
  },

  async getComplianceSummary(params = {}) {
    const res = await api.get("/intelligence/compliance", { params });
    return res.data;
  },

  async exportComplianceEvidenceReport(params = {}) {
    const res = await api.get("/intelligence/compliance/export", { params });
    return res.data;
  },
};
