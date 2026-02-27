import { apiDelete, apiGet, apiPost, apiPut } from "./http";

export type RecipeListItem = {
  id: string;
  name: string;
  yieldQty: number;
  yieldUnit: string;
  updatedUtc: string;
};

export type RecipeDetail = {
  id: string;
  name: string;
  description?: string | null;
  yieldQty: number;
  yieldUnit: string;
};

export type CreateRecipeRequest = {
  name: string;
  yieldQty: number;
  yieldUnit: string;
};

export type UpdateRecipeRequest = CreateRecipeRequest;

export function getRecipes() {
  return apiGet<RecipeListItem[]>("/api/recipes");
}

export function getRecipe(id: string) {
  return apiGet<RecipeDetail>(`/api/recipes/${id}`);
}

export function createRecipe(req: CreateRecipeRequest) {
  return apiPost<{ id?: string; Id?: string }>("/api/recipes", req);
}

export function updateRecipe(id: string, req: UpdateRecipeRequest) {
  return apiPut(`/api/recipes/${id}`, req);
}

// =========================
// Recipe ingredients
// =========================

export type RecipeIngredientListItem = {
  id: string;
  ingredientId: string;
  ingredientName: string;
  qty: number;
  unit: string;
  sortOrder: number;
};

export type AddRecipeIngredientRequest = {
  ingredientId: string;
  qty: number;
  unit: string;
  sortOrder?: number | null;
};

export type UpdateRecipeIngredientRequest = {
  qty: number;
  unit: string;
  sortOrder: number;
};

export type ReorderRecipeIngredientsRequest = {
  orderedIds: string[];
};

export function getRecipeIngredients(recipeId: string) {
  return apiGet<RecipeIngredientListItem[]>(`/api/recipes/${recipeId}/ingredients`);
}

export function addRecipeIngredient(recipeId: string, req: AddRecipeIngredientRequest) {
  return apiPost(`/api/recipes/${recipeId}/ingredients`, req);
}

export function updateRecipeIngredient(
  recipeId: string,
  recipeIngredientId: string,
  req: UpdateRecipeIngredientRequest
) {
  return apiPut(`/api/recipes/${recipeId}/ingredients/${recipeIngredientId}`, req);
}

export function deleteRecipeIngredient(recipeId: string, recipeIngredientId: string) {
  return apiDelete(`/api/recipes/${recipeId}/ingredients/${recipeIngredientId}`);
}

export function reorderRecipeIngredients(recipeId: string, req: ReorderRecipeIngredientsRequest) {
  return apiPut(`/api/recipes/${recipeId}/ingredients/reorder`, req);
}

// =========================
// Recipe steps
// =========================

export type RecipeStepListItem = {
  id: string;
  stepNumber: number;
  text: string;
  updatedUtc: string;
};

export type AddRecipeStepRequest = {
  text: string;  
};

export type UpdateRecipeStepRequest = {
  text: string;
};

export type ReorderRecipeStepsRequest = {
  orderedIds: string[]; // in the desired order (1..n implied)
};

export function getRecipeSteps(recipeId: string) {
  return apiGet<RecipeStepListItem[]>(`/api/recipes/${recipeId}/steps`);
}

export function addRecipeStep(recipeId: string, req: AddRecipeStepRequest) {
  return apiPost(`/api/recipes/${recipeId}/steps`, req);
}

export function updateRecipeStep(
  recipeId: string,
  stepId: string,
  req: UpdateRecipeStepRequest
) {
  return apiPut(`/api/recipes/${recipeId}/steps/${stepId}`, req);
}

export function deleteRecipeStep(recipeId: string, stepId: string) {
  return apiDelete(`/api/recipes/${recipeId}/steps/${stepId}`);
}

export function reorderRecipeSteps(recipeId: string, req: ReorderRecipeStepsRequest) {
  return apiPut(`/api/recipes/${recipeId}/steps/reorder`, req);
}
