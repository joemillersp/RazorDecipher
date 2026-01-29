import { useEffect, useMemo, useState } from "react";
import {
  getRecipes,
  createRecipe,
  getRecipe,
  updateRecipe,
  getRecipeIngredients,
  addRecipeIngredient,
  updateRecipeIngredient,
  deleteRecipeIngredient,
  reorderRecipeIngredients,
  type RecipeListItem,
  type CreateRecipeRequest,
  type RecipeIngredientListItem,
  type AddRecipeIngredientRequest,
} from "../api/recipes";

import { getIngredients, type IngredientListItem } from "../api/ingredients";
import { getUnits, type UnitDto } from "../api/units"; // ✅ add this file in your client API layer

import Card from "../components/Card";
import Button from "../components/Button";
import Input from "../components/Input";
import Field from "../components/Field";

function moveItem<T>(arr: T[], from: number, to: number) {
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

type DropIndicator =
  | null
  | {
      overId: string; // row we are hovering
      position: "before" | "after"; // where drop will land relative to it
    };

function labelUnit(u: UnitDto) {
  // UnitDto: { abbreviation, name, kind }
  return `${u.name} (${u.abbreviation})`;
}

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

  // ===== Units =====
  const [units, setUnits] = useState<UnitDto[]>([]);
  const [unitsError, setUnitsError] = useState<string>("");

  const unitOptions = useMemo(() => {
    // For now: allow ALL units everywhere (mass+volume+each/etc).
    // Later: you can clamp yieldUnit separately if you want.
    const sorted = [...units].sort((a, b) => {
      const ak = a.kind.localeCompare(b.kind);
      if (ak !== 0) return ak;
      return a.name.localeCompare(b.name);
    });
    return sorted;
  }, [units]);

  // ===== Recipe Ingredients UI state =====
  const [allIngredients, setAllIngredients] = useState<IngredientListItem[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredientListItem[]>([]);
  const [riError, setRiError] = useState<string>("");

  const [addRiForm, setAddRiForm] = useState<AddRecipeIngredientRequest>({
    ingredientId: "",
    qty: 1,
    unit: "g",
  });

  // ===== Drag/drop reorder state =====
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator>(null);

  const isEditing = useMemo(() => Boolean(editingId), [editingId]);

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

      setAddRiForm((prev) => ({
        ...prev,
        ingredientId: prev.ingredientId || (ing[0]?.id ?? ""),
      }));
    } catch {
      // ignore
    }
  }

  async function loadUnits() {
    setUnitsError("");
    try {
      const u = await getUnits();
      setUnits(u);

      // Ensure defaults exist in unit list; if not, keep existing values.
      // (This prevents "blank" selects if you haven't included "portion" etc. yet.)
      setCreateForm((prev) => ({
        ...prev,
        yieldUnit: prev.yieldUnit || "portion",
      }));
      setEditForm((prev) => ({
        ...prev,
        yieldUnit: prev.yieldUnit || "portion",
      }));
      setAddRiForm((prev) => ({
        ...prev,
        unit: prev.unit || "g",
      }));
    } catch (e: any) {
      setUnitsError(String(e?.message ?? e));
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
    loadUnits();
  }, []);

  function computeDropPosition(e: React.DragEvent, rowEl: HTMLDivElement) {
    const rect = rowEl.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const mid = rect.height / 2;
    return y < mid ? ("before" as const) : ("after" as const);
  }

  async function commitReorder(next: RecipeIngredientListItem[]) {
    if (!editingId) return;

    setRiError("");
    setIsReordering(true);
    try {
      await reorderRecipeIngredients(editingId, { orderedIds: next.map((x) => x.id) });
      await loadRecipeIngredients(editingId); // canonical
    } catch (e: any) {
      setRiError(String(e?.message ?? e));
      await loadRecipeIngredients(editingId); // rollback to canonical
    } finally {
      setIsReordering(false);
      setDraggingId(null);
      setDropIndicator(null);
    }
  }

  async function handleDrop(targetId: string, position: "before" | "after") {
    if (!editingId) return;
    if (!draggingId) return;
    if (draggingId === targetId) return;

    const from = recipeIngredients.findIndex((x) => x.id === draggingId);
    const targetIndex = recipeIngredients.findIndex((x) => x.id === targetId);
    if (from < 0 || targetIndex < 0) return;

    let to = targetIndex + (position === "after" ? 1 : 0);
    if (from < to) to -= 1;

    const next = moveItem(recipeIngredients, from, to).map((x, i) => ({
      ...x,
      sortOrder: i + 1,
    }));

    setRecipeIngredients(next);
    await commitReorder(next);
  }

  const unitsLoaded = unitOptions.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Recipes</h2>
          <p className="text-sm text-slate-600">
            Create and edit recipes. Attach ingredients with qty/unit. Drag to reorder.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            await loadRecipes();
            await loadAllIngredients();
            await loadUnits();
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

      {unitsError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Units error: {unitsError}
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
              disabled={!unitsLoaded}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Yield qty">
              <Input
                type="number"
                step="0.001"
                value={createForm.yieldQty}
                onChange={(e) => setCreateForm({ ...createForm, yieldQty: Number(e.target.value) })}
                disabled={!unitsLoaded}
              />
            </Field>

            <Field label="Yield unit">
              <select
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                value={createForm.yieldUnit}
                onChange={(e) => setCreateForm({ ...createForm, yieldUnit: e.target.value })}
                disabled={!unitsLoaded}
                required
              >
                {/* Keep existing value visible even if unit list doesn't contain it yet */}
                {!unitOptions.some((u) => u.abbreviation === createForm.yieldUnit) && (
                  <option value={createForm.yieldUnit}>{createForm.yieldUnit}</option>
                )}

                {unitOptions.map((u) => (
                  <option key={u.abbreviation} value={u.abbreviation}>
                    {labelUnit(u)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Button type="submit" disabled={!unitsLoaded}>
            Add recipe
          </Button>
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
                      disabled={!unitsLoaded}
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
                          setDraggingId(null);
                          setIsReordering(false);
                          setDropIndicator(null);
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
                          disabled={!unitsLoaded}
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
                            disabled={!unitsLoaded}
                          />
                        </Field>

                        <Field label="Yield unit">
                          <select
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            value={editForm.yieldUnit}
                            onChange={(e) => setEditForm({ ...editForm, yieldUnit: e.target.value })}
                            disabled={!unitsLoaded}
                            required
                          >
                            {!unitOptions.some((u) => u.abbreviation === editForm.yieldUnit) && (
                              <option value={editForm.yieldUnit}>{editForm.yieldUnit}</option>
                            )}

                            {unitOptions.map((u) => (
                              <option key={u.abbreviation} value={u.abbreviation}>
                                {labelUnit(u)}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>

                      <Button type="submit" disabled={!unitsLoaded}>
                        Save changes
                      </Button>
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
                            disabled={isReordering || !unitsLoaded}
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
                            onChange={(e) =>
                              setAddRiForm({ ...addRiForm, qty: Number(e.target.value) })
                            }
                            disabled={isReordering || !unitsLoaded}
                          />
                        </Field>

                        <Field label="Unit">
                          <select
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            value={addRiForm.unit}
                            onChange={(e) => setAddRiForm({ ...addRiForm, unit: e.target.value })}
                            disabled={isReordering || !unitsLoaded}
                            required
                          >
                            {/* Keep current visible even if not present in unit list */}
                            {!unitOptions.some((u) => u.abbreviation === addRiForm.unit) && (
                              <option value={addRiForm.unit}>{addRiForm.unit}</option>
                            )}

                            {unitOptions.map((u) => (
                              <option key={u.abbreviation} value={u.abbreviation}>
                                {labelUnit(u)}
                              </option>
                            ))}
                          </select>
                        </Field>

                        <div className="flex items-end">
                          <Button
                            type="submit"
                            disabled={!addRiForm.ingredientId || isReordering || !unitsLoaded}
                          >
                            Add
                          </Button>
                        </div>
                      </form>

                      {/* List ingredients */}
                      {recipeIngredients.length === 0 ? (
                        <p className="text-sm text-slate-600">No ingredients attached yet.</p>
                      ) : (
                        <div
                          className="relative space-y-2"
                          onDragLeave={() => {
                            setDropIndicator(null);
                          }}
                        >
                          {isReordering && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/60 backdrop-blur-sm text-sm text-slate-700">
                              Saving order…
                            </div>
                          )}

                          {recipeIngredients.map((ri) => {
                            const showBefore =
                              dropIndicator?.overId === ri.id && dropIndicator.position === "before";
                            const showAfter =
                              dropIndicator?.overId === ri.id && dropIndicator.position === "after";

                            return (
                              <div key={ri.id} className="relative">
                                {showBefore && (
                                  <div className="pointer-events-none absolute -top-2 left-0 right-0 z-20 flex items-center gap-2">
                                    <div className="h-2 w-2 rounded-full bg-sky-500" />
                                    <div className="h-[2px] flex-1 rounded bg-sky-500" />
                                  </div>
                                )}

                                <div
                                  draggable={!isReordering && unitsLoaded}
                                  onDragStart={(e) => {
                                    setDraggingId(ri.id);
                                    setDropIndicator(null);
                                    e.dataTransfer.effectAllowed = "move";
                                  }}
                                  onDragEnd={() => {
                                    setDraggingId(null);
                                    setDropIndicator(null);
                                  }}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    if (!draggingId || isReordering) return;

                                    const rowEl = e.currentTarget as HTMLDivElement;
                                    const pos = computeDropPosition(e, rowEl);

                                    if (draggingId === ri.id) {
                                      setDropIndicator(null);
                                      return;
                                    }

                                    setDropIndicator({ overId: ri.id, position: pos });
                                  }}
                                  onDrop={async (e) => {
                                    e.preventDefault();
                                    if (!draggingId || isReordering) return;

                                    const pos =
                                      dropIndicator?.overId === ri.id ? dropIndicator.position : "before";

                                    await handleDrop(ri.id, pos);
                                  }}
                                  className={[
                                    "flex flex-col gap-2 rounded-xl border border-slate-200 p-3 md:flex-row md:items-end md:justify-between",
                                    isReordering ? "pointer-events-none" : "",
                                    draggingId === ri.id ? "opacity-70 shadow-md" : "hover:border-slate-300",
                                  ].join(" ")}
                                >
                                  <div className="min-w-0 flex-1 flex items-start gap-3">
                                    <div className="select-none text-slate-400 cursor-grab active:cursor-grabbing">
                                      ⋮⋮
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-medium">{ri.ingredientName}</div>
                                      <div className="text-xs text-slate-500">Sort: {ri.sortOrder}</div>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 gap-2 md:flex md:gap-2">
                                    <div>
                                      <div className="text-xs text-slate-500">Qty</div>
                                      <Input
                                        type="number"
                                        step="0.001"
                                        value={ri.qty}
                                        disabled={isReordering || !unitsLoaded}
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
                                      <select
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                        value={ri.unit}
                                        disabled={isReordering || !unitsLoaded}
                                        onChange={(e) => {
                                          const v = e.target.value;
                                          setRecipeIngredients((prev) =>
                                            prev.map((x) => (x.id === ri.id ? { ...x, unit: v } : x))
                                          );
                                        }}
                                        required
                                      >
                                        {!unitOptions.some((u) => u.abbreviation === ri.unit) && (
                                          <option value={ri.unit}>{ri.unit}</option>
                                        )}

                                        {unitOptions.map((u) => (
                                          <option key={u.abbreviation} value={u.abbreviation}>
                                            {labelUnit(u)}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="flex gap-2">
                                    <Button
                                      variant="secondary"
                                      disabled={isReordering || !unitsLoaded}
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
                                      disabled={isReordering || !unitsLoaded}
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

                                {showAfter && (
                                  <div className="pointer-events-none absolute -bottom-2 left-0 right-0 z-20 flex items-center gap-2">
                                    <div className="h-2 w-2 rounded-full bg-sky-500" />
                                    <div className="h-[2px] flex-1 rounded bg-sky-500" />
                                  </div>
                                )}
                              </div>
                            );
                          })}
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
