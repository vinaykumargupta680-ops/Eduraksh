import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/useAuth";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import CompleteRegistration from "./pages/CompleteRegistration";
import VerifyEmail from "./pages/VerifyEmail";
import Verify from "./pages/Verify";
import StudentDetail from "./pages/StudentDetail";
import StudentDashboard from "./pages/student/StudentDashboard";
import InstituteDashboard from "./pages/institute/InstituteDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import { homeByRole } from "./utils/apaar";

function RoleHomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.emailVerificationRequired) {
    return <Navigate to="/verify-email" replace />;
  }
  if (user.onboardingRequired) {
    return <Navigate to="/complete-registration" replace />;
  }
  return <Navigate to={homeByRole[user.role] || "/institute/dashboard"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3200,
            style: {
              fontSize: "13px",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            },
          }}
        />
        <Routes>
          {/* Direct Login entry on website root (/), plus /login and public QR Verify */}
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/complete-registration" element={<CompleteRegistration />} />
          <Route path="/verify/:token" element={<Verify />} />

          {/* Smart /dashboard redirect by authenticated role */}
          <Route path="/dashboard" element={<RoleHomeRedirect />} />

          {/* Student Dashboard */}
          <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
            <Route path="/student/dashboard" element={<StudentDashboard />} />
          </Route>

          {/* College / Institute Dashboard */}
          <Route element={<ProtectedRoute allowedRoles={["institute"]} />}>
            <Route path="/institute/dashboard" element={<InstituteDashboard />} />
          </Route>

          {/* Shared Student Detail Route (College & Admin) */}
          <Route element={<ProtectedRoute allowedRoles={["institute", "admin"]} />}>
            <Route path="/students/:id" element={<StudentDetail />} />
          </Route>

          {/* Admin Dashboard */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
          </Route>

          {/* Catch-all fallback to Login */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
