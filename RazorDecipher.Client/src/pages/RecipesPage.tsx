import { useEffect, useState } from "react";
import {
  getRecipes,
  createRecipe,
  getRecipe,
  updateRecipe,
  getRecipeIngredients,
  addRecipeIngredient,
  updateRecipeIngredient,
  deleteRecipeIngredient,
  type RecipeListItem,
  type CreateRecipeRequest,
  type RecipeIngredientListItem,
  type AddRecipeIngredientRequest,
} from "../api/recipes";

import { getIngredients, type IngredientListItem } from "../api/ingredients";

import Card from "../components/Card";
import Button from "../components/Button";
import Input from "../components/Input";
import Field from "../components/Field";

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [recipesError, setRecipesError] = useState<string>("");

  const [createForm, setCreateForm] = useState<CreateRecipeRequest>({
    name: "",
    yieldQty: 4,
    yieldUnit: "portion",
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CreateRecipeRequest>({
    name: "",
    yieldQty: 1,
    yieldUnit: "portion",
  });

  // ===== Recipe Ingredients UI state =====
  const [allIngredients, setAllIngredients] = useState<IngredientListItem[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredientListItem[]>([]);
  const [riError, setRiError] = useState<string>("");

  const [addRiForm, setAddRiForm] = useState<AddRecipeIngredientRequest>({
    ingredientId: "",
    qty: 1,
    unit: "g",
  });

  async function loadRecipes() {
    setRecipesError("");
    try {
      const data = await getRecipes();
      setRecipes(data);
    } catch (e: any) {
      setRecipesError(String(e?.message ?? e));
    }
  }

  async function loadAllIngredients() {
    try {
      const ing = await getIngredients();
      setAllIngredients(ing);

      // If nothing selected yet, default to first ingredient
      setAddRiForm((prev) => ({
        ...prev,
        ingredientId: prev.ingredientId || (ing[0]?.id ?? ""),
      }));
    } catch (e: any) {
      // keep quiet for now; we'll show errors when users interact
    }
  }

  async function loadRecipeIngredients(recipeId: string) {
    setRiError("");
    try {
      const data = await getRecipeIngredients(recipeId);
      setRecipeIngredients(data);
    } catch (e: any) {
      setRiError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    loadRecipes();
    loadAllIngredients();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Recipes</h2>
          <p className="text-sm text-slate-600">
            Create and edit recipes. Attach ingredients with qty/unit.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            await loadRecipes();
            await loadAllIngredients();
          }}
        >
          Refresh
        </Button>
      </div>

      {recipesError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {recipesError}
        </div>
      )}

      {/* Create */}
      <Card title="Add recipe">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setRecipesError("");
            try {
              await createRecipe(createForm);
              setCreateForm({ ...createForm, name: "" });
              await loadRecipes();
            } catch (e: any) {
              setRecipesError(String(e?.message ?? e));
            }
          }}
          className="space-y-4"
        >
          <Field label="Name">
            <Input
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              required
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Yield qty">
              <Input
                type="number"
                step="0.001"
                value={createForm.yieldQty}
                onChange={(e) => setCreateForm({ ...createForm, yieldQty: Number(e.target.value) })}
              />
            </Field>

            <Field label="Yield unit">
              <Input
                value={createForm.yieldUnit}
                onChange={(e) => setCreateForm({ ...createForm, yieldUnit: e.target.value })}
              />
            </Field>
          </div>

          <Button type="submit">Add recipe</Button>
        </form>
      </Card>

      {/* List */}
      <Card
        title="My recipes"
        right={
          <div className="text-sm text-slate-500">
            {recipes.length} item{recipes.length === 1 ? "" : "s"}
          </div>
        }
      >
        {recipes.length === 0 ? (
          <p className="text-sm text-slate-600">No recipes yet.</p>
        ) : (
          <div className="space-y-3">
            {recipes.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-sm text-slate-700">
                      Yield: {r.yieldQty} {r.yieldUnit}
                    </div>
                    <div className="text-xs text-slate-500">
                      Updated: {new Date(r.updatedUtc).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        setRecipesError("");
                        setRiError("");
                        try {
                          const full = await getRecipe(r.id);
                          setEditingId(r.id);
                          setEditForm({
                            name: full.name,
                            yieldQty: full.yieldQty,
                            yieldUnit: full.yieldUnit,
                          });

                          await loadRecipeIngredients(r.id);
                        } catch (e: any) {
                          setRecipesError(String(e?.message ?? e));
                        }
                      }}
                    >
                      Edit
                    </Button>

                    {editingId === r.id && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setEditingId(null);
                          setRiError("");
                          setRecipeIngredients([]);
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {editingId === r.id && (
                  <div className="mt-4 space-y-4">
                    {/* Recipe edit form */}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setRecipesError("");
                        try {
                          await updateRecipe(r.id, editForm);
                          setEditingId(null);
                          setRecipeIngredients([]);
                          await loadRecipes();
                        } catch (e: any) {
                          setRecipesError(String(e?.message ?? e));
                        }
                      }}
                      className="space-y-4"
                    >
                      <Field label="Name">
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          required
                        />
                      </Field>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <Field label="Yield qty">
                          <Input
                            type="number"
                            step="0.001"
                            value={editForm.yieldQty}
                            onChange={(e) =>
                              setEditForm({ ...editForm, yieldQty: Number(e.target.value) })
                            }
                          />
                        </Field>

                        <Field label="Yield unit">
                          <Input
                            value={editForm.yieldUnit}
                            onChange={(e) => setEditForm({ ...editForm, yieldUnit: e.target.value })}
                          />
                        </Field>
                      </div>

                      <Button type="submit">Save changes</Button>
                    </form>

                    {/* Recipe Ingredients */}
                    <Card title="Ingredients (this recipe)">
                      {riError && (
                        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                          {riError}
                        </div>
                      )}

                      {/* Add ingredient */}
                      <form
                        className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!editingId) return;

                          setRiError("");
                          try {
                            await addRecipeIngredient(editingId, addRiForm);
                            await loadRecipeIngredients(editingId);
                            setAddRiForm((prev) => ({ ...prev, qty: 1 }));
                          } catch (e: any) {
                            setRiError(String(e?.message ?? e));
                          }
                        }}
                      >
                        <Field label="Ingredient">
                          <select
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            value={addRiForm.ingredientId}
                            onChange={(e) =>
                              setAddRiForm({ ...addRiForm, ingredientId: e.target.value })
                            }
                            required
                          >
                            <option value="" disabled>
                              Select…
                            </option>
                            {allIngredients.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name} ({ing.defaultUnit})
                              </option>
                            ))}
                          </select>
                        </Field>

                        <Field label="Qty">
                          <Input
                            type="number"
                            step="0.001"
                            value={addRiForm.qty}
                            onChange={(e) => setAddRiForm({ ...addRiForm, qty: Number(e.target.value) })}
                          />
                        </Field>

                        <Field label="Unit">
                          <Input
                            value={addRiForm.unit}
                            onChange={(e) => setAddRiForm({ ...addRiForm, unit: e.target.value })}
                          />
                        </Field>

                        <div className="flex items-end">
                          <Button type="submit" disabled={!addRiForm.ingredientId}>
                            Add
                          </Button>
                        </div>
                      </form>

                      {/* List ingredients */}
                      {recipeIngredients.length === 0 ? (
                        <p className="text-sm text-slate-600">No ingredients attached yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {recipeIngredients.map((ri) => (
                            <div
                              key={ri.id}
                              className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 md:flex-row md:items-end md:justify-between"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-medium">{ri.ingredientName}</div>
                                <div className="text-xs text-slate-500">Sort: {ri.sortOrder}</div>
                              </div>

                              <div className="grid grid-cols-2 gap-2 md:flex md:gap-2">
                                <div>
                                  <div className="text-xs text-slate-500">Qty</div>
                                  <Input
                                    type="number"
                                    step="0.001"
                                    value={ri.qty}
                                    onChange={(e) => {
                                      const v = Number(e.target.value);
                                      setRecipeIngredients((prev) =>
                                        prev.map((x) => (x.id === ri.id ? { ...x, qty: v } : x))
                                      );
                                    }}
                                  />
                                </div>

                                <div>
                                  <div className="text-xs text-slate-500">Unit</div>
                                  <Input
                                    value={ri.unit}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      setRecipeIngredients((prev) =>
                                        prev.map((x) => (x.id === ri.id ? { ...x, unit: v } : x))
                                      );
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="flex gap-2">
                                <Button
                                  variant="secondary"
                                  onClick={async () => {
                                    if (!editingId) return;

                                    setRiError("");
                                    try {
                                      await updateRecipeIngredient(editingId, ri.id, {
                                        qty: ri.qty,
                                        unit: ri.unit,
                                        sortOrder: ri.sortOrder,
                                      });
                                      await loadRecipeIngredients(editingId);
                                    } catch (e: any) {
                                      setRiError(String(e?.message ?? e));
                                    }
                                  }}
                                >
                                  Save
                                </Button>

                                <Button
                                  variant="danger"
                                  onClick={async () => {
                                    if (!editingId) return;

                                    setRiError("");
                                    try {
                                      await deleteRecipeIngredient(editingId, ri.id);
                                      setRecipeIngredients((prev) => prev.filter((x) => x.id !== ri.id));
                                    } catch (e: any) {
                                      setRiError(String(e?.message ?? e));
                                    }
                                  }}
                                >
                                  Remove
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
