import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Card from "../../components/Card";
import Button from "../../components/Button";
import Field from "../../components/Field";
import Input from "../../components/Input";

import { getIngredients, type IngredientListItem } from "../../api/ingredients";
import { getUnits, type UnitDto } from "../../api/units";

import {
  getRecipe,
  updateRecipe,
  getRecipeIngredients,
  addRecipeIngredient,
  updateRecipeIngredient,
  deleteRecipeIngredient,
  reorderRecipeIngredients,
  type RecipeDetail,
  type RecipeIngredientListItem,
  type AddRecipeIngredientRequest,
  type UpdateRecipeRequest,

  // steps
  getRecipeSteps,
  addRecipeStep,
  updateRecipeStep,
  deleteRecipeStep,
  reorderRecipeSteps,
  type RecipeStepListItem,
} from "../../api/recipes";

function labelUnit(u: UnitDto) {
  return `${u.name} (${u.abbreviation})`;
}

function moveItem<T>(arr: T[], from: number, to: number) {
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

type DropIndicator = null | { overId: string; position: "before" | "after" };

export default function RecipeEditPage() {
  const nav = useNavigate();
  const { id } = useParams<{ id: string }>();
  const recipeId = id!;

  const [error, setError] = useState("");

  // ===== Units =====
  const [units, setUnits] = useState<UnitDto[]>([]);
  const [unitsError, setUnitsError] = useState<string>("");

  const unitOptions = useMemo(() => {
    const sorted = [...units].sort((a, b) => {
      const ak = a.kind.localeCompare(b.kind);
      if (ak !== 0) return ak;
      return a.name.localeCompare(b.name);
    });
    return sorted;
  }, [units]);

  const unitsLoaded = unitOptions.length > 0;

  // ===== Recipe =====
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [form, setForm] = useState<UpdateRecipeRequest>({
    name: "",
    yieldQty: 1,
    yieldUnit: "portion",
  });

  // ===== Ingredients library + recipe ingredients =====
  const [allIngredients, setAllIngredients] = useState<IngredientListItem[]>([]);
  const [ri, setRi] = useState<RecipeIngredientListItem[]>([]);
  const [riError, setRiError] = useState("");

  const [addRiForm, setAddRiForm] = useState<AddRecipeIngredientRequest>({
    ingredientId: "",
    qty: 1,
    unit: "g",
  });

  // reorder state for ingredients
  const [draggingRiId, setDraggingRiId] = useState<string | null>(null);
  const [riDrop, setRiDrop] = useState<DropIndicator>(null);
  const [riBusy, setRiBusy] = useState(false);

  // collapsible add ingredient
  const [showAddIngredient, setShowAddIngredient] = useState(false);

  // ===== Steps =====
  const [steps, setSteps] = useState<RecipeStepListItem[]>([]);
  const [stepsError, setStepsError] = useState("");
  const [stepBusy, setStepBusy] = useState(false);

  // add/edit step state
  const [newStepText, setNewStepText] = useState("");
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepText, setEditStepText] = useState("");

  // reorder state for steps
  const [draggingStepId, setDraggingStepId] = useState<string | null>(null);
  const [stepDrop, setStepDrop] = useState<DropIndicator>(null);
  const [stepReordering, setStepReordering] = useState(false);

  // collapsible add step
  const [showAddStep, setShowAddStep] = useState(false);

  // Edit header appearance
  const [isEditingHeader, setIsEditingHeader] = useState(false);

  async function loadUnits() {
    setUnitsError("");
    try {
      const u = await getUnits();
      setUnits(u);
      setForm((prev) => ({ ...prev, yieldUnit: prev.yieldUnit || "portion" }));
      setAddRiForm((prev) => ({ ...prev, unit: prev.unit || "g" }));
    } catch (e: any) {
      setUnitsError(String(e?.message ?? e));
    }
  }

  async function loadRecipe() {
    setError("");
    try {
      const r = await getRecipe(recipeId);
      setRecipe(r);
      setForm({
        name: r.name,
        yieldQty: r.yieldQty,
        yieldUnit: r.yieldUnit,
      });
    } catch (e: any) {
      setError(String(e?.message ?? e));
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

  async function loadRecipeIngredients() {
    setRiError("");
    try {
      const data = await getRecipeIngredients(recipeId);
      setRi(data);
    } catch (e: any) {
      setRiError(String(e?.message ?? e));
    }
  }

  async function loadSteps() {
    setStepsError("");
    try {
      const s = await getRecipeSteps(recipeId);
      setSteps(s);
    } catch (e: any) {
      setStepsError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    loadUnits();
    loadRecipe();
    loadAllIngredients();
    loadRecipeIngredients();
    loadSteps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId]);

  function computeDropPosition(e: React.DragEvent, rowEl: HTMLDivElement) {
    const rect = rowEl.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const mid = rect.height / 2;
    return y < mid ? ("before" as const) : ("after" as const);
  }

  // -------------------------
  // INGREDIENTS reorder commit
  // -------------------------
  async function commitRiReorder(next: RecipeIngredientListItem[]) {
    setRiError("");
    setRiBusy(true);
    try {
      await reorderRecipeIngredients(recipeId, { orderedIds: next.map((x) => x.id) });
      await loadRecipeIngredients();
    } catch (e: any) {
      setRiError(String(e?.message ?? e));
      await loadRecipeIngredients();
    } finally {
      setRiBusy(false);
      setDraggingRiId(null);
      setRiDrop(null);
    }
  }

  async function handleRiDrop(targetId: string, position: "before" | "after") {
    if (!draggingRiId) return;
    if (draggingRiId === targetId) return;

    const from = ri.findIndex((x) => x.id === draggingRiId);
    const targetIndex = ri.findIndex((x) => x.id === targetId);
    if (from < 0 || targetIndex < 0) return;

    let to = targetIndex + (position === "after" ? 1 : 0);
    if (from < to) to -= 1;

    const next = moveItem(ri, from, to).map((x, i) => ({ ...x, sortOrder: i + 1 }));
    setRi(next);
    await commitRiReorder(next);
  }

  // -------------------------
  // STEPS reorder commit
  // -------------------------
  async function commitStepReorder(next: RecipeStepListItem[]) {
    setStepsError("");
    setStepReordering(true);
    try {
      await reorderRecipeSteps(recipeId, { orderedIds: next.map((x) => x.id) });
      await loadSteps();
    } catch (e: any) {
      setStepsError(String(e?.message ?? e));
      await loadSteps();
    } finally {
      setStepReordering(false);
      setDraggingStepId(null);
      setStepDrop(null);
    }
  }

  async function handleStepDrop(targetId: string, position: "before" | "after") {
    if (!draggingStepId) return;
    if (draggingStepId === targetId) return;

    const from = steps.findIndex((x) => x.id === draggingStepId);
    const targetIndex = steps.findIndex((x) => x.id === targetId);
    if (from < 0 || targetIndex < 0) return;

    let to = targetIndex + (position === "after" ? 1 : 0);
    if (from < to) to -= 1;

    const next = moveItem(steps, from, to).map((x, i) => ({
      ...x,
      stepNumber: i + 1,
    }));
    setSteps(next);
    await commitStepReorder(next);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Edit recipe</h2>
          <p className="text-sm text-slate-600">Ingredients + steps. Drag to reorder.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => nav("/recipes")}>
            Back
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {unitsError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Units error: {unitsError}
        </div>
      )}

      <Card
        title={recipe ? recipe.name : "Loading..."}
        right={
          recipe && !isEditingHeader ? (
            <Button variant="secondary" onClick={() => setIsEditingHeader(true)}>
              Edit
            </Button>
          ) : null
        }
        tightHeader
      >
        {!recipe ? null : !isEditingHeader ? (
          /* ===== DISPLAY MODE ===== */
          <div className="text-sm text-slate-600">
            Yield: {recipe.yieldQty} {recipe.yieldUnit}
          </div>
        ) : (
          /* ===== EDIT MODE ===== */
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              try {
                await updateRecipe(recipeId, form);
                await loadRecipe();
                setIsEditingHeader(false);
              } catch (e: any) {
                setError(String(e?.message ?? e));
              }
            }}
          >
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                disabled={!unitsLoaded}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Yield qty">
                <Input
                  type="number"
                  step="1"
                  value={form.yieldQty}
                  onChange={(e) =>
                    setForm({ ...form, yieldQty: Number(e.target.value) })
                  }
                  disabled={!unitsLoaded}
                />
              </Field>

              <Field label="Yield unit">
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={form.yieldUnit}
                  onChange={(e) =>
                    setForm({ ...form, yieldUnit: e.target.value })
                  }
                  disabled={!unitsLoaded}
                  required
                >
                  {!unitOptions.some(
                    (u) => u.abbreviation === form.yieldUnit
                  ) && (
                      <option value={form.yieldUnit}>
                        {form.yieldUnit}
                      </option>
                    )}
                  {unitOptions.map((u) => (
                    <option
                      key={u.abbreviation}
                      value={u.abbreviation}
                    >
                      {labelUnit(u)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={!unitsLoaded}>
                Save
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setForm({
                    name: recipe.name,
                    yieldQty: recipe.yieldQty,
                    yieldUnit: recipe.yieldUnit,
                  });
                  setIsEditingHeader(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Card>
      {/* =========================
          INGREDIENTS
         ========================= */}
      <Card title="Ingredients (this recipe)">
        {riError && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {riError}
          </div>
        )}

        {/* List first */}
        {ri.length === 0 ? (
          <p className="text-sm text-slate-600">No ingredients attached yet.</p>
        ) : (
          <div className="relative" onDragLeave={() => setRiDrop(null)}>
            {riBusy && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/60 backdrop-blur-sm text-sm text-slate-700">
                Saving order…
              </div>
            )}


            <div className="space-y-2">
              {ri.map((row) => {
                const showBefore = riDrop?.overId === row.id && riDrop.position === "before";
                const showAfter = riDrop?.overId === row.id && riDrop.position === "after";

                return (
                  <div key={row.id} className="relative">
                    {showBefore && (
                      <div className="pointer-events-none absolute -top-2 left-0 right-0 z-20 flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-sky-500" />
                        <div className="h-0.5 flex-1 rounded bg-sky-500" />
                      </div>
                    )}

                    <div
                      draggable={!riBusy && unitsLoaded}
                      onDragStart={(e) => {
                        setDraggingRiId(row.id);
                        setRiDrop(null);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggingRiId(null);
                        setRiDrop(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!draggingRiId || riBusy) return;

                        const pos = computeDropPosition(e, e.currentTarget as HTMLDivElement);
                        if (draggingRiId === row.id) {
                          setRiDrop(null);
                          return;
                        }
                        setRiDrop({ overId: row.id, position: pos });
                      }}
                      onDrop={async (e) => {
                        e.preventDefault();
                        if (!draggingRiId || riBusy) return;

                        const pos = riDrop?.overId === row.id ? riDrop.position : "before";
                        await handleRiDrop(row.id, pos);
                      }}
                      className={[
                        // tighter + narrower on desktop: use grid columns there
                        "rounded-xl border border-slate-200 p-px",
                        "grid grid-cols-1 gap-2 md:grid-cols-[1fr_96px_140px_auto] md:items-center",
                        riBusy ? "pointer-events-none" : "",
                        draggingRiId === row.id ? "opacity-70 shadow-md" : "hover:border-slate-300",
                      ].join(" ")}
                    >
                      {/* Ingredient */}
                      <div className="min-w-0 flex items-center gap-3">
                        <div className="select-none text-slate-400 cursor-grab active:cursor-grabbing leading-none pl-2" >
                          ⋮⋮
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium leading-tight truncate">{row.ingredientName}</div>
                        </div>
                      </div>

                      {/* Qty (no per-row label) */}
                      <input
                        type="number"
                        step="1"
                        value={row.qty}
                        disabled={riBusy || !unitsLoaded}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setRi((prev) => prev.map((x) => (x.id === row.id ? { ...x, qty: v } : x)));
                        }}
                        className="h-8 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm"
                      />

                      {/* Unit (no per-row label) */}
                      <select
                        className="h-8 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm"
                        value={row.unit}
                        disabled={riBusy || !unitsLoaded}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRi((prev) => prev.map((x) => (x.id === row.id ? { ...x, unit: v } : x)));
                        }}
                        required
                      >
                        {!unitOptions.some((u) => u.abbreviation === row.unit) && (
                          <option value={row.unit}>{row.unit}</option>
                        )}
                        {unitOptions.map((u) => (
                          <option key={u.abbreviation} value={u.abbreviation}>
                            {labelUnit(u)}
                          </option>
                        ))}
                      </select>

                      {/* Actions */}
                      <div className="flex gap-2 md:justify-end">
                        <Button
                          variant="secondary"
                          disabled={riBusy || !unitsLoaded}
                          onClick={async () => {
                            setRiError("");
                            try {
                              await updateRecipeIngredient(recipeId, row.id, {
                                qty: row.qty,
                                unit: row.unit,
                                sortOrder: row.sortOrder,
                              });
                              await loadRecipeIngredients();
                            } catch (e: any) {
                              setRiError(String(e?.message ?? e));
                            }
                          }}
                        >
                          Save
                        </Button>

                        <Button
                          variant="danger"
                          disabled={riBusy || !unitsLoaded}
                          onClick={async () => {
                            setRiError("");
                            try {
                              await deleteRecipeIngredient(recipeId, row.id);
                              setRi((prev) => prev.filter((x) => x.id !== row.id));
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
                        <div className="h-0.5 flex-1 rounded bg-sky-500" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapsible Add Ingredient */}
        <div className="mt-4">
          {!showAddIngredient ? (
            <button
              type="button"
              className="w-full rounded-xl border border-dashed border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => setShowAddIngredient(true)}
              disabled={riBusy || !unitsLoaded}
            >
              <span className="font-medium">+ Add ingredient</span>
              <span className="ml-2 text-xs text-slate-500">Attach an ingredient to this recipe</span>
            </button>
          ) : (
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-medium text-slate-900">Add ingredient</div>
                <Button variant="ghost" onClick={() => setShowAddIngredient(false)} disabled={riBusy}>
                  Close
                </Button>
              </div>

              <form
                className="grid grid-cols-1 gap-3 md:grid-cols-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setRiError("");
                  try {
                    await addRecipeIngredient(recipeId, addRiForm);
                    await loadRecipeIngredients();
                    setAddRiForm((prev) => ({ ...prev, qty: 1 }));
                    setShowAddIngredient(false);
                  } catch (e: any) {
                    setRiError(String(e?.message ?? e));
                  }
                }}
              >
                <Field label="Ingredient">
                  <select
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={addRiForm.ingredientId}
                    onChange={(e) => setAddRiForm({ ...addRiForm, ingredientId: e.target.value })}
                    required
                    disabled={riBusy || !unitsLoaded}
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
                    step="1"
                    value={addRiForm.qty}
                    onChange={(e) => setAddRiForm({ ...addRiForm, qty: Number(e.target.value) })}
                    disabled={riBusy || !unitsLoaded}
                  />
                </Field>

                <Field label="Unit">
                  <select
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={addRiForm.unit}
                    onChange={(e) => setAddRiForm({ ...addRiForm, unit: e.target.value })}
                    disabled={riBusy || !unitsLoaded}
                    required
                  >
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

                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={!addRiForm.ingredientId || riBusy || !unitsLoaded}>
                    Add
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowAddIngredient(false)}
                    disabled={riBusy}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </Card>

      {/* =========================
          STEPS
         ========================= */}
      <Card title="Steps">
        {stepsError && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {stepsError}
          </div>
        )}

        {/* List first */}
        {steps.length === 0 ? (
          <p className="text-sm text-slate-600">No steps yet.</p>
        ) : (
          <div className="relative space-y-2" onDragLeave={() => setStepDrop(null)}>
            {stepReordering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/60 backdrop-blur-sm text-sm text-slate-700">
                Saving order…
              </div>
            )}

            {steps.map((s) => {
              const showBefore = stepDrop?.overId === s.id && stepDrop.position === "before";
              const showAfter = stepDrop?.overId === s.id && stepDrop.position === "after";
              const isEditing = editingStepId === s.id;

              return (
                <div key={s.id} className="relative">
                  {showBefore && (
                    <div className="pointer-events-none absolute -top-2 left-0 right-0 z-20 flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-sky-500" />
                      <div className="h-0.5 flex-1 rounded bg-sky-500" />
                    </div>
                  )}

                  <div
                    draggable={!stepReordering}
                    onDragStart={(e) => {
                      setDraggingStepId(s.id);
                      setStepDrop(null);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDraggingStepId(null);
                      setStepDrop(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!draggingStepId || stepReordering) return;
                      const pos = computeDropPosition(e, e.currentTarget as HTMLDivElement);
                      if (draggingStepId === s.id) {
                        setStepDrop(null);
                        return;
                      }
                      setStepDrop({ overId: s.id, position: pos });
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      if (!draggingStepId || stepReordering) return;
                      const pos = stepDrop?.overId === s.id ? stepDrop.position : "before";
                      await handleStepDrop(s.id, pos);
                    }}
                    className={[
                      "rounded-xl border border-slate-200 p-3",
                      stepReordering ? "pointer-events-none" : "hover:border-slate-300",
                      draggingStepId === s.id ? "opacity-70 shadow-md" : "",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="select-none text-slate-400 cursor-grab active:cursor-grabbing mt-1">
                          ⋮⋮
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-slate-500 mb-1">Step {s.stepNumber}</div>

                          {!isEditing ? (
                            <div className="whitespace-pre-wrap text-sm text-slate-900">{s.text}</div>
                          ) : (
                            <textarea
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                              rows={4}
                              value={editStepText}
                              onChange={(e) => setEditStepText(e.target.value)}
                            />
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {!isEditing ? (
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setEditingStepId(s.id);
                              setEditStepText(s.text);
                            }}
                          >
                            Edit
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="secondary"
                              disabled={stepBusy || !editStepText.trim()}
                              onClick={async () => {
                                setStepsError("");
                                setStepBusy(true);
                                try {
                                  await updateRecipeStep(recipeId, s.id, { text: editStepText.trim() });
                                  setEditingStepId(null);
                                  setEditStepText("");
                                  await loadSteps();
                                } catch (e: any) {
                                  setStepsError(String(e?.message ?? e));
                                } finally {
                                  setStepBusy(false);
                                }
                              }}
                            >
                              Save
                            </Button>

                            <Button
                              variant="ghost"
                              onClick={() => {
                                setEditingStepId(null);
                                setEditStepText("");
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}

                        <Button
                          variant="danger"
                          disabled={stepBusy}
                          onClick={async () => {
                            setStepsError("");
                            setStepBusy(true);
                            try {
                              if (editingStepId === s.id) {
                                setEditingStepId(null);
                                setEditStepText("");
                              }
                              await deleteRecipeStep(recipeId, s.id);
                              setSteps((prev) => prev.filter((x) => x.id !== s.id));
                              await loadSteps();
                            } catch (e: any) {
                              setStepsError(String(e?.message ?? e));
                            } finally {
                              setStepBusy(false);
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>

                  {showAfter && (
                    <div className="pointer-events-none absolute -bottom-2 left-0 right-0 z-20 flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-sky-500" />
                      <div className="h-0.5 flex-1 rounded bg-sky-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Collapsible Add Step */}
        <div className="mt-4">
          {!showAddStep ? (
            <button
              type="button"
              className="w-full rounded-xl border border-dashed border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => setShowAddStep(true)}
              disabled={stepBusy}
            >
              <span className="font-medium">+ Add step</span>
              <span className="ml-2 text-xs text-slate-500">Append a new step to the end</span>
            </button>
          ) : (
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-medium text-slate-900">Add step</div>
                <Button variant="ghost" onClick={() => setShowAddStep(false)} disabled={stepBusy}>
                  Close
                </Button>
              </div>

              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setStepsError("");
                  const text = newStepText.trim();
                  if (!text) return;

                  setStepBusy(true);
                  try {
                    await addRecipeStep(recipeId, { text });
                    setNewStepText("");
                    await loadSteps();
                    setShowAddStep(false);
                  } catch (e: any) {
                    setStepsError(String(e?.message ?? e));
                  } finally {
                    setStepBusy(false);
                  }
                }}
              >
                <Field label="Add Step">
                  <textarea
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    rows={3}
                    value={newStepText}
                    onChange={(e) => setNewStepText(e.target.value)}
                    placeholder="e.g., Sauté onions until translucent…"
                    disabled={stepBusy}
                  />
                </Field>

                <div className="flex gap-2">
                  <Button type="submit" disabled={stepBusy || !newStepText.trim()}>
                    Add step
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setShowAddStep(false)} disabled={stepBusy}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
