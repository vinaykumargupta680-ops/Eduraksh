import api from "./axios";
import { mockService } from "./mockData";

const USE_REAL_API = import.meta.env.VITE_USE_API === "true";

export const apaarApi = {
  async login(email, password) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/login", { email, password });
      return res.data;
    }
    return mockService.login(email, password);
  },

  async register(payload) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/register", payload);
      return res.data;
    }
    return mockService.register(payload);
  },

  async getInstituteDashboard(instituteId) {
    if (USE_REAL_API) {
      const res = await api.get("/institute/dashboard", {
        params: instituteId ? { instituteId } : undefined,
      });
      return res.data;
    }
    return mockService.getInstituteDashboardData(instituteId);
  },

  async addStudent(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/students", payload);
      return res.data;
    }
    return mockService.addStudent(payload, actor);
  },

  async bulkAddStudents(rows, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/students/bulk", { students: rows });
      return res.data;
    }
    return mockService.bulkAddStudents(rows, actor);
  },

  async getStudentById(studentId) {
    if (USE_REAL_API) {
      const res = await api.get(`/students/${studentId}`);
      return res.data;
    }
    return mockService.getStudentById(studentId);
  },

  async addRecord(studentId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/records`, payload);
      return res.data;
    }
    return mockService.addRecord(studentId, payload, actor);
  },

  async generateVerificationQr(studentId, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/verify/generate", { studentId });
      return res.data;
    }
    return mockService.generateVerificationToken(studentId, actor);
  },

  async verifyToken(token, options) {
    if (USE_REAL_API) {
      const res = await api.get(`/verify/${token}`, {
        params:
          options?.recordHistory === false ? { recordHistory: "false" } : undefined,
      });
      return res.data;
    }
    return mockService.verifyToken(token, options);
  },

  async toggleConsent(studentId, consentGiven, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/consent`, { consentGiven });
      return res.data;
    }
    return mockService.toggleStudentConsent(studentId, consentGiven, actor);
  },

  async updateStudentProfile(studentId, patch, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/profile`, patch);
      return res.data;
    }
    return mockService.updateStudentProfile(studentId, patch, actor);
  },

  async submitApaarVerification(studentId, apaarId, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/apaar-verify`, { apaarId });
      return res.data;
    }
    return mockService.submitApaarVerification(studentId, apaarId, actor);
  },

  async simulateApaarStatus(studentId, status, correctionNote, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/apaar-verify`, {
        status,
        correctionNote,
      });
      return res.data;
    }
    return mockService.simulateApaarStatus(studentId, status, correctionNote, actor);
  },

  async uploadStudentDocument(studentId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/students/${studentId}/documents`, payload);
      return res.data;
    }
    return mockService.uploadStudentDocument(studentId, payload, actor);
  },

  async replaceStudentDocument(studentId, docId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.put(`/students/${studentId}/documents/${docId}`, payload);
      return res.data;
    }
    return mockService.replaceStudentDocument(studentId, docId, payload, actor);
  },

  async deleteStudentDocument(studentId, docId, actor) {
    if (USE_REAL_API) {
      const res = await api.delete(`/students/${studentId}/documents/${docId}`);
      return res.data;
    }
    return mockService.deleteStudentDocument(studentId, docId, actor);
  },

  async respondVerificationRequest(studentId, requestId, decision, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/requests/${requestId}`, {
        decision,
      });
      return res.data;
    }
    return mockService.respondVerificationRequest(studentId, requestId, decision, actor);
  },

  async markNotificationRead(studentId, notificationId) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/notifications/${notificationId}`);
      return res.data;
    }
    return mockService.markNotificationRead(studentId, notificationId);
  },

  async markAllNotificationsRead(studentId) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/notifications/read-all`);
      return res.data;
    }
    return mockService.markAllNotificationsRead(studentId);
  },

  async changePassword(userId, currentPassword, newPassword, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/auth/change-password", {
        currentPassword,
        newPassword,
      });
      return res.data;
    }
    return mockService.changePassword(userId, currentPassword, newPassword, actor);
  },

  async toggleTwoFactor(studentId, enabled, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/students/${studentId}/2fa`, { enabled });
      return res.data;
    }
    return mockService.toggleTwoFactor(studentId, enabled, actor);
  },

  async getAdminDashboard() {
    if (USE_REAL_API) {
      const res = await api.get("/admin/dashboard");
      return res.data;
    }
    return mockService.getAdminDashboardData();
  },

  async addCollegeDepartment(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/institutes/${instituteId}/departments`, payload);
      return res.data;
    }
    return mockService.addCollegeDepartment(instituteId, payload, actor);
  },

  async updateCollegeProfile(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/institutes/${instituteId}/profile`, payload);
      return res.data;
    }
    return mockService.updateCollegeProfile(instituteId, payload, actor);
  },

  async sendCollegeNotice(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/institutes/${instituteId}/notices`, payload);
      return res.data;
    }
    return mockService.sendCollegeNotice(instituteId, payload, actor);
  },

  async createCollegeVerificationRequest(instituteId, payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post(`/institutes/${instituteId}/verification-requests`, payload);
      return res.data;
    }
    return mockService.createCollegeVerificationRequest(instituteId, payload, actor);
  },

  async toggleUserStatus(userId, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/users/${userId}/toggle`);
      return res.data;
    }
    return mockService.toggleUserStatus(userId, actor);
  },

  async registerInstitution(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/institutions", payload);
      return res.data;
    }
    return mockService.registerInstitution(payload, actor);
  },

  async updateAdminInstitutionStatus(instituteId, status, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/institutions/${instituteId}`, { status, note });
      return res.data;
    }
    return mockService.updateAdminInstitutionStatus(instituteId, status, note, actor);
  },

  async logAdminStudentAccess(studentId, actor) {
    if (USE_REAL_API) {
      await api.post(`/admin/students/${studentId}/access-log`);
      return;
    }
    return mockService.logAdminStudentAccess(studentId, actor);
  },

  async flagStudentDuplicate(studentId, flagged, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/students/${studentId}/duplicate`, { flagged });
      return res.data;
    }
    return mockService.flagStudentDuplicate(studentId, flagged, actor);
  },

  async updateStudentRecordStatus(studentId, nextStatus, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/students/${studentId}/status`, { status: nextStatus, note });
      return res.data;
    }
    return mockService.updateStudentRecordStatus(studentId, nextStatus, note, actor);
  },

  async adminUpdateVerificationStatus(studentId, status, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/verification/${studentId}`, { status, note });
      return res.data;
    }
    return mockService.adminUpdateVerificationStatus(studentId, status, note, actor);
  },

  async adminReviewDocument(studentId, docId, status, note, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/documents/${studentId}/${docId}`, { status, note });
      return res.data;
    }
    return mockService.adminReviewDocument(studentId, docId, status, note, actor);
  },

  async sendAdminAnnouncement(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/announcements", payload);
      return res.data;
    }
    return mockService.sendAdminAnnouncement(payload, actor);
  },

  async assignAdminRoleUser(payload, actor) {
    if (USE_REAL_API) {
      const res = await api.post("/admin/roles/assign", payload);
      return res.data;
    }
    return mockService.assignAdminRoleUser(payload, actor);
  },

  async logAdminExport(format, reportTitle, actor) {
    if (USE_REAL_API) {
      await api.post("/admin/exports/log", { format, reportTitle });
      return;
    }
    return mockService.logAdminExport(format, reportTitle, actor);
  },

  async resetDemo() {
    if (USE_REAL_API) {
      const res = await api.post("/demo/reset");
      return res.data;
    }
    return mockService.resetDemo();
  },
};
