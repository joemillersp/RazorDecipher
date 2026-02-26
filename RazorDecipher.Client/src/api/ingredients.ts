import { apiGet, apiPost, apiPut, apiDelete } from "./http";

export type IngredientListItem = {
  id: string;
  name: string;
  defaultUnit: string;
  updatedUtc: string;

  isGeneral: boolean;
  brand: string | null;

  densityMassValue: number | null;
  densityMassUnit: string | null;
  densityVolumeValue: number | null;
  densityVolumeUnit: string | null;

  recipesCount: number; // NEW
};

export type UpsertIngredientRequest = {
  name: string;
  defaultUnit: string;

  isGeneral: boolean;
  brand: string | null;

  densityMassValue: number | null;
  densityMassUnit: string | null;
  densityVolumeValue: number | null;
  densityVolumeUnit: string | null;
};

export function getIngredients() {
  return apiGet<IngredientListItem[]>("/api/ingredients");
}

export function createIngredient(req: UpsertIngredientRequest) {
  return apiPost<void>("/api/ingredients", req);
}

export function updateIngredient(id: string, req: UpsertIngredientRequest) {
  return apiPut(`/api/ingredients/${id}`, req);
}

export function deleteIngredient(id: string) {
  return apiDelete(`/api/ingredients/${id}`);
}

// ---- Density Suggest ----

export type DensitySuggestRequest = {
  ingredientName: string;
  brand?: string | null;
  notes?: string | null;
  locale?: string;
  defaultUnitAbbreviation?: string | null; // NEW
};

export type DensitySuggestion = {
  massValue: number;
  massUnit: string;
  volumeValue: number;
  volumeUnit: string;
  confidence: "high" | "medium" | "low";
  note?: string | null;
};

export type DensitySuggestResponse = {
  suggestions: DensitySuggestion[];
};

export function suggestDensity(req: DensitySuggestRequest) {
  return apiPost<DensitySuggestResponse>("/api/density/suggest", {
    ...req,
    locale: req.locale ?? "US",
    defaultUnitAbbreviation: req.defaultUnitAbbreviation ?? null,
  });
}

export type QuickCreateIngredientRequest = {
  name: string;
  defaultUnit: string;
  isGeneral: boolean;
  brand: string | null;
};

export type QuickCreateIngredientResponse = {
  id: string;
  name: string;
  defaultUnit: string;
  isGeneral: boolean;
  brand: string | null;
};

export function quickCreateIngredient(req: QuickCreateIngredientRequest) {
  // Intentionally calling an endpoint that doesn't exist yet (UI-first).
  return apiPost<QuickCreateIngredientResponse>("/api/ingredients/quick", req);
}

export type PagedResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type IngredientQueryParams = {
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: string; // "name" | "defaultUnit" | "updatedUtc" | "recipesCount" | "brand"
  dir?: "asc" | "desc";
};

export function getIngredientsPaged(params: IngredientQueryParams) {
  const sp = new URLSearchParams();

  if (params.q?.trim()) sp.set("q", params.q.trim());
  sp.set("page", String(params.page ?? 1));
  sp.set("pageSize", String(params.pageSize ?? 25));
  sp.set("sort", params.sort ?? "updatedUtc");
  sp.set("dir", params.dir ?? "desc");

  return apiGet<PagedResult<IngredientListItem>>(`/api/ingredients/paged?${sp.toString()}`);
}