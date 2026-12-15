import { calculateSgpa, deriveResult, isValidApaar } from "../utils/apaar.js";

const STORAGE_KEY = "eduraksh_apaar_store_v4";

const initialSeedData = () => ({
  users: [
    {
      id: "usr-inst-1",
      name: "Dr. Rajeshwar Rao",
      email: "institute@eduraksh.edu.in",
      password: "demo123",
      role: "institute",
      instituteId: "inst-1",
      status: "Active",
      lastLogin: "2026-12-13T08:45:00.000Z",
    },
    {
      id: "usr-inst-3",
      name: "Prof. Meenakshi Deshmukh",
      email: "pending@eduraksh.edu.in",
      password: "demo123",
      role: "institute",
      instituteId: "inst-3",
      status: "Active",
      lastLogin: "2026-12-12T16:15:00.000Z",
    },
    {
      id: "usr-stu-1",
      name: "Aarav Sharma",
      email: "aarav.sharma@eduraksh.edu.in",
      password: "demo123",
      role: "student",
      studentId: "stu-1",
      instituteId: "inst-1",
      status: "Active",
      lastLogin: "2026-12-13T07:30:00.000Z",
    },
    {
      id: "usr-admin-1",
      name: "Vikramaditya Sen",
      email: "admin@eduraksh.edu.in",
      password: "demo123",
      role: "admin",
      status: "Active",
      lastLogin: "2026-12-13T09:10:00.000Z",
    },
  ],
  institutes: [
    {
      id: "inst-1",
      name: "Bharat Institute of Technology & Sciences",
      code: "BITS-DEL",
      aisheCode: "C-90124",
      address: "Plot 14, Knowledge Corridor, Rohini Sector 18",
      city: "New Delhi",
      state: "Delhi",
      university: "Delhi Technical University",
      affiliation: "AICTE Demo Registry · Autonomous",
      nodalOfficer: {
        name: "Dr. Rajeshwar Rao",
        designation: "Principal & APAAR Nodal Officer",
        email: "institute@eduraksh.edu.in",
        phone: "+91 11 2789 4410",
      },
      status: "approved",
      submittedAt: "2026-10-12",
      approvedAt: "2026-10-15",
    },
    {
      id: "inst-2",
      name: "Narmada Institute of Engineering & Research",
      code: "NIER-MP",
      aisheCode: "C-90451",
      address: "NH-12 Hoshangabad Road, Misrod",
      city: "Bhopal",
      state: "Madhya Pradesh",
      university: "RGPV Bhopal",
      affiliation: "AICTE Demo Registry · Affiliated",
      nodalOfficer: {
        name: "Dr. Alok Tiwari",
        designation: "Dean Academics & Nodal Officer",
        email: "nodal.nier@eduraksh.edu.in",
        phone: "+91 755 280 9120",
      },
      status: "approved",
      submittedAt: "2026-10-18",
      approvedAt: "2026-10-22",
    },
    {
      id: "inst-3",
      name: "Deccan College of Computing & Design",
      code: "DCCD-MH",
      aisheCode: "C-90882",
      address: "Survey 42, Baner Academic Park",
      city: "Pune",
      state: "Maharashtra",
      university: "Savitribai Phule Pune University",
      affiliation: "Pending Verification Review",
      nodalOfficer: {
        name: "Prof. Meenakshi Deshmukh",
        designation: "Director & Nodal Coordinator",
        email: "pending@eduraksh.edu.in",
        phone: "+91 20 2729 8810",
      },
      status: "pending",
      submittedAt: "2026-12-10",
      approvedAt: null,
    },
    {
      id: "inst-4",
      name: "Cauvery Institute of Applied Sciences",
      code: "CIAS-KA",
      aisheCode: "C-91003",
      address: "8th Mile, Tumkur Main Road, Peenya",
      city: "Bengaluru",
      state: "Karnataka",
      university: "VTU Belagavi",
      affiliation: "Pending Verification Review",
      nodalOfficer: {
        name: "Dr. Karthik Hegde",
        designation: "Registrar & Nodal Officer",
        email: "nodal.cias@eduraksh.edu.in",
        phone: "+91 80 2839 6612",
      },
      status: "pending",
      submittedAt: "2026-12-11",
      approvedAt: null,
    },
    {
      id: "inst-5",
      name: "Eastern Gateway Technical Campus",
      code: "EGTC-WB",
      aisheCode: "C-90319",
      address: "Sector V, Salt Lake Electronic Complex",
      city: "Kolkata",
      state: "West Bengal",
      university: "MAKAUT",
      affiliation: "Action Required · Annexure Incomplete",
      nodalOfficer: {
        name: "Prof. Subhashis Chatterjee",
        designation: "Principal In-Charge",
        email: "nodal.egtc@eduraksh.edu.in",
        phone: "+91 33 2367 1104",
      },
      status: "rejected",
      submittedAt: "2026-11-04",
      approvedAt: null,
      rejectionReason: "Incomplete AISHE accreditation annexure",
    },
  ],
  students: [
    {
      id: "stu-1",
      instituteId: "inst-1",
      name: "Aarav Sharma",
      apaarId: "901234567890",
      dob: "2004-08-15",
      gender: "Male",
      mobile: "+91 98100 44210",
      email: "aarav.sharma@eduraksh.edu.in",
      university: "Delhi Technical University",
      enrollmentNo: "DTU/2023/CSE/0418",
      course: "B.Tech",
      branch: "Computer Science & Engineering",
      admissionYear: 2023,
      photoUrl: "",
      status: "Verified",
      consentGiven: true,
      apaarVerification: {
        status: "Verified",
        submittedAt: "2026-11-20T10:15:00.000Z",
        reviewedAt: "2026-11-22T14:30:00.000Z",
        correctionNote: "",
        history: [
          {
            id: "avh-1",
            timestamp: "2026-11-22T14:30:00.000Z",
            status: "Verified",
            note: "Demo / Simulated verification approved by institute reviewer",
          },
          {
            id: "avh-2",
            timestamp: "2026-11-20T10:15:00.000Z",
            status: "Pending",
            note: "Submitted 12-digit APAAR ID for format & institute verification",
          },
        ],
      },
      schooling: {
        class10: {
          board: "CBSE",
          school: "Kendriya Vidyalaya Sector 8, New Delhi",
          year: 2021,
          score: "94.2%",
          certificateNo: "CBSE-X-2021-88412",
        },
        class12: {
          board: "CBSE",
          school: "Kendriya Vidyalaya Sector 8, New Delhi",
          year: 2023,
          score: "92.8%",
          certificateNo: "CBSE-XII-2023-55190",
        },
      },
      backlogs: [],
      certificates: [
        {
          id: "cert-1",
          title: "Academic Merit Certificate (Semester 1–3)",
          issuer: "Bharat Institute of Technology & Sciences",
          issuedAt: "2025-02-01",
          code: "BITS-MERIT-2025-09",
        },
        {
          id: "cert-2",
          title: "Bonafide Student Enrollment Certificate",
          issuer: "Office of Academic Affairs, BITS Delhi",
          issuedAt: "2026-08-12",
          code: "BITS-BON-2026-412",
        },
      ],
      documents: [
        {
          id: "doc-1",
          title: "Class 10 Board Marksheet",
          type: "Class 10 Marksheet",
          fileName: "aarav_class10_cbse.pdf",
          mimeType: "application/pdf",
          sizeLabel: "420 KB",
          uploadedAt: "2026-10-14T09:00:00.000Z",
          status: "Verified",
          note: "Verified against admission dossier",
          lockedByCollege: true,
          previewText:
            "CBSE Senior Secondary Examination (Class X) — Fictional Demo Document\nCandidate: Aarav Sharma | Aggregate: 94.2% | Status: Verified",
        },
        {
          id: "doc-2",
          title: "Class 12 Board Marksheet",
          type: "Class 12 Marksheet",
          fileName: "aarav_class12_cbse.pdf",
          mimeType: "application/pdf",
          sizeLabel: "485 KB",
          uploadedAt: "2026-10-14T09:05:00.000Z",
          status: "Verified",
          note: "Verified by Institute Admission Cell",
          lockedByCollege: true,
          previewText:
            "CBSE Class XII PCM Marksheet — Fictional Demo Document\nCandidate: Aarav Sharma | Aggregate: 92.8% | Status: Verified",
        },
        {
          id: "doc-3",
          title: "Semester 3 Provisional Grade Card",
          type: "Semester Transcript",
          fileName: "sem3_provisional_transcript.png",
          mimeType: "image/png",
          sizeLabel: "310 KB",
          uploadedAt: "2026-12-09T11:20:00.000Z",
          status: "Pending Review",
          note: "Awaiting faculty advisor counter-signature",
          lockedByCollege: false,
          previewText:
            "Semester 3 Transcript — SGPA: 9.10 | Credits: 24 | Result: Pass",
        },
        {
          id: "doc-4",
          title: "College Student ID Scan",
          type: "College ID Card",
          fileName: "student_id_front_scan.jpg",
          mimeType: "image/jpeg",
          sizeLabel: "215 KB",
          uploadedAt: "2026-12-10T15:10:00.000Z",
          status: "Correction Needed",
          note: "Barcode corner is cropped. Please re-upload a clear full-frame JPG/PNG or PDF.",
          lockedByCollege: false,
          previewText:
            "Bharat Institute of Technology & Sciences — ID Card Scan (Correction Requested)",
        },
      ],
      verificationRequests: [
        {
          id: "vr-101",
          requesterName: "National Scholarship Portal (Demo)",
          organizationType: "Scholarship Agency",
          purpose: "Merit-cum-Means Scholarship Renewal 2026–27",
          requestedFields: ["Name", "Masked APAAR ID", "Course & College", "Average SGPA"],
          requestedAt: "2026-12-12T10:00:00.000Z",
          status: "Pending",
          decidedAt: null,
        },
        {
          id: "vr-102",
          requesterName: "TechNova Campus Recruitment Desk",
          organizationType: "Verified Employer",
          purpose: "Summer Internship Eligibility & Enrollment Verification",
          requestedFields: ["Name", "Masked APAAR ID", "Enrollment Status", "Credits Earned"],
          requestedAt: "2026-12-13T06:45:00.000Z",
          status: "Pending",
          decidedAt: null,
        },
        {
          id: "vr-100",
          requesterName: "AICTE Academic Bank Audit",
          organizationType: "Regulatory Body",
          purpose: "Annual Credit Accumulation Sync",
          requestedFields: ["Masked APAAR ID", "Total Credits", "Institute Code"],
          requestedAt: "2026-12-04T09:20:00.000Z",
          status: "Approved",
          decidedAt: "2026-12-04T11:05:00.000Z",
        },
      ],
      consentHistory: [
        {
          id: "ch-1",
          timestamp: "2026-12-04T11:05:00.000Z",
          target: "AICTE Academic Bank Audit",
          decision: "Approved",
          fieldsShared: "Masked APAAR ID, Total Credits, Institute Code",
          note: "Student approved single-purpose regulatory audit request",
        },
        {
          id: "ch-2",
          timestamp: "2026-11-23T09:00:00.000Z",
          target: "Public QR Verification Pass",
          decision: "Enabled",
          fieldsShared: "Name, Masked APAAR ID, Course, Institute, CGPA",
          note: "Global QR sharing consent enabled by student",
        },
      ],
      notifications: [
        {
          id: "not-1",
          category: "Document",
          title: "Document correction requested",
          message:
            "College Student ID Scan needs a clearer upload (barcode corner cropped).",
          timestamp: "2026-12-12T16:40:00.000Z",
          read: false,
        },
        {
          id: "not-2",
          category: "APAAR",
          title: "New verification consent request",
          message:
            "TechNova Campus Recruitment Desk requested access to verify your enrollment.",
          timestamp: "2026-12-13T06:45:00.000Z",
          read: false,
        },
        {
          id: "not-3",
          category: "College",
          title: "Semester 4 Exam Registration Reminder",
          message:
            "Verify your APAAR profile details and enrollment number before Dec 28, 2026.",
          timestamp: "2026-12-11T09:00:00.000Z",
          read: true,
        },
      ],
      security: {
        twoFactorEnabled: false,
        accessActivity: [
          {
            id: "act-1",
            device: "Chrome on Windows",
            location: "New Delhi, IN (Demo)",
            timestamp: "2026-12-13T07:30:00.000Z",
            status: "Success",
          },
          {
            id: "act-2",
            device: "Public QR Verify Scan",
            location: "Employer Portal",
            timestamp: "2026-12-13T08:30:00.000Z",
            status: "Consent Verified",
          },
        ],
      },
      recentActivity: [
        {
          id: "ra-1",
          timestamp: "2026-12-13T08:30:00.000Z",
          title: "Public QR verification completed",
          detail: "Employer Portal verified enrollment via demo-valid-token",
          type: "verify",
        },
        {
          id: "ra-2",
          timestamp: "2026-12-10T15:10:00.000Z",
          title: "Uploaded College Student ID Scan",
          detail: "Status: Correction Needed",
          type: "document",
        },
        {
          id: "ra-3",
          timestamp: "2026-11-22T14:30:00.000Z",
          title: "APAAR ID Verified (Demo / Simulated)",
          detail: "12-digit ID XXXX-XXXX-7890 approved",
          type: "apaar",
        },
      ],
      records: [
        {
          id: "rec-101",
          semester: "Semester 1",
          marks: 86,
          sgpa: "8.60",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-12T10:00:00.000Z",
        },
        {
          id: "rec-102",
          semester: "Semester 2",
          marks: 89,
          sgpa: "8.90",
          credits: 24,
          result: "Pass",
          addedAt: "2024-06-20T10:00:00.000Z",
        },
        {
          id: "rec-103",
          semester: "Semester 3",
          marks: 91,
          sgpa: "9.10",
          credits: 24,
          result: "Pass",
          addedAt: "2025-01-15T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-2",
      instituteId: "inst-1",
      name: "Priya Nair",
      apaarId: "812345678901",
      dob: "2004-03-22",
      course: "B.Tech",
      branch: "Electronics & Communication",
      admissionYear: 2023,
      status: "Verified",
      consentGiven: true,
      records: [
        {
          id: "rec-201",
          semester: "Semester 1",
          marks: 84,
          sgpa: "8.40",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-14T11:30:00.000Z",
        },
        {
          id: "rec-202",
          semester: "Semester 2",
          marks: 88,
          sgpa: "8.80",
          credits: 23,
          result: "Pass",
          addedAt: "2024-06-22T11:30:00.000Z",
        },
      ],
    },
    {
      id: "stu-3",
      instituteId: "inst-1",
      name: "Rohan Kulkarni",
      apaarId: "723456789012",
      dob: "2003-11-09",
      course: "M.Tech",
      branch: "Artificial Intelligence & ML",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-301",
          semester: "Semester 1",
          marks: 92,
          sgpa: "9.20",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-18T09:15:00.000Z",
        },
      ],
    },
    {
      id: "stu-4",
      instituteId: "inst-1",
      name: "Ananya Verma",
      apaarId: "634567890123",
      dob: "2005-01-27",
      course: "BCA",
      branch: "Cloud & Cyber Security",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-401",
          semester: "Semester 1",
          marks: 79,
          sgpa: "7.90",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-20T14:20:00.000Z",
        },
      ],
    },
    {
      id: "stu-5",
      instituteId: "inst-2",
      name: "Kabir Malhotra",
      apaarId: "545678901234",
      dob: "2003-07-04",
      course: "B.Tech",
      branch: "Mechanical Engineering",
      admissionYear: 2022,
      status: "Verified",
      consentGiven: true,
      records: [
        {
          id: "rec-501",
          semester: "Semester 1",
          marks: 77,
          sgpa: "7.70",
          credits: 22,
          result: "Pass",
          addedAt: "2023-01-10T10:00:00.000Z",
        },
        {
          id: "rec-502",
          semester: "Semester 2",
          marks: 81,
          sgpa: "8.10",
          credits: 22,
          result: "Pass",
          addedAt: "2023-06-15T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-6",
      instituteId: "inst-1",
      name: "Sneha Iyer",
      apaarId: "456789012345",
      dob: "2004-12-19",
      course: "B.Tech",
      branch: "Data Science",
      admissionYear: 2023,
      status: "Consent Off",
      consentGiven: false,
      records: [
        {
          id: "rec-601",
          semester: "Semester 1",
          marks: 85,
          sgpa: "8.50",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-16T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-7",
      instituteId: "inst-3",
      name: "Siddharth Joshi",
      apaarId: "367890123456",
      dob: "2005-05-11",
      course: "B.Des",
      branch: "Human-Computer Interaction",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-701",
          semester: "Semester 1",
          marks: 88,
          sgpa: "8.80",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-21T10:00:00.000Z",
        },
      ],
    },
  ],
  verificationTokens: [
    {
      token: "demo-valid-token",
      studentId: "stu-1",
      createdAt: "2026-12-13T08:00:00.000Z",
      expiresAt: "2027-12-31T23:59:59.000Z",
      revoked: false,
    },
    {
      token: "verify-priya-2026",
      studentId: "stu-2",
      createdAt: "2026-12-12T10:30:00.000Z",
      expiresAt: "2027-12-31T23:59:59.000Z",
      revoked: false,
    },
    {
      token: "expired-token",
      studentId: "stu-1",
      createdAt: "2026-01-01T08:00:00.000Z",
      expiresAt: "2026-02-01T08:00:00.000Z",
      revoked: true,
    },
  ],
  verificationHistory: [
    {
      id: "vh-1",
      studentId: "stu-1",
      token: "demo-valid-token",
      verifiedAt: "2026-12-13T08:30:00.000Z",
      verifierLabel: "Public QR Scanner (Employer Portal)",
      outcome: "Verified",
    },
    {
      id: "vh-2",
      studentId: "stu-1",
      token: "demo-valid-token",
      verifiedAt: "2026-12-11T14:15:00.000Z",
      verifierLabel: "Scholarship Verification Desk",
      outcome: "Verified",
    },
    {
      id: "vh-3",
      studentId: "stu-2",
      token: "verify-priya-2026",
      verifiedAt: "2026-12-12T11:10:00.000Z",
      verifierLabel: "Internship Background Check",
      outcome: "Verified",
    },
  ],
  auditLogs: [
    {
      id: "log-1",
      timestamp: "2026-12-13T09:05:00.000Z",
      actorName: "Smt. Kavita Krishnan",
      actorRole: "AICTE",
      action: "QUEUE_REVIEW",
      target: "Deccan College of Computing & Design",
      details: "Pending institutional accreditation verification",
    },
    {
      id: "log-2",
      timestamp: "2026-12-13T08:45:00.000Z",
      actorName: "Dr. Rajeshwar Rao",
      actorRole: "Institute",
      action: "QR_GENERATED",
      target: "Aarav Sharma (XXXX-XXXX-7890)",
      details: "Issued verification token demo-valid-token",
    },
    {
      id: "log-3",
      timestamp: "2026-12-13T08:30:00.000Z",
      actorName: "Public Verifier",
      actorRole: "Verifier",
      action: "VERIFY_SUCCESS",
      target: "Aarav Sharma (XXXX-XXXX-7890)",
      details: "Credential verified with student consent",
    },
    {
      id: "log-4",
      timestamp: "2026-12-12T16:20:00.000Z",
      actorName: "Sneha Iyer",
      actorRole: "Student",
      action: "CONSENT_UPDATED",
      target: "APAAR Consent Sharing",
      details: "Student toggled sharing consent to OFF",
    },
    {
      id: "log-5",
      timestamp: "2026-12-12T11:10:00.000Z",
      actorName: "Dr. Rajeshwar Rao",
      actorRole: "Institute",
      action: "RECORD_ADDED",
      target: "Priya Nair (XXXX-XXXX-8901)",
      details: "Added Semester 2 academic record (SGPA 8.80)",
    },
  ],
  announcements: [
    {
      id: "ann-1",
      title: "Semester 4 APAAR Submission Deadline",
      category: "Submission Deadline",
      targetInstituteId: "all",
      targetLabel: "All Participating Institutions",
      message:
        "Participating colleges are requested to complete student APAAR format checks and semester marksheet uploads before December 28, 2026.",
      sentAt: "2026-12-12T10:00:00.000Z",
      sentBy: "Vikramaditya Sen",
      readCount: 4,
      totalRecipients: 5,
    },
    {
      id: "ann-2",
      title: "Pending Institutional Verification Action Required",
      category: "Pending Verification Reminder",
      targetInstituteId: "inst-3",
      targetLabel: "Deccan College of Computing & Design",
      message:
        "Please verify your nodal officer contact details and complete student batch onboarding.",
      sentAt: "2026-12-11T14:30:00.000Z",
      sentBy: "Vikramaditya Sen",
      readCount: 1,
      totalRecipients: 1,
    },
    {
      id: "ann-3",
      title: "Data Minimization & Consent First Guidelines",
      category: "Guideline",
      targetInstituteId: "all",
      targetLabel: "All Participating Institutions",
      message:
        "Always mask 12-digit APAAR IDs in student rosters and ensure explicit consent records before sharing credentials.",
      sentAt: "2026-12-08T09:15:00.000Z",
      sentBy: "Vikramaditya Sen",
      readCount: 5,
      totalRecipients: 5,
    },
  ],
  departments: [
    {
      id: "dept-1",
      instituteId: "inst-1",
      name: "Computer Science & Engineering",
      code: "CSE",
      hod: "Dr. Arvind Kulkarni",
      coordinatorEmail: "hod.cse@eduraksh.edu.in",
      facultyCount: 24,
      programs: ["B.Tech", "M.Tech"],
    },
    {
      id: "dept-2",
      instituteId: "inst-1",
      name: "Information Technology",
      code: "IT",
      hod: "Prof. Sunita Menon",
      coordinatorEmail: "hod.it@eduraksh.edu.in",
      facultyCount: 16,
      programs: ["B.Tech"],
    },
    {
      id: "dept-3",
      instituteId: "inst-1",
      name: "Electronics & Communication",
      code: "ECE",
      hod: "Dr. Vivek Vardhan",
      coordinatorEmail: "hod.ece@eduraksh.edu.in",
      facultyCount: 18,
      programs: ["B.Tech", "M.Tech"],
    },
    {
      id: "dept-4",
      instituteId: "inst-2",
      name: "Mechanical Engineering",
      code: "ME",
      hod: "Dr. Mahesh Deshpande",
      coordinatorEmail: "hod.me@eduraksh.edu.in",
      facultyCount: 19,
      programs: ["B.E."],
    },
    {
      id: "dept-5",
      instituteId: "inst-3",
      name: "Interaction Design & Computing",
      code: "IDC",
      hod: "Prof. Meenakshi Deshmukh",
      coordinatorEmail: "hod.idc@eduraksh.edu.in",
      facultyCount: 11,
      programs: ["B.Des"],
    },
  ],
});

const delay = (ms = 260) => new Promise((resolve) => setTimeout(resolve, ms));

const readStore = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = initialSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return initialSeedData();
  }
};

const writeStore = (data) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const stripPassword = ({ password: _password, ...rest }) => rest;

const buildSafeSessionUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  instituteId: user.instituteId || null,
  studentId: user.studentId || null,
});

const appendAuditLog = (store, { actorName, actorRole, action, target, details }) => {
  store.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    action,
    target,
    details,
  });
};

const ensureStudentModules = (student, institute) => {
  if (!student.gender) student.gender = "";
  if (!student.mobile) student.mobile = "";
  if (!student.email) {
    student.email = `${student.name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@eduraksh.edu.in`;
  }
  if (!student.university) student.university = institute?.university || "Affiliated University";
  if (!student.enrollmentNo) {
    student.enrollmentNo = `${institute?.code || "ER"}/${student.admissionYear || 2024}/${student.id.toUpperCase()}`;
  }
  if (student.photoUrl === undefined) student.photoUrl = "";
  if (!student.apaarVerification) {
    const derivedStatus =
      student.status === "Verified"
        ? "Verified"
        : student.status === "Consent Off"
          ? "Action Required"
          : student.apaarId
            ? "Pending"
            : "Not Submitted";
    student.apaarVerification = {
      status: derivedStatus,
      submittedAt: student.apaarId ? "2026-12-05T10:00:00.000Z" : null,
      reviewedAt: derivedStatus === "Verified" ? "2026-12-06T12:00:00.000Z" : null,
      correctionNote:
        derivedStatus === "Action Required"
          ? "Student consent paused or review action pending"
          : "",
      history: [],
    };
  }
  if (student.duplicateFlag === undefined) student.duplicateFlag = false;
  if (!student.recordStatus) student.recordStatus = "Active";
  if (!student.schooling) {
    student.schooling = {
      class10: { board: "CBSE", school: "Demo Senior Secondary School", year: 2021, score: "—", certificateNo: "DEMO-X" },
      class12: { board: "CBSE", school: "Demo Senior Secondary School", year: 2023, score: "—", certificateNo: "DEMO-XII" },
    };
  }
  if (!student.backlogs) student.backlogs = [];
  if (!student.certificates) student.certificates = [];
  if (!student.documents) student.documents = [];
  if (!student.verificationRequests) student.verificationRequests = [];
  if (!student.consentHistory) student.consentHistory = [];
  if (!student.notifications) student.notifications = [];
  if (!student.security) {
    student.security = { twoFactorEnabled: false, accessActivity: [] };
  }
  if (!student.recentActivity) student.recentActivity = [];
  return student;
};

const pushStudentActivity = (student, { title, detail, type = "profile" }) => {
  ensureStudentModules(student);
  student.recentActivity.unshift({
    id: `ra-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: new Date().toISOString(),
    title,
    detail,
    type,
  });
};

const findStudentOrThrow = (store, studentId) => {
  const student = store.students.find((s) => s.id === studentId);
  if (!student) {
    const err = new Error("Student not found");
    err.status = 404;
    throw err;
  }
  const institute = store.institutes.find((i) => i.id === student.instituteId);
  ensureStudentModules(student, institute);
  return { student, institute };
};

export { demoCredentialsList } from "../utils/demoCredentials";

export const mockService = {
  resetDemo() {
    const seed = initialSeedData();
    writeStore(seed);
    return seed;
  },

  async login(email, password) {
    await delay(350);
    const store = readStore();
    const normalized = String(email || "").trim().toLowerCase();
    const user = store.users.find(
      (u) => u.email.toLowerCase() === normalized && u.password === password
    );

    if (!user) {
      const error = new Error("Invalid email or password. Try one of the Demo credentials.");
      error.status = 401;
      throw error;
    }

    if (user.status === "Suspended") {
      const error = new Error("This account has been suspended by Platform Admin.");
      error.status = 403;
      throw error;
    }

    user.lastLogin = new Date().toISOString();
    appendAuditLog(store, {
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "USER_LOGIN",
      target: user.email,
      details: `Signed into ${user.role} workspace`,
    });
    writeStore(store);

    const safeUser = buildSafeSessionUser(user);
    const token = `mock-jwt-${user.role}-${Date.now()}`;
    return { token, user: safeUser };
  },

  async register({ name, email, password, role = "student" }) {
    await delay(350);
    const store = readStore();
    const normalized = String(email || "").trim().toLowerCase();

    if (!name || !normalized || !password || password.length < 4) {
      throw new Error("Please enter full name, valid email, and password (min 4 chars)");
    }

    if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error("An account with this email already exists");
    }

    const allowedRole = ["student", "institute"].includes(role) ? role : "student";
    const newUser = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      password,
      role: allowedRole,
      instituteId: allowedRole === "institute" ? "inst-1" : null,
      studentId: allowedRole === "student" ? "stu-1" : null,
      status: "Active",
      lastLogin: new Date().toISOString(),
    };

    store.users.unshift(newUser);
    appendAuditLog(store, {
      actorName: newUser.name,
      actorRole: allowedRole.toUpperCase(),
      action: "USER_REGISTERED",
      target: newUser.email,
      details: `Created new ${allowedRole} account via Login portal`,
    });
    writeStore(store);

    return {
      token: `mock-jwt-${allowedRole}-${Date.now()}`,
      user: buildSafeSessionUser(newUser),
    };
  },

  async getInstituteDashboardData(instituteId) {
    await delay(250);
    const store = readStore();
    const institute = store.institutes.find((i) => i.id === instituteId) || store.institutes[0];
    const students = store.students
      .filter((s) => s.instituteId === institute.id)
      .map((s) => {
        ensureStudentModules(s, institute);
        return {
          ...s,
          instituteName: institute.name,
        };
      });

    const recordsCount = students.reduce((acc, s) => acc + (s.records?.length || 0), 0);
    const studentIds = new Set(students.map((s) => s.id));
    const verificationsCount = store.verificationHistory.filter((v) =>
      studentIds.has(v.studentId)
    ).length;
    const verifiedStudents = students.filter(
      (s) => s.apaarVerification?.status === "Verified"
    ).length;
    const pendingVerifications = students.filter(
      (s) => s.apaarVerification?.status === "Pending"
    ).length;

    const documents = students.flatMap((s) =>
      (s.documents || []).map((doc) => ({
        ...doc,
        studentId: s.id,
        studentName: s.name,
        enrollmentNo: s.enrollmentNo,
        course: s.course,
        branch: s.branch,
      }))
    );
    const docsPending = documents.filter((d) =>
      ["Pending Review", "Correction Needed"].includes(d.status)
    ).length;

    const verificationItems = students.map((s) => ({
      id: `cav-${s.id}`,
      studentId: s.id,
      studentName: s.name,
      apaarId: s.apaarId,
      enrollmentNo: s.enrollmentNo,
      course: s.course,
      branch: s.branch,
      status: s.apaarVerification?.status || "Not Submitted",
      sourceType: isValidApaar(s.apaarId)
        ? s.apaarVerification?.status === "Verified"
          ? "Demo / Simulated"
          : "Format Validation"
        : "Format Validation",
      submittedAt: s.apaarVerification?.submittedAt || "2026-12-01T10:00:00.000Z",
      reviewedAt: s.apaarVerification?.reviewedAt || null,
      correctionNote: s.apaarVerification?.correctionNote || "",
    }));

    const verificationRequests = students.flatMap((s) =>
      (s.verificationRequests || []).map((vr) => ({
        ...vr,
        studentId: s.id,
        studentName: s.name,
        apaarId: s.apaarId,
        course: s.course,
      }))
    );

    const departments = (store.departments || []).filter(
      (d) => d.instituteId === institute.id
    );
    const announcements = (store.announcements || []).filter(
      (a) => a.targetInstituteId === "all" || a.targetInstituteId === institute.id
    );

    return {
      institute: {
        ...institute,
        nodalOfficer: institute.nodalOfficer || {
          name: "Campus Nodal Officer",
          designation: "Registrar / Dean",
          email: "nodal@eduraksh.edu.in",
          phone: "—",
        },
      },
      students,
      verificationItems,
      documents,
      departments,
      verificationRequests,
      announcements,
      auditLogs: store.auditLogs,
      stats: {
        totalStudents: students.length,
        verifiedStudents,
        pendingVerifications,
        recordsAdded: recordsCount,
        documentsTotal: documents.length,
        docsPending,
        verificationsDone: verificationsCount,
        departmentsCount: departments.length,
        pendingRequests: verificationRequests.filter((r) => r.status === "Pending").length,
      },
    };
  },

  async addStudent(payload, actor) {
    await delay(300);
    const store = readStore();
    const apaar = String(payload.apaarId || "").trim();

    if (!isValidApaar(apaar)) {
      const err = new Error("APAAR ID must be exactly 12 digits");
      err.status = 400;
      throw err;
    }

    const exists = store.students.some((s) => s.apaarId === apaar);
    if (exists) {
      const err = new Error("Ye APAAR ID pehle se registered hai");
      err.status = 409;
      throw err;
    }

    const targetInstituteId = payload.instituteId || actor?.instituteId || "inst-1";
    const institute = store.institutes.find((i) => i.id === targetInstituteId);
    if (institute && institute.status !== "approved") {
      const err = new Error(
        `Institute "${institute.name}" is ${institute.status}. Platform Admin approval is required before enrolling students.`
      );
      err.status = 403;
      throw err;
    }

    const newStudent = {
      id: `stu-${Date.now()}`,
      instituteId: targetInstituteId,
      name: payload.name.trim(),
      apaarId: apaar,
      dob: payload.dob,
      course: payload.course.trim(),
      branch: payload.branch.trim(),
      admissionYear: Number(payload.admissionYear),
      status: "Active",
      consentGiven: true,
      records: [],
    };

    store.students.unshift(newStudent);
    appendAuditLog(store, {
      actorName: actor?.name || "Institute Admin",
      actorRole: "Institute",
      action: "STUDENT_ADDED",
      target: `${newStudent.name} (XXXX-XXXX-${apaar.slice(-4)})`,
      details: `Enrolled in ${newStudent.course} - ${newStudent.branch}`,
    });
    writeStore(store);

    return {
      ...newStudent,
      instituteName: institute?.name || "Registered Institute",
    };
  },

  async bulkAddStudents(rows, actor) {
    await delay(400);
    const store = readStore();
    const targetInstituteId = actor?.instituteId || "inst-1";
    const institute = store.institutes.find((i) => i.id === targetInstituteId);

    if (institute && institute.status !== "approved") {
      const err = new Error(
        `Institute "${institute.name}" is ${institute.status}. Platform Admin approval is required for bulk upload.`
      );
      err.status = 403;
      throw err;
    }

    const added = [];
    const skipped = [];

    for (const row of rows) {
      const apaar = String(row.apaarId || "").trim();
      if (!row.name || !isValidApaar(apaar)) {
        skipped.push({ ...row, reason: "Invalid name or 12-digit APAAR ID" });
        continue;
      }
      if (store.students.some((s) => s.apaarId === apaar)) {
        skipped.push({ ...row, reason: "Ye APAAR ID pehle se registered hai" });
        continue;
      }
      const student = {
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        instituteId: targetInstituteId,
        name: row.name.trim(),
        apaarId: apaar,
        dob: row.dob || "2004-01-01",
        course: (row.course || "B.Tech").trim(),
        branch: (row.branch || "Computer Science").trim(),
        admissionYear: Number(row.admissionYear) || 2024,
        status: "Active",
        consentGiven: true,
        records: [],
      };
      store.students.unshift(student);
      added.push(student);
    }

    if (added.length > 0) {
      appendAuditLog(store, {
        actorName: actor?.name || "Institute Admin",
        actorRole: "Institute",
        action: "BULK_UPLOAD",
        target: `${added.length} students imported`,
        details: `CSV upload at ${institute?.code || targetInstituteId} (${skipped.length} skipped)`,
      });
      writeStore(store);
    }

    return { added, skipped };
  },

  async getStudentById(studentId) {
    await delay(220);
    const store = readStore();
    const { student, institute } = findStudentOrThrow(store, studentId);
    const activeToken = store.verificationTokens.find(
      (t) => t.studentId === student.id && !t.revoked && new Date(t.expiresAt) > new Date()
    );
    const history = store.verificationHistory.filter((v) => v.studentId === student.id);

    return {
      ...student,
      instituteName: institute?.name || "Unknown Institute",
      instituteStatus: institute?.status || "approved",
      activeToken: activeToken?.token || null,
      verificationHistory: history,
    };
  },

  async addRecord(studentId, recordPayload, actor) {
    await delay(280);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      const err = new Error("Student not found");
      err.status = 404;
      throw err;
    }

    const marksNum = Number(recordPayload.marks);
    const creditsNum = Number(recordPayload.credits);
    if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
      throw new Error("Marks must be between 0 and 100");
    }
    if (Number.isNaN(creditsNum) || creditsNum <= 0) {
      throw new Error("Credits must be a positive number");
    }

    const newRecord = {
      id: `rec-${Date.now()}`,
      semester: recordPayload.semester.trim(),
      marks: marksNum,
      sgpa: recordPayload.sgpa ? Number(recordPayload.sgpa).toFixed(2) : calculateSgpa(marksNum),
      credits: creditsNum,
      result: deriveResult(marksNum),
      addedAt: new Date().toISOString(),
    };

    student.records = [...(student.records || []), newRecord];
    appendAuditLog(store, {
      actorName: actor?.name || "Institute Admin",
      actorRole: actor?.role || "Institute",
      action: "RECORD_ADDED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Added ${newRecord.semester}: ${newRecord.marks}% (SGPA ${newRecord.sgpa}, ${newRecord.credits} credits)`,
    });
    writeStore(store);

    return newRecord;
  },

  async updateRecord(studentId, recordId, recordPayload, actor) {
    await delay(280);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student not found");
    const rec = (student.records || []).find((r) => r.id === recordId);
    if (!rec) throw new Error("Academic record not found");
    const reason = String(recordPayload.correctionReason || "").trim();
    if (reason.length < 5) throw new Error("Correction reason is required");

    const marksNum = Number(recordPayload.marks ?? rec.marks);
    const creditsNum = Number(recordPayload.credits ?? rec.credits);
    const prevSummary = `${rec.semester}: ${rec.marks}% (SGPA ${rec.sgpa})`;
    rec.semester = String(recordPayload.semester || rec.semester).trim();
    if (recordPayload.subjects !== undefined) rec.subjects = recordPayload.subjects;
    rec.marks = marksNum;
    rec.grade = recordPayload.grade || rec.grade;
    rec.sgpa = recordPayload.sgpa ? Number(recordPayload.sgpa).toFixed(2) : calculateSgpa(marksNum);
    rec.credits = creditsNum;
    rec.result = deriveResult(marksNum, rec.grade);
    rec.correctionReason = reason;
    rec.lastEditedAt = new Date().toISOString();
    rec.revisionCount = Number(rec.revisionCount || 0) + 1;

    appendAuditLog(store, {
      actorName: actor?.name || "Institute Admin",
      actorRole: actor?.role || "Institute",
      action: "RECORD_UPDATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Reason: ${reason} | ${prevSummary} -> ${rec.semester}: ${rec.marks}% (SGPA ${rec.sgpa})`,
    });
    writeStore(store);
    return rec;
  },

  async generateVerificationToken(studentId, actor) {
    await delay(300);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      throw new Error("Student not found");
    }

    const token = `er-${student.id.replace("stu-", "")}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    const tokenEntry = {
      token,
      studentId: student.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      revoked: false,
    };

    store.verificationTokens.unshift(tokenEntry);
    appendAuditLog(store, {
      actorName: actor?.name || "System",
      actorRole: actor?.role || "Institute",
      action: "QR_GENERATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Generated verification token ${token}`,
    });
    writeStore(store);

    return tokenEntry;
  },

  async verifyToken(token, { recordHistory = true } = {}) {
    await delay(450);
    const store = readStore();
    const tokenRecord = store.verificationTokens.find((t) => t.token === token);

    if (!tokenRecord) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 404;
      throw err;
    }

    if (tokenRecord.revoked || new Date(tokenRecord.expiresAt) < new Date()) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 410;
      throw err;
    }

    const student = store.students.find((s) => s.id === tokenRecord.studentId);
    if (!student) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 404;
      throw err;
    }

    const institute = store.institutes.find((i) => i.id === student.instituteId);
    if (institute && institute.status !== "approved") {
      const err = new Error("Verification Failed: Institute accreditation is not active");
      err.status = 403;
      throw err;
    }

    if (!student.consentGiven) {
      if (recordHistory) {
        store.verificationHistory.unshift({
          id: `vh-${Date.now()}`,
          studentId: student.id,
          token,
          verifiedAt: new Date().toISOString(),
          verifierLabel: "Public QR Verification",
          outcome: "Blocked (Consent Off)",
        });
        appendAuditLog(store, {
          actorName: "Public Verifier",
          actorRole: "Verifier",
          action: "VERIFY_BLOCKED",
          target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
          details: "Verification blocked because student consent is turned OFF",
        });
        writeStore(store);
      }
      const err = new Error("Verification Failed: Student consent has been withdrawn");
      err.status = 403;
      throw err;
    }

    const verifiedAt = new Date().toISOString();
    if (recordHistory) {
      store.verificationHistory.unshift({
        id: `vh-${Date.now()}`,
        studentId: student.id,
        token,
        verifiedAt,
        verifierLabel: "Public QR Verification",
        outcome: "Verified",
      });
      appendAuditLog(store, {
        actorName: "Public Verifier",
        actorRole: "Verifier",
        action: "VERIFY_SUCCESS",
        target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
        details: `Verified via token ${token}`,
      });
      writeStore(store);
    }

    const totalCredits = (student.records || []).reduce((acc, r) => acc + Number(r.credits || 0), 0);
    const avgSgpa =
      student.records?.length > 0
        ? (
            student.records.reduce((acc, r) => acc + Number(r.sgpa || 0), 0) /
            student.records.length
          ).toFixed(2)
        : "N/A";

    return {
      valid: true,
      verificationMode: "DEMO_SIMULATED",
      name: student.name,
      apaarId: student.apaarId,
      course: student.course,
      branch: student.branch,
      admissionYear: student.admissionYear,
      institute: institute?.name || "Demo Participating Institute",
      instituteCode: institute?.code || "DEMO-INST",
      verifiedAt,
      semestersCompleted: student.records?.length || 0,
      totalCredits,
      cgpa: avgSgpa,
      consentNote:
        "Data shared with student's consent · Demo / Simulated Verification",
    };
  },

  async toggleStudentConsent(studentId, consentGiven, actor) {
    await delay(250);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);

    student.consentGiven = Boolean(consentGiven);
    student.status = student.consentGiven ? "Verified" : "Consent Off";

    student.consentHistory.unshift({
      id: `ch-${Date.now()}`,
      timestamp: new Date().toISOString(),
      target: "Public QR Verification Pass",
      decision: student.consentGiven ? "Enabled" : "Revoked",
      fieldsShared: student.consentGiven
        ? "Name, Masked APAAR ID, Course, Institute, CGPA"
        : "None (Blocked)",
      note: `Student switched global QR sharing ${student.consentGiven ? "ON" : "OFF"}`,
    });
    pushStudentActivity(student, {
      title: `QR sharing consent ${student.consentGiven ? "enabled" : "revoked"}`,
      detail: "Updated data-sharing permission for public QR verification",
      type: "consent",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "CONSENT_UPDATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Student set verification sharing consent to ${student.consentGiven ? "ON" : "OFF"}`,
    });
    writeStore(store);
    return { consentGiven: student.consentGiven, status: student.status };
  },

  async updateStudentProfile(studentId, patch, actor) {
    await delay(280);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);

    const nextApaar = String(patch.apaarId ?? student.apaarId).trim();
    if (nextApaar && !isValidApaar(nextApaar)) {
      throw new Error("APAAR ID must be exactly 12 digits");
    }

    if (
      nextApaar &&
      store.students.some((s) => s.id !== student.id && s.apaarId === nextApaar)
    ) {
      throw new Error("Ye APAAR ID pehle se registered hai");
    }

    const allowedKeys = [
      "name",
      "dob",
      "gender",
      "mobile",
      "email",
      "university",
      "course",
      "branch",
      "enrollmentNo",
      "photoUrl",
    ];
    for (const key of allowedKeys) {
      if (patch[key] !== undefined) {
        student[key] = typeof patch[key] === "string" ? patch[key].trim() : patch[key];
      }
    }
    if (patch.apaarId !== undefined) {
      student.apaarId = nextApaar;
    }

    pushStudentActivity(student, {
      title: "Profile details updated",
      detail: `Updated contact & academic identity profile (${student.course})`,
      type: "profile",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "PROFILE_UPDATED",
      target: student.name,
      details: "Student updated profile information",
    });
    writeStore(store);
    return student;
  },

  async submitApaarVerification(studentId, apaarId, actor) {
    await delay(320);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const cleaned = String(apaarId || "").trim();

    if (!isValidApaar(cleaned)) {
      throw new Error("APAAR ID must be exactly 12 numeric digits");
    }

    student.apaarId = cleaned;
    const now = new Date().toISOString();
    student.apaarVerification = {
      status: "Pending",
      submittedAt: now,
      reviewedAt: null,
      correctionNote: "",
      history: [
        {
          id: `avh-${Date.now()}`,
          timestamp: now,
          status: "Pending",
          note: `Demo / Simulated verification request submitted for XXXX-XXXX-${cleaned.slice(-4)}`,
        },
        ...(student.apaarVerification?.history || []),
      ],
    };

    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "APAAR",
      title: "APAAR verification request submitted (Demo / Simulated)",
      message: `Your 12-digit APAAR ID XXXX-XXXX-${cleaned.slice(-4)} is queued for institute review.`,
      timestamp: now,
      read: false,
    });
    pushStudentActivity(student, {
      title: "Submitted APAAR verification request",
      detail: "Status: Pending (Demo / Simulated)",
      type: "apaar",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "APAAR_VERIFY_SUBMITTED",
      target: `${student.name} (XXXX-XXXX-${cleaned.slice(-4)})`,
      details: "Submitted simulated APAAR verification request",
    });
    writeStore(store);
    return student.apaarVerification;
  },

  async simulateApaarStatus(studentId, status, correctionNote = "", actor) {
    await delay(250);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const now = new Date().toISOString();

    student.apaarVerification = {
      ...student.apaarVerification,
      status,
      reviewedAt: now,
      correctionNote:
        status === "Action Required" || status === "Rejected"
          ? correctionNote || "Verify name spelling matches Class 12 certificate & re-submit."
          : "",
      history: [
        {
          id: `avh-${Date.now()}`,
          timestamp: now,
          status,
          note:
            correctionNote ||
            `Demo / Simulated review status updated to ${status}`,
        },
        ...(student.apaarVerification?.history || []),
      ],
    };

    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "APAAR",
      title: `APAAR status updated: ${status} (Demo)`,
      message:
        student.apaarVerification.correctionNote ||
        `Simulated verification status changed to ${status}.`,
      timestamp: now,
      read: false,
    });
    pushStudentActivity(student, {
      title: `APAAR verification marked ${status}`,
      detail: "Demo / Simulated status update",
      type: "apaar",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "APAAR_STATUS_SIMULATED",
      target: student.name,
      details: `Simulated APAAR status: ${status}`,
    });
    writeStore(store);
    return student.apaarVerification;
  },

  async uploadStudentDocument(studentId, docPayload, actor) {
    await delay(300);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const now = new Date().toISOString();

    const newDoc = {
      id: `doc-${Date.now()}`,
      title: docPayload.title.trim(),
      type: docPayload.type,
      fileName: docPayload.fileName,
      mimeType: docPayload.mimeType,
      sizeLabel: docPayload.sizeLabel,
      uploadedAt: now,
      status: "Pending Review",
      note: "Uploaded by student; awaiting college review",
      lockedByCollege: false,
      previewText:
        docPayload.previewText ||
        `${docPayload.type} — ${docPayload.fileName} (Fictional Demo Upload)`,
      dataUrl: docPayload.dataUrl || "",
    };

    student.documents.unshift(newDoc);
    pushStudentActivity(student, {
      title: `Uploaded ${newDoc.type}`,
      detail: `${newDoc.fileName} (${newDoc.sizeLabel})`,
      type: "document",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "DOCUMENT_UPLOADED",
      target: newDoc.title,
      details: `${newDoc.fileName} (${newDoc.mimeType})`,
    });
    writeStore(store);
    return newDoc;
  },

  async replaceStudentDocument(studentId, docId, docPayload, actor) {
    await delay(280);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const existing = student.documents.find((d) => d.id === docId);
    if (!existing) throw new Error("Document not found");
    if (existing.lockedByCollege) {
      throw new Error("Verified college-locked records cannot be replaced directly.");
    }

    existing.fileName = docPayload.fileName;
    existing.mimeType = docPayload.mimeType;
    existing.sizeLabel = docPayload.sizeLabel;
    existing.dataUrl = docPayload.dataUrl || "";
    existing.uploadedAt = new Date().toISOString();
    existing.status = "Pending Review";
    existing.note = "Replacement uploaded; awaiting review";

    pushStudentActivity(student, {
      title: `Replaced ${existing.title}`,
      detail: `New file: ${existing.fileName}`,
      type: "document",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "DOCUMENT_REPLACED",
      target: existing.title,
      details: `Replaced with ${existing.fileName}`,
    });
    writeStore(store);
    return existing;
  },

  async deleteStudentDocument(studentId, docId, actor) {
    await delay(220);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const existing = student.documents.find((d) => d.id === docId);
    if (!existing) throw new Error("Document not found");
    if (existing.lockedByCollege || existing.status === "Verified") {
      throw new Error("College rule: Verified documents cannot be deleted.");
    }

    student.documents = student.documents.filter((d) => d.id !== docId);
    pushStudentActivity(student, {
      title: `Deleted ${existing.title}`,
      detail: existing.fileName,
      type: "document",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "DOCUMENT_DELETED",
      target: existing.title,
      details: `Deleted ${existing.fileName}`,
    });
    writeStore(store);
    return { deletedId: docId };
  },

  async respondVerificationRequest(studentId, requestId, decision, actor) {
    await delay(260);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const req = student.verificationRequests.find((r) => r.id === requestId);
    if (!req) throw new Error("Verification request not found");

    const now = new Date().toISOString();
    req.status = decision; // "Approved" | "Rejected"
    req.decidedAt = now;

    student.consentHistory.unshift({
      id: `ch-${Date.now()}`,
      timestamp: now,
      target: req.requesterName,
      decision,
      fieldsShared:
        decision === "Approved" ? req.requestedFields.join(", ") : "None (Denied)",
      note: req.purpose,
    });
    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "APAAR",
      title: `Consent request ${decision.toLowerCase()}`,
      message: `${req.requesterName} request was ${decision.toLowerCase()} by you.`,
      timestamp: now,
      read: false,
    });
    pushStudentActivity(student, {
      title: `${decision} request from ${req.requesterName}`,
      detail: req.purpose,
      type: "consent",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: `REQUEST_${decision.toUpperCase()}`,
      target: req.requesterName,
      details: `Consent ${decision} for fields: ${req.requestedFields.join(", ")}`,
    });
    writeStore(store);
    return req;
  },

  async markNotificationRead(studentId, notificationId) {
    await delay(140);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const item = student.notifications.find((n) => n.id === notificationId);
    if (item) item.read = true;
    writeStore(store);
    return student.notifications;
  },

  async markAllNotificationsRead(studentId) {
    await delay(140);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    student.notifications.forEach((n) => {
      n.read = true;
    });
    writeStore(store);
    return student.notifications;
  },

  async changePassword(userId, currentPassword, newPassword, actor) {
    await delay(280);
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("Account not found");
    if (user.password !== currentPassword) {
      throw new Error("Current password is incorrect");
    }
    if (!newPassword || newPassword.length < 4) {
      throw new Error("New password must be at least 4 characters");
    }

    user.password = newPassword;
    if (user.studentId) {
      const student = store.students.find((s) => s.id === user.studentId);
      if (student) {
        ensureStudentModules(student);
        student.security.accessActivity.unshift({
          id: `act-${Date.now()}`,
          device: "Account Settings",
          location: "Password Updated",
          timestamp: new Date().toISOString(),
          status: "Success",
        });
        pushStudentActivity(student, {
          title: "Account password updated",
          detail: "Security credentials rotated via Student Settings",
          type: "security",
        });
      }
    }
    appendAuditLog(store, {
      actorName: actor?.name || user.name,
      actorRole: user.role.toUpperCase(),
      action: "PASSWORD_CHANGED",
      target: user.email,
      details: "User updated account password",
    });
    writeStore(store);
    return { updated: true };
  },

  async toggleTwoFactor(studentId, enabled, actor) {
    await delay(200);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    student.security.twoFactorEnabled = Boolean(enabled);
    student.security.accessActivity.unshift({
      id: `act-${Date.now()}`,
      device: "Security Settings",
      location: `2FA ${student.security.twoFactorEnabled ? "Enabled" : "Disabled"}`,
      timestamp: new Date().toISOString(),
      status: "Updated",
    });
    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "TWO_FACTOR_UPDATED",
      target: student.name,
      details: `Optional 2FA set to ${student.security.twoFactorEnabled ? "ON" : "OFF"}`,
    });
    writeStore(store);
    return student.security;
  },

  async addCollegeDepartment(instituteId, payload, actor) {
    await delay(220);
    const store = readStore();
    if (!store.departments) store.departments = [];
    const name = String(payload.name || "").trim();
    const code = String(payload.code || "").trim().toUpperCase();
    if (!name || !code) {
      throw new Error("Department name and code are required");
    }
    const item = {
      id: `dept-${Date.now()}`,
      instituteId,
      name,
      code,
      hod: (payload.hod || "Assigned Faculty HOD").trim(),
      coordinatorEmail: (payload.coordinatorEmail || "").trim(),
      facultyCount: Math.max(1, Number(payload.facultyCount || 8)),
      programs: String(payload.programs || "B.Tech")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean),
    };
    store.departments.unshift(item);
    appendAuditLog(store, {
      actorName: actor?.name || "College Admin",
      actorRole: "Institute",
      action: "DEPARTMENT_ADDED",
      target: `${item.name} (${item.code})`,
      details: `Added department with HOD ${item.hod}`,
    });
    writeStore(store);
    return item;
  },

  async updateCollegeProfile(instituteId, payload, actor) {
    await delay(240);
    const store = readStore();
    const inst = store.institutes.find((i) => i.id === instituteId);
    if (!inst) throw new Error("College profile not found");

    inst.name = (payload.name || inst.name).trim();
    inst.address = (payload.address ?? inst.address ?? "").trim();
    inst.city = (payload.city || inst.city).trim();
    inst.state = (payload.state || inst.state).trim();
    inst.university = (payload.university || inst.university).trim();
    inst.nodalOfficer = {
      name: (payload.nodalName || inst.nodalOfficer?.name || "").trim(),
      designation: (payload.nodalDesignation || inst.nodalOfficer?.designation || "Nodal Officer").trim(),
      email: (payload.nodalEmail || inst.nodalOfficer?.email || "").trim(),
      phone: (payload.nodalPhone || inst.nodalOfficer?.phone || "").trim(),
    };

    appendAuditLog(store, {
      actorName: actor?.name || "College Admin",
      actorRole: "Institute",
      action: "COLLEGE_PROFILE_UPDATED",
      target: `${inst.name} (${inst.code})`,
      details: "Updated campus and nodal officer details",
    });
    writeStore(store);
    return inst;
  },

  async sendCollegeNotice(instituteId, payload, actor) {
    await delay(240);
    const store = readStore();
    const inst = store.institutes.find((i) => i.id === instituteId);
    if (!payload.title?.trim() || !payload.message?.trim()) {
      throw new Error("Notice title and message are required");
    }

    const campusStudents = store.students.filter((s) => s.instituteId === instituteId);
    const now = new Date().toISOString();
    for (const s of campusStudents) {
      ensureStudentModules(s, inst);
      s.notifications.unshift({
        id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category: "College",
        title: payload.title.trim(),
        message: payload.message.trim(),
        timestamp: now,
        read: false,
      });
    }

    if (!store.announcements) store.announcements = [];
    const circular = {
      id: `ann-col-${Date.now()}`,
      title: payload.title.trim(),
      category: "College Circular",
      targetInstituteId: instituteId,
      targetLabel: `${inst?.name || "Campus"} Students (${campusStudents.length})`,
      message: payload.message.trim(),
      sentAt: now,
      sentBy: actor?.name || "College Admin",
      readCount: 0,
      totalRecipients: campusStudents.length,
    };
    store.announcements.unshift(circular);

    appendAuditLog(store, {
      actorName: actor?.name || "College Admin",
      actorRole: "Institute",
      action: "CAMPUS_NOTICE_SENT",
      target: circular.targetLabel,
      details: circular.title,
    });
    writeStore(store);
    return circular;
  },

  async createCollegeVerificationRequest(instituteId, payload, actor) {
    await delay(220);
    const store = readStore();
    const { student, institute } = findStudentOrThrow(store, payload.studentId);
    if (student.instituteId !== instituteId) {
      throw new Error("Student does not belong to this institution");
    }
    const reqItem = {
      id: `vr-${Date.now()}`,
      requesterName: payload.requesterName?.trim() || `${institute?.name || "College"} Placement Cell`,
      organizationType: payload.organizationType || "Campus Placement / Academic Review",
      purpose: payload.purpose?.trim() || "Semester academic credential & APAAR identity confirmation",
      requestedFields: ["Student Name", "Masked APAAR ID", "Average SGPA", "Earned Credits"],
      requestedAt: new Date().toISOString(),
      status: "Pending",
      decidedAt: null,
    };
    student.verificationRequests.unshift(reqItem);
    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "APAAR",
      title: "New verification consent request",
      message: `${reqItem.requesterName} requested verified academic access.`,
      timestamp: reqItem.requestedAt,
      read: false,
    });
    appendAuditLog(store, {
      actorName: actor?.name || "College Admin",
      actorRole: "Institute",
      action: "VERIFICATION_REQUEST_CREATED",
      target: `${student.name} -> ${reqItem.requesterName}`,
      details: reqItem.purpose,
    });
    writeStore(store);
    return reqItem;
  },

  async getAdminDashboardData() {
    await delay(250);
    const store = readStore();

    const institutes = store.institutes.map((inst) => {
      const instStudents = store.students.filter((s) => s.instituteId === inst.id);
      const studentIds = new Set(instStudents.map((s) => s.id));
      const verificationsCount = store.verificationHistory.filter((v) =>
        studentIds.has(v.studentId)
      ).length;
      const docsCount = instStudents.reduce(
        (sum, s) => sum + (s.documents?.length || 0),
        0
      );
      const verifiedStudentsCount = instStudents.filter((s) => {
        ensureStudentModules(s, inst);
        return s.apaarVerification?.status === "Verified";
      }).length;
      return {
        ...inst,
        studentsCount: instStudents.length,
        verifiedStudentsCount,
        verificationsCount,
        docsCount,
        nodalOfficer: inst.nodalOfficer || {
          name: "Assigned Nodal Officer",
          designation: "Coordinator",
          email: "nodal@eduraksh.edu.in",
          phone: "—",
        },
      };
    });

    const apaarCounts = new Map();
    for (const s of store.students) {
      apaarCounts.set(s.apaarId, (apaarCounts.get(s.apaarId) || 0) + 1);
    }

    const students = store.students.map((s) => {
      const inst = store.institutes.find((i) => i.id === s.instituteId);
      ensureStudentModules(s, inst);
      return {
        ...s,
        instituteName: inst?.name || "Unknown Institute",
        instituteCode: inst?.code || "—",
        potentialDuplicate: Boolean(s.duplicateFlag) || (apaarCounts.get(s.apaarId) || 0) > 1,
      };
    });

    const allDocuments = [];
    for (const s of students) {
      for (const doc of s.documents || []) {
        allDocuments.push({
          ...doc,
          studentId: s.id,
          studentName: s.name,
          enrollmentNo: s.enrollmentNo,
          course: s.course,
          branch: s.branch,
          instituteId: s.instituteId,
          instituteName: s.instituteName,
        });
      }
    }

    const verificationItems = students.map((s) => ({
      id: `av-${s.id}`,
      studentId: s.id,
      studentName: s.name,
      apaarId: s.apaarId,
      enrollmentNo: s.enrollmentNo,
      course: s.course,
      branch: s.branch,
      instituteId: s.instituteId,
      instituteName: s.instituteName,
      status: s.apaarVerification?.status || "Not Submitted",
      sourceType: isValidApaar(s.apaarId)
        ? s.apaarVerification?.status === "Verified"
          ? "Demo / Simulated"
          : "Format Validation"
        : "Format Validation",
      submittedAt: s.apaarVerification?.submittedAt || "2026-12-01T10:00:00.000Z",
      reviewedAt: s.apaarVerification?.reviewedAt || null,
      correctionNote: s.apaarVerification?.correctionNote || "",
      potentialDuplicate: s.potentialDuplicate,
      history: s.apaarVerification?.history || [],
    }));

    const verifiedStudents = students.filter(
      (s) => s.apaarVerification?.status === "Verified"
    ).length;
    const pendingStudentRequests = students.filter(
      (s) => s.apaarVerification?.status === "Pending"
    ).length;
    const pendingConsentReqs = students.reduce(
      (sum, s) =>
        sum +
        (s.verificationRequests || []).filter((r) => r.status === "Pending").length,
      0
    );
    const rejectedOrAction = students.filter((s) =>
      ["Rejected", "Action Required"].includes(s.apaarVerification?.status)
    ).length;
    const activeInstitutions = institutes.filter((i) => i.status === "approved").length;

    const docsVerified = allDocuments.filter((d) => d.status === "Verified").length;
    const docsPending = allDocuments.filter((d) => d.status === "Pending Review").length;
    const docsCorrection = allDocuments.filter(
      (d) => d.status === "Correction Needed"
    ).length;

    const consentEvents = students.flatMap((s) =>
      (s.consentHistory || []).map((c) => ({
        ...c,
        studentName: s.name,
        instituteName: s.instituteName,
      }))
    );

    return {
      users: store.users.map(stripPassword),
      institutes,
      students,
      documents: allDocuments,
      verificationItems,
      announcements: store.announcements || [],
      auditLogs: store.auditLogs,
      consentEvents,
      stats: {
        totalInstitutions: institutes.length,
        activeInstitutions,
        totalStudents: students.length,
        verifiedStudents,
        pendingRequests: pendingStudentRequests + pendingConsentReqs,
        rejectedOrActionRequired: rejectedOrAction,
        academicDocuments: allDocuments.length,
        docsVerified,
        docsPending,
        docsCorrection,
        totalUsers: store.users.length,
        totalInstitutes: institutes.length,
        totalVerifications: store.verificationHistory.length,
      },
    };
  },

  async registerInstitution(payload, actor) {
    await delay(300);
    const store = readStore();
    const code = String(payload.code || "").trim().toUpperCase();
    if (!payload.name || !code) {
      throw new Error("Institution name and code are required");
    }
    if (store.institutes.some((i) => i.code.toUpperCase() === code)) {
      throw new Error(`Institution code ${code} already exists`);
    }

    const newInst = {
      id: `inst-${Date.now()}`,
      name: payload.name.trim(),
      code,
      aisheCode: (payload.aisheCode || `C-${Math.floor(91000 + Math.random() * 8000)}`).trim(),
      address: (payload.address || "").trim(),
      city: (payload.city || "").trim(),
      state: (payload.state || "").trim(),
      university: (payload.university || "").trim(),
      affiliation: (payload.affiliation || "AICTE Demo Onboarding").trim(),
      nodalOfficer: {
        name: (payload.nodalName || "").trim(),
        designation: (payload.nodalDesignation || "Nodal Officer").trim(),
        email: (payload.nodalEmail || "").trim(),
        phone: (payload.nodalPhone || "").trim(),
      },
      status: payload.status || "pending",
      submittedAt: new Date().toISOString().slice(0, 10),
      approvedAt: payload.status === "approved" ? new Date().toISOString().slice(0, 10) : null,
    };

    store.institutes.unshift(newInst);
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "INSTITUTION_ONBOARDED",
      target: `${newInst.name} (${newInst.code})`,
      details: `Registered institution in ${newInst.city}, ${newInst.state} (${newInst.status})`,
    });
    writeStore(store);
    return newInst;
  },

  async updateAdminInstitutionStatus(instituteId, status, note, actor) {
    await delay(250);
    const store = readStore();
    const inst = store.institutes.find((i) => i.id === instituteId);
    if (!inst) throw new Error("Institution not found");

    inst.status = status; // "approved" | "pending" | "rejected" | "inactive"
    inst.approvedAt = status === "approved" ? new Date().toISOString().slice(0, 10) : null;
    if (note) inst.rejectionReason = note;
    else if (status === "approved") delete inst.rejectionReason;

    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "INSTITUTION_STATUS_UPDATED",
      target: `${inst.name} (${inst.code})`,
      details: `Updated institution status to ${status}${note ? ` — ${note}` : ""}`,
    });
    writeStore(store);
    return inst;
  },

  async logAdminStudentAccess(studentId, actor) {
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "STUDENT_RECORD_ACCESSED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: "Admin viewed permitted academic profile details",
    });
    writeStore(store);
  },

  async flagStudentDuplicate(studentId, flagged, actor) {
    await delay(200);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    student.duplicateFlag = Boolean(flagged);

    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: flagged ? "DUPLICATE_FLAGGED" : "DUPLICATE_CLEARED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: flagged
        ? "Flagged potential duplicate identifier for authorized review"
        : "Cleared duplicate flag after review",
    });
    writeStore(store);
    return student;
  },

  async updateStudentRecordStatus(studentId, nextStatus, note, actor) {
    await delay(240);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    student.recordStatus = nextStatus; // "Active" | "Restricted" | "Inactive"

    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "STUDENT_STATUS_UPDATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Record status set to ${nextStatus}${note ? `: ${note}` : ""}`,
    });
    writeStore(store);
    return student;
  },

  async adminUpdateVerificationStatus(studentId, status, note, actor) {
    await delay(250);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const now = new Date().toISOString();

    student.apaarVerification = {
      ...student.apaarVerification,
      status,
      reviewedAt: now,
      correctionNote:
        status === "Action Required" || status === "Rejected"
          ? note || "Please verify submitted documents and APAAR details."
          : "",
      history: [
        {
          id: `avh-${Date.now()}`,
          timestamp: now,
          status,
          note:
            note ||
            `Demo / Simulated review completed by ${actor?.name || "Authorized Reviewer"}`,
        },
        ...(student.apaarVerification?.history || []),
      ],
    };
    if (status === "Verified") {
      student.status = student.consentGiven ? "Verified" : "Consent Off";
    }

    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "APAAR",
      title: `APAAR Verification: ${status} (Demo / Simulated)`,
      message:
        student.apaarVerification.correctionNote ||
        `Your verification status was updated to ${status} by an authorized reviewer.`,
      timestamp: now,
      read: false,
    });
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "VERIFICATION_REVIEWED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Marked Demo / Simulated APAAR status as ${status}`,
    });
    writeStore(store);
    return student.apaarVerification;
  },

  async adminReviewDocument(studentId, docId, status, note, actor) {
    await delay(240);
    const store = readStore();
    const { student } = findStudentOrThrow(store, studentId);
    const doc = (student.documents || []).find((d) => d.id === docId);
    if (!doc) throw new Error("Document not found");

    doc.status = status; // "Verified" | "Correction Needed"
    doc.note = note || (status === "Verified" ? "Verified by authorized reviewer" : "Document unreadable or incomplete; please re-upload.");
    doc.lockedByCollege = status === "Verified";

    student.notifications.unshift({
      id: `not-${Date.now()}`,
      category: "Document",
      title: `Document ${status}: ${doc.title}`,
      message: doc.note,
      timestamp: new Date().toISOString(),
      read: false,
    });
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "DOCUMENT_REVIEWED",
      target: `${student.name} — ${doc.title}`,
      details: `Document status set to ${status}`,
    });
    writeStore(store);
    return doc;
  },

  async sendAdminAnnouncement(payload, actor) {
    await delay(260);
    const store = readStore();
    if (!store.announcements) store.announcements = [];

    const targetInst =
      payload.targetInstituteId && payload.targetInstituteId !== "all"
        ? store.institutes.find((i) => i.id === payload.targetInstituteId)
        : null;

    const totalRecipients = targetInst ? 1 : store.institutes.length;
    const item = {
      id: `ann-${Date.now()}`,
      title: payload.title.trim(),
      category: payload.category || "Guideline",
      targetInstituteId: targetInst ? targetInst.id : "all",
      targetLabel: targetInst ? targetInst.name : "All Participating Institutions",
      message: payload.message.trim(),
      sentAt: new Date().toISOString(),
      sentBy: actor?.name || "Platform Admin",
      readCount: 0,
      totalRecipients,
    };

    store.announcements.unshift(item);
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "ANNOUNCEMENT_SENT",
      target: item.targetLabel,
      details: `[${item.category}] ${item.title}`,
    });
    writeStore(store);
    return item;
  },

  async assignAdminRoleUser(payload, actor) {
    await delay(260);
    const store = readStore();
    const email = String(payload.email || "").trim().toLowerCase();
    if (!payload.name || !email) {
      throw new Error("Administrator name and email are required");
    }
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error("A user account with this email already exists");
    }

    const newUser = {
      id: `usr-${Date.now()}`,
      name: payload.name.trim(),
      email,
      password: payload.password || "demo123",
      role: payload.role || "institute",
      instituteId: payload.role === "institute" ? payload.instituteId || "inst-1" : null,
      status: "Active",
      lastLogin: null,
    };
    store.users.unshift(newUser);
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "ROLE_USER_ASSIGNED",
      target: `${newUser.name} (${newUser.role})`,
      details: `Assigned ${newUser.role} account ${newUser.email}`,
    });
    writeStore(store);
    return stripPassword(newUser);
  },

  async logAdminExport(format, reportTitle, actor) {
    const store = readStore();
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "REPORT_EXPORTED",
      target: reportTitle,
      details: `Exported permitted summary report (${format})`,
    });
    writeStore(store);
  },

  async toggleUserStatus(userId, actor) {
    await delay(220);
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    if (user.id === actor?.id) {
      throw new Error("You cannot suspend your own active admin account");
    }

    user.status = user.status === "Active" ? "Suspended" : "Active";
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "USER_STATUS_CHANGED",
      target: user.email,
      details: `Set account status to ${user.status}`,
    });
    writeStore(store);
    return stripPassword(user);
  },
};
