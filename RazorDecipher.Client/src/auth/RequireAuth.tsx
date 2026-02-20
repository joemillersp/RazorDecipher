import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { ReactNode } from "react";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { auth } = useAuth();
  if (auth.status === "loading") return <div className="p-6 text-sm text-slate-600">Loading…</div>;
  if (auth.status === "anon") return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function RequireAnon({ children }: { children: ReactNode }) {
  const { auth } = useAuth();
  if (auth.status === "loading") return <div className="p-6 text-sm text-slate-600">Loading…</div>;
  if (auth.status === "authed") return <Navigate to="/" replace />;
  return <>{children}</>;
}
