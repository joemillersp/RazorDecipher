import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Card from "../components/Card";
import Button from "../components/Button";
import Field from "../components/Field";
import Input from "../components/Input";

import {
  createIngredient,
  getIngredients,
  deleteIngredient,
  suggestDensity,
  type IngredientListItem,
  type UpsertIngredientRequest,
} from "../api/ingredients";
import { getUnits, type UnitDto } from "../api/units";

function labelUnit(u: UnitDto) {
  return `${u.name} (${u.abbreviation})`;
}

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

type SuggestMeta = {
  note: string | null;
  confidence: "high" | "medium" | "low" | null;
};

const emptySuggestMeta: SuggestMeta = { note: null, confidence: null };

export default function IngredientsPage() {
  const nav = useNavigate();

  const [items, setItems] = useState<IngredientListItem[]>([]);
  const [error, setError] = useState("");

  // Units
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

  const massUnits = useMemo(
    () => unitOptions.filter((u) => u.kind === "mass"),
    [unitOptions]
  );
  const volumeUnits = useMemo(
    () => unitOptions.filter((u) => u.kind === "volume"),
    [unitOptions]
  );

  const isMassAbbr = (abbr: string) => massUnits.some((u) => u.abbreviation === abbr);
  const isVolumeAbbr = (abbr: string) => volumeUnits.some((u) => u.abbreviation === abbr);

  // CREATE form
  const [form, setForm] = useState<UpsertIngredientRequest>(emptyIngredient);

  // Suggest density busy state + note
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [createSuggest, setCreateSuggest] = useState<SuggestMeta>(emptySuggestMeta);

  function resetCreateSuggest() {
    setCreateSuggest(emptySuggestMeta);
  }

  function sanitizeUpsert(x: UpsertIngredientRequest): UpsertIngredientRequest {
    return {
      ...x,
      name: x.name.trim(),
      defaultUnit: x.defaultUnit,

      isGeneral: x.isGeneral,
      brand: x.isGeneral ? null : (x.brand?.trim() || null),

      // volumeValue is always 1 if any density is set
      densityMassUnit: x.densityMassUnit?.trim() || null,
      densityVolumeUnit: x.densityVolumeUnit?.trim() || null,
      densityMassValue: x.densityMassValue,
      densityVolumeValue:
        x.densityVolumeUnit && x.densityMassUnit && x.densityMassValue != null ? 1 : x.densityVolumeValue,
    };
  }

  async function load() {
    setError("");
    try {
      setItems(await getIngredients());
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  }

  async function loadUnits() {
    setUnitsError("");
    try {
      const u = await getUnits();
      setUnits(u);

      // Ensure defaultUnit isn't blank
      setForm((prev) => ({ ...prev, defaultUnit: prev.defaultUnit || "g" }));
    } catch (e: any) {
      setUnitsError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    load();
    loadUnits();
  }, []);

  function applyDefaultUnitSnap(prev: UpsertIngredientRequest, nextDefaultUnit: string): UpsertIngredientRequest {
    // If default is mass, snap mass unit to it
    if (isMassAbbr(nextDefaultUnit)) {
      return {
        ...prev,
        defaultUnit: nextDefaultUnit,
        densityMassUnit: nextDefaultUnit,
      };
    }

    // If default is volume, snap volume unit to it AND force volumeValue=1
    if (isVolumeAbbr(nextDefaultUnit)) {
      return {
        ...prev,
        defaultUnit: nextDefaultUnit,
        densityVolumeUnit: nextDefaultUnit,
        densityVolumeValue: 1,
      };
    }

    // Otherwise just set it
    return { ...prev, defaultUnit: nextDefaultUnit };
  }

  async function applyFirstSuggestionToCreate(ingredientName: string, brand: string | null) {
    setError("");
    resetCreateSuggest();

    setSuggestBusy(true);
    try {
      const res = await suggestDensity({
        ingredientName,
        brand,
        notes: null,
        defaultUnitAbbreviation: form.defaultUnit,
      });

      const s = res.suggestions?.[0];
      if (!s) throw new Error("No density suggestions returned.");

      setForm((prev) => ({
        ...prev,
        densityMassValue: s.massValue,
        densityMassUnit: s.massUnit,
        densityVolumeValue: 1,
        densityVolumeUnit: s.volumeUnit,
      }));

      setCreateSuggest({
        note: s.note ?? null,
        confidence: s.confidence ?? null,
      });
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setSuggestBusy(false);
    }
  }

  const hasAnyDensity =
    form.densityMassValue != null || !!form.densityMassUnit || !!form.densityVolumeUnit;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Ingredients</h2>
          <p className="text-sm text-slate-600">Your ingredient library (used by recipes).</p>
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

      {/* CREATE */}
      <Card title="Add ingredient">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              await createIngredient(sanitizeUpsert(form));
              setForm((prev) => ({ ...emptyIngredient, defaultUnit: prev.defaultUnit }));
              resetCreateSuggest();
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
                onChange={(e) => {
                  resetCreateSuggest();
                  setForm({ ...form, name: e.target.value });
                }}
                required
                disabled={!unitsLoaded}
              />
            </Field>

            <Field label="Default unit">
              <select
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.defaultUnit}
                onChange={(e) => {
                  resetCreateSuggest();
                  setForm((prev) => applyDefaultUnitSnap(prev, e.target.value));
                }}
                disabled={!unitsLoaded}
                required
              >
                {!unitOptions.some((u) => u.abbreviation === form.defaultUnit) && (
                  <option value={form.defaultUnit}>{form.defaultUnit}</option>
                )}

                {unitOptions.map((u) => (
                  <option key={u.abbreviation} value={u.abbreviation}>
                    {labelUnit(u)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="General?">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isGeneral}
                  disabled={!unitsLoaded}
                  onChange={(e) => {
                    resetCreateSuggest();
                    setForm({
                      ...form,
                      isGeneral: e.target.checked,
                      brand: e.target.checked ? null : form.brand,
                    });
                  }}
                />
                General ingredient (no regular brand)
              </label>
            </Field>

            {!form.isGeneral && (
              <Field label="Brand (optional)">
                <Input
                  value={form.brand ?? ""}
                  disabled={!unitsLoaded}
                  onChange={(e) => {
                    resetCreateSuggest();
                    setForm({ ...form, brand: e.target.value });
                  }}
                />
              </Field>
            )}
          </div>

          {/* Density block, but visually tighter + less verbose */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold">Density (optional)</div>
                <div className="text-sm text-slate-600">Only for weight ↔ volume conversions.</div>
              </div>

              <Button
                type="button"
                variant="secondary"
                disabled={!unitsLoaded || suggestBusy || !form.name.trim()}
                onClick={() => applyFirstSuggestionToCreate(form.name, form.brand)}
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
                  disabled={!unitsLoaded}
                  onChange={(e) => {
                    resetCreateSuggest();
                    setForm({
                      ...form,
                      densityMassValue: e.target.value === "" ? null : Number(e.target.value),
                    });
                  }}
                />
              </Field>

              <Field label="Mass unit">
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={form.densityMassUnit ?? ""}
                  disabled={!unitsLoaded}
                  onChange={(e) => {
                    resetCreateSuggest();
                    setForm({ ...form, densityMassUnit: e.target.value || null });
                  }}
                >
                  <option value="">—</option>
                  {massUnits.map((u) => (
                    <option key={u.abbreviation} value={u.abbreviation}>
                      {labelUnit(u)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Volume value">
                <Input value={1} disabled />
              </Field>

              <Field label="Volume unit">
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={form.densityVolumeUnit ?? ""}
                  disabled={!unitsLoaded}
                  onChange={(e) => {
                    resetCreateSuggest();
                    setForm({
                      ...form,
                      densityVolumeUnit: e.target.value || null,
                      densityVolumeValue: 1,
                    });
                  }}
                >
                  <option value="">—</option>
                  {volumeUnits.map((u) => (
                    <option key={u.abbreviation} value={u.abbreviation}>
                      {labelUnit(u)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {createSuggest.note && (
              <div className="text-sm text-slate-600">
                <span className="font-medium">AI note</span>
                {createSuggest.confidence ? ` (${createSuggest.confidence})` : ""}: {createSuggest.note}
              </div>
            )}
          </div>

          <Button type="submit" disabled={!unitsLoaded}>
            Add ingredient
          </Button>
        </form>
      </Card>

      {/* LIST */}
      <Card
        title="My ingredients"
        right={
          <div className="text-sm text-slate-600">
            {items.length} total
          </div>
        }
      >
        {items.length === 0 ? (
          <p className="text-sm text-slate-600">No ingredients yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="border-b border-slate-200 py-2 pr-3">Name</th>
                  <th className="border-b border-slate-200 py-2 pr-3">Default</th>
                  <th className="border-b border-slate-200 py-2 pr-3">Density</th>
                  <th className="border-b border-slate-200 py-2 pr-3">Used</th>
                  <th className="border-b border-slate-200 py-2 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="text-sm">
                {items.map((i) => {
                  const used = i.recipesCount ?? 0;

                  const density =
                    i.densityMassValue != null && i.densityMassUnit && i.densityVolumeUnit
                      ? `${i.densityMassValue} ${i.densityMassUnit} / 1 ${i.densityVolumeUnit}`
                      : "—";

                  const name = !i.isGeneral && i.brand ? `${i.name} (${i.brand})` : i.name;

                  return (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="border-b border-slate-100 py-2 pr-3 font-medium text-slate-900">
                        {name}
                      </td>

                      <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">
                        {i.defaultUnit}
                      </td>

                      <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">
                        {density}
                      </td>

                      <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">
                        {used === 0 ? "—" : `${used} recipe${used === 1 ? "" : "s"}`}
                      </td>

                      <td className="border-b border-slate-100 py-2 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="secondary"
                            disabled={!unitsLoaded}
                            onClick={() => nav(`/ingredients/${i.id}`)}
                          >
                            Edit
                          </Button>

                          <Button
                            variant="danger"
                            disabled={!unitsLoaded || used > 0}
                            onClick={async () => {
                              setError("");
                              try {
                                await deleteIngredient(i.id);
                                setItems((prev) => prev.filter((x) => x.id !== i.id));
                              } catch (e: any) {
                                setError(String(e?.message ?? e));
                              }
                            }}
                          >
                            {used > 0
                              ? `In Use `
                              : "Delete"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* small helper text */}
            <div className="mt-2 text-xs text-slate-500">
              Tip: Ingredients used by recipes can’t be deleted.
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}