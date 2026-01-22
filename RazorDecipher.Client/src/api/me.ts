import { apiGet } from "./http";

export type MeResponse = {
  userId: string | null;
  email: string | null;
};

export function getMe() {
  return apiGet<MeResponse>("/api/me");
}
