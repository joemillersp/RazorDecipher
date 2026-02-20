import { createContext, useContext, useEffect, useState } from "react";
import { me, logout as apiLogout, type MeResponse } from "../api/account";

type AuthState =
  | { status: "loading" }
  | { status: "anon" }
  | { status: "authed"; me: MeResponse };

type AuthCtx = {
  auth: AuthState;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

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
    refresh();
  }, []);

  return <Ctx.Provider value={{ auth, refresh, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
