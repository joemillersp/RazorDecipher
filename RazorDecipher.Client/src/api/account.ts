import { apiGet, apiPost } from "./http";

export type LoginRequest = {
  email: string;
  password: string;
  rememberMe: boolean;
};

export type LoginResponse = {
  status: "ok" | "requires2fa" | "lockedout" | "invalid";
  message?: string | null;
};

export function login(req: LoginRequest) {
  return apiPost<LoginResponse>("/api/account/login", req);
}

export function logout() {
  return apiPost<void>("/api/account/logout", {});
}

export type MeResponse = {
  isAuthenticated: boolean;
  email: string | null;
  userId: string | null;
};

export function me() {
  return apiGet<MeResponse>("/api/account/me");
}
