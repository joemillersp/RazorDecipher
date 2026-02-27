import { createContext, useContext } from "react";
import type { MeResponse } from "../api/account";

export type AuthState =
  | { status: "loading" }
  | { status: "anon" }
  | { status: "authed"; me: MeResponse };

type AuthCtx = {
  auth: AuthState;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthCtx | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
