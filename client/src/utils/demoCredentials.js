/**
 * Fictional prototype credentials for 1-click Demo walkthrough sign-in on Login.jsx.
 * Separated from mockData.js so live API mode never loads mock persistence.
 */
export const demoCredentialsList = [
  {
    role: "institute",
    label: "College Dashboard",
    email: "institute@eduraksh.edu.in",
    password: "demo123",
    description:
      "Manage campus students, APAAR verification, records, docs & faculty",
  },
  {
    role: "student",
    label: "Student Dashboard",
    email: "aarav.sharma@eduraksh.edu.in",
    password: "demo123",
    description: "View APAAR profile, marksheets, consent toggle & QR",
  },
  {
    role: "admin",
    label: "Admin Dashboard",
    email: "admin@eduraksh.edu.in",
    password: "demo123",
    description:
      "Manage institutions, students, verification monitoring, audit & roles",
  },
];
