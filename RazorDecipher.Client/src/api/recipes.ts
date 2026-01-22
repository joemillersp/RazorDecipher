import { apiGet, apiPost, apiPut } from "./http";

export type RecipeListItem = {
  id: string;
  name: string;
  yieldQty: number;
  yieldUnit: string;
  salePrice: number | null;
  updatedUtc: string;
};

export type RecipeDetail = {
  id: string;
  name: string;
  description?: string | null;
  yieldQty: number;
  yieldUnit: string;
  salePrice: number | null;
};

export type CreateRecipeRequest = {
  name: string;
  yieldQty: number;
  yieldUnit: string;
  salePrice: number | null;
};

export type UpdateRecipeRequest = CreateRecipeRequest;

export function getRecipes() {
  return apiGet<RecipeListItem[]>("/api/recipes");
}

export function getRecipe(id: string) {
  return apiGet<RecipeDetail>(`/api/recipes/${id}`);
}

export function createRecipe(req: CreateRecipeRequest) {
  return apiPost("/api/recipes", req);
}

export function updateRecipe(id: string, req: UpdateRecipeRequest) {
  return apiPut(`/api/recipes/${id}`, req);
}
