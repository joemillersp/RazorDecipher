import { useEffect, useState } from "react";
import { me, logout as apiLogout } from "../api/account";
import { AuthContext, type AuthState } from "./useAuth";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  async function refresh() {
    try {
      const r = await me();
      setAuth(r.isAuthenticated ? { status: "authed", me: r } : { status: "anon" });
    } catch {
      setAuth({ status: "anon" });
    }
  }

  async function logout() {
    await apiLogout();
    setAuth({ status: "anon" });
    window.location.href = "/login";
  }

  useEffect(() => {
    let active = true;
    me()
      .then((r) => {
        if (active) setAuth(r.isAuthenticated ? { status: "authed", me: r } : { status: "anon" });
      })
      .catch(() => {
        if (active) setAuth({ status: "anon" });
      });
    return () => { active = false; };
  }, []);

  return <AuthContext.Provider value={{ auth, refresh, logout }}>{children}</AuthContext.Provider>;
}
