import { apiGet } from "./http";

export type UnitDto = {
  code: string;
  name: string;
  abbreviation: string;
  kind: string; // "mass" | "volume" | ...
};

export function getUnits() {
  return apiGet<UnitDto[]>("/api/units");
}
