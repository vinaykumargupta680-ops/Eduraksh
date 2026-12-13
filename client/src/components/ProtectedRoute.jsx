import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

/**
 * Protects private routes by verifying auth token presence and user role.
 * Redirects unauthorized roles back to their own role dashboard.
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const target = homeByRole[user.role] || "/login";
    return <Navigate to={target} replace />;
  }

  return children ? children : <Outlet />;
}
