import { useEffect, useState } from "react";
import Card from "../components/Card";
import Button from "../components/Button";
import Field from "../components/Field";
import Input from "../components/Input";
import {
  createIngredient,
  getIngredients,
  updateIngredient,
  deleteIngredient,
  suggestDensity,
  type IngredientListItem,
  type UpsertIngredientRequest,
} from "../api/ingredients";

const emptyIngredient: UpsertIngredientRequest = {
  name: "",
  defaultUnit: "g",

  isGeneral: true,
  brand: null,

  densityMassValue: null,
  densityMassUnit: null,
  densityVolumeValue: null,
  densityVolumeUnit: null,
};

export default function IngredientsPage() {
  const [items, setItems] = useState<IngredientListItem[]>([]);
  const [error, setError] = useState("");

  const [form, setForm] = useState<UpsertIngredientRequest>(emptyIngredient);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<UpsertIngredientRequest>(emptyIngredient);

  const [suggestBusy, setSuggestBusy] = useState(false);

  async function load() {
    setError("");
    try {
      setItems(await getIngredients());
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    load();
  }, []);

  function sanitizeUpsert(x: UpsertIngredientRequest): UpsertIngredientRequest {
    // enforce your rule: if general, brand must be null
    return {
      ...x,
      name: x.name,
      defaultUnit: x.defaultUnit,
      brand: x.isGeneral ? null : (x.brand?.trim() || null),
      densityMassUnit: x.densityMassUnit?.trim() || null,
      densityVolumeUnit: x.densityVolumeUnit?.trim() || null,
    };
  }

  async function applyFirstSuggestionToForm(
    target: "create" | "edit",
    ingredientName: string,
    brand: string | null
  ) {
    setError("");
    setSuggestBusy(true);
    try {
      const res = await suggestDensity({
        ingredientName,
        brand,
        notes: null,
      });

      const s = res.suggestions?.[0];
      if (!s) throw new Error("No density suggestions returned.");

      const patch = {
        densityMassValue: s.massValue,
        densityMassUnit: s.massUnit,
        densityVolumeValue: s.volumeValue,
        densityVolumeUnit: s.volumeUnit,
      };

      if (target === "create") setForm((prev) => ({ ...prev, ...patch }));
      else setEditForm((prev) => ({ ...prev, ...patch }));
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setSuggestBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Ingredients</h2>
          <p className="text-sm text-slate-600">Your ingredient library (used by recipes).</p>
        </div>
        <Button variant="secondary" onClick={load}>
          Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* CREATE */}
      <Card title="Add ingredient">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              await createIngredient(sanitizeUpsert(form));
              setForm({ ...emptyIngredient, defaultUnit: form.defaultUnit }); // keep default unit sticky
              await load();
            } catch (e: any) {
              setError(String(e?.message ?? e));
            }
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Field>

            <Field label="Default unit (e.g. g, oz, lb)">
              <Input
                value={form.defaultUnit}
                onChange={(e) => setForm({ ...form, defaultUnit: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="General?">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isGeneral}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      isGeneral: e.target.checked,
                      brand: e.target.checked ? null : form.brand,
                    })
                  }
                />
                General ingredient (no brand)
              </label>
            </Field>

            {!form.isGeneral && (
              <Field label="Brand (optional)">
                <Input
                  value={form.brand ?? ""}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </Field>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold">Density (optional)</div>
                <div className="text-sm text-slate-600">
                  Needed only for weight ↔ volume conversions.
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                disabled={suggestBusy || !form.name.trim()}
                onClick={() => applyFirstSuggestionToForm("create", form.name, form.brand)}
              >
                {suggestBusy ? "Suggesting..." : "Suggest density"}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <Field label="Mass value">
                <Input
                  type="number"
                  step="0.001"
                  value={form.densityMassValue ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      densityMassValue: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>

              <Field label="Mass unit">
                <Input
                  value={form.densityMassUnit ?? ""}
                  onChange={(e) => setForm({ ...form, densityMassUnit: e.target.value })}
                />
              </Field>

              <Field label="Volume value">
                <Input
                  type="number"
                  step="0.001"
                  value={form.densityVolumeValue ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      densityVolumeValue: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>

              <Field label="Volume unit">
                <Input
                  value={form.densityVolumeUnit ?? ""}
                  onChange={(e) => setForm({ ...form, densityVolumeUnit: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <Button type="submit">Add ingredient</Button>
        </form>
      </Card>

      {/* LIST */}
      <Card title="My ingredients">
        {items.length === 0 ? (
          <p className="text-sm text-slate-600">No ingredients yet.</p>
        ) : (
          <div className="space-y-3">
            {items.map((i) => (
              <div key={i.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {i.name}
                      {!i.isGeneral && i.brand ? (
                        <span className="ml-2 text-sm font-normal text-slate-600">({i.brand})</span>
                      ) : null}
                    </div>

                    <div className="text-sm text-slate-700">Default Unit: {i.defaultUnit}</div>

                    {i.densityMassValue != null &&
                      i.densityMassUnit &&
                      i.densityVolumeValue != null &&
                      i.densityVolumeUnit && (
                        <div className="text-sm text-slate-700">
                          Density: {i.densityMassValue} {i.densityMassUnit} per {i.densityVolumeValue}{" "}
                          {i.densityVolumeUnit}
                        </div>
                      )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditingId(i.id);
                        setEditForm({
                          name: i.name,
                          defaultUnit: i.defaultUnit,
                          isGeneral: i.isGeneral,
                          brand: i.brand,

                          densityMassValue: i.densityMassValue,
                          densityMassUnit: i.densityMassUnit,
                          densityVolumeValue: i.densityVolumeValue,
                          densityVolumeUnit: i.densityVolumeUnit,
                        });
                      }}
                    >
                      Edit
                    </Button>

                    <Button
                      variant="danger"
                      onClick={async () => {
                        setError("");
                        try {
                          if (editingId === i.id) setEditingId(null);
                          await deleteIngredient(i.id);
                          setItems((prev) => prev.filter((x) => x.id !== i.id));
                        } catch (e: any) {
                          setError(String(e?.message ?? e));
                        }
                      }}
                    >
                      Delete
                    </Button>

                    {editingId === i.id && (
                      <Button variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {editingId === i.id && (
                  <form
                    className="mt-4 space-y-4"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setError("");
                      try {
                        await updateIngredient(i.id, sanitizeUpsert(editForm));
                        setEditingId(null);
                        await load();
                      } catch (e: any) {
                        setError(String(e?.message ?? e));
                      }
                    }}
                  >
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field label="Name">
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          required
                        />
                      </Field>

                      <Field label="Default unit">
                        <Input
                          value={editForm.defaultUnit}
                          onChange={(e) =>
                            setEditForm({ ...editForm, defaultUnit: e.target.value })
                          }
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field label="General?">
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={editForm.isGeneral}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                isGeneral: e.target.checked,
                                brand: e.target.checked ? null : editForm.brand,
                              })
                            }
                          />
                          General ingredient (no brand)
                        </label>
                      </Field>

                      {!editForm.isGeneral && (
                        <Field label="Brand (optional)">
                          <Input
                            value={editForm.brand ?? ""}
                            onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                          />
                        </Field>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold">Density (optional)</div>
                          <div className="text-sm text-slate-600">
                            Needed only for weight ↔ volume conversions.
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="secondary"
                          disabled={suggestBusy || !editForm.name.trim()}
                          onClick={() =>
                            applyFirstSuggestionToForm("edit", editForm.name, editForm.brand)
                          }
                        >
                          {suggestBusy ? "Suggesting..." : "Suggest density"}
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                        <Field label="Mass value">
                          <Input
                            type="number"
                            step="0.001"
                            value={editForm.densityMassValue ?? ""}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                densityMassValue: e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Field label="Mass unit">
                          <Input
                            value={editForm.densityMassUnit ?? ""}
                            onChange={(e) =>
                              setEditForm({ ...editForm, densityMassUnit: e.target.value })
                            }
                          />
                        </Field>

                        <Field label="Volume value">
                          <Input
                            type="number"
                            step="0.001"
                            value={editForm.densityVolumeValue ?? ""}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                densityVolumeValue: e.target.value === "" ? null : Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Field label="Volume unit">
                          <Input
                            value={editForm.densityVolumeUnit ?? ""}
                            onChange={(e) =>
                              setEditForm({ ...editForm, densityVolumeUnit: e.target.value })
                            }
                          />
                        </Field>
                      </div>
                    </div>

                    <Button type="submit">Save</Button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
