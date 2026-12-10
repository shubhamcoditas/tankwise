import { Navigate, Outlet, useLocation } from "react-router";
import { PageState } from "@coditas-ai/sunset-ui";
import { useAuth } from "./AuthProvider";
import type { Role } from "@/api/types";

/** Sends signed-out users to /login, and remembers where they were going. */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageState state="loading" title="Signing you in" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Shows a page only to the given roles (admins always pass). */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { can } = useAuth();
  if (!can(...roles)) return <PageState state="error" title="You don't have access to this page" description="Ask an administrator if you need it." />;
  return <Outlet />;
}
