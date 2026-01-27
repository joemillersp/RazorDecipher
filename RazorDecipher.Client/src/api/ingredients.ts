import { apiGet, apiPost, apiPut, apiDelete } from "./http";

export type IngredientListItem = {
  id: string;
  name: string;
  defaultUnit: string;
  updatedUtc: string;
};

export type UpsertIngredientRequest = {
  name: string;
  defaultUnit: string;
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