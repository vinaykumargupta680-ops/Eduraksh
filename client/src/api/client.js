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
      const res = await api.get("/institute/dashboard");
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
      const res = await api.get(`/verify/${token}`);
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

  async getAicteDashboard() {
    if (USE_REAL_API) {
      const res = await api.get("/aicte/dashboard");
      return res.data;
    }
    return mockService.getAicteDashboardData();
  },

  async updateInstituteApproval(instituteId, decision, actor, reason) {
    if (USE_REAL_API) {
      const res = await api.patch(`/aicte/institutes/${instituteId}`, {
        status: decision,
        reason,
      });
      return res.data;
    }
    return mockService.updateInstituteApproval(instituteId, decision, actor, reason);
  },

  async getAdminDashboard() {
    if (USE_REAL_API) {
      const res = await api.get("/admin/dashboard");
      return res.data;
    }
    return mockService.getAdminDashboardData();
  },

  async toggleUserStatus(userId, actor) {
    if (USE_REAL_API) {
      const res = await api.patch(`/admin/users/${userId}/toggle`);
      return res.data;
    }
    return mockService.toggleUserStatus(userId, actor);
  },

  resetDemo() {
    return mockService.resetDemo();
  },
};
