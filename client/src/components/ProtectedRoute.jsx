import { Navigate, Outlet, useLocation } from "react-router-dom";
import V22LoadingScreen from "./common/V22LoadingScreen";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

/**
 * Protects private routes by verifying server HTTP-only session cookie & user role.
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, initializing, isAuthenticated } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <V22LoadingScreen label="Verifying Secure Session" />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.emailVerificationRequired) {
    return <Navigate to="/verify-email" replace />;
  }

  if (user.onboardingRequired) {
    return <Navigate to="/complete-registration" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const target = homeByRole[user.role] || "/login";
    return <Navigate to={target} replace />;
  }

  return children ? children : <Outlet />;
}
