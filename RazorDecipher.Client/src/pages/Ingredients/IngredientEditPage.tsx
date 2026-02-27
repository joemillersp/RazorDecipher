import { errorMessage } from "../../api/errors";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Card from "../../components/Card";
import Button from "../../components/Button";
import Field from "../../components/Field";
import Input from "../../components/Input";

import {
  getIngredients,
  updateIngredient,
  type IngredientListItem,
  type UpsertIngredientRequest,
} from "../../api/ingredients";
import { getUnits, type UnitDto } from "../../api/units";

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

export default function IngredientEditPage() {
  const nav = useNavigate();
  const { id } = useParams<{ id: string }>();
  const ingredientId = id!;

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [item, setItem] = useState<IngredientListItem | null>(null);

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

  const [form, setForm] = useState<UpsertIngredientRequest>(emptyIngredient);

  function sanitizeUpsert(x: UpsertIngredientRequest): UpsertIngredientRequest {
    return {
      ...x,
      name: x.name.trim(),
      defaultUnit: x.defaultUnit,

      isGeneral: x.isGeneral,
      brand: x.isGeneral ? null : (x.brand?.trim() || null),

      densityMassUnit: x.densityMassUnit?.trim() || null,
      densityVolumeUnit: x.densityVolumeUnit?.trim() || null,
      densityMassValue: x.densityMassValue,
      densityVolumeValue:
        x.densityVolumeUnit && x.densityMassUnit && x.densityMassValue != null ? 1 : x.densityVolumeValue,
    };
  }

  function applyDefaultUnitSnap(prev: UpsertIngredientRequest, nextDefaultUnit: string): UpsertIngredientRequest {
    if (isMassAbbr(nextDefaultUnit)) {
      return { ...prev, defaultUnit: nextDefaultUnit, densityMassUnit: nextDefaultUnit };
    }
    if (isVolumeAbbr(nextDefaultUnit)) {
      return { ...prev, defaultUnit: nextDefaultUnit, densityVolumeUnit: nextDefaultUnit, densityVolumeValue: 1 };
    }
    return { ...prev, defaultUnit: nextDefaultUnit };
  }

  async function loadUnits() {
    setUnitsError("");
    try {
      setUnits(await getUnits());
    } catch (e) {
      setUnitsError(errorMessage(e));
    }
  }

  async function loadIngredient() {
    setError("");
    try {
      const all = await getIngredients();
      const found = all.find((x) => x.id === ingredientId);
      if (!found) throw new Error("Ingredient not found.");

      setItem(found);
      setForm({
        name: found.name,
        defaultUnit: found.defaultUnit,
        isGeneral: found.isGeneral,
        brand: found.brand,

        densityMassValue: found.densityMassValue,
        densityMassUnit: found.densityMassUnit,
        densityVolumeValue: 1,
        densityVolumeUnit: found.densityVolumeUnit,
      });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  useEffect(() => {
    loadUnits();
    loadIngredient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingredientId]);

  const used = item?.recipesCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Edit ingredient</h2>
          <p className="text-sm text-slate-600">
            {item ? item.name : "Loading…"}
            {used > 0 ? ` • Used in ${used} recipe${used === 1 ? "" : "s"}` : ""}
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => nav("/ingredients")}>
            Back
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              await loadUnits();
              await loadIngredient();
            }}
          >
            Refresh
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

      <Card title={item ? item.name : "Ingredient"}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setBusy(true);
            try {
              await updateIngredient(ingredientId, sanitizeUpsert(form));
              await loadIngredient();
              nav("/ingredients");
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                disabled={!unitsLoaded || busy}
              />
            </Field>

            <Field label="Default unit">
              <select
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.defaultUnit}
                onChange={(e) => setForm((prev) => applyDefaultUnitSnap(prev, e.target.value))}
                disabled={!unitsLoaded || busy}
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
                  disabled={!unitsLoaded || busy}
                  onChange={(e) => {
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
                  disabled={!unitsLoaded || busy}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </Field>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div>
              <div className="font-semibold">Density (optional)</div>
              <div className="text-sm text-slate-600">Only for weight ↔ volume conversions.</div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <Field label="Mass value">
                <Input
                  type="number"
                  step="0.001"
                  value={form.densityMassValue ?? ""}
                  disabled={!unitsLoaded || busy}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      densityMassValue: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>

              <Field label="Mass unit">
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={form.densityMassUnit ?? ""}
                  disabled={!unitsLoaded || busy}
                  onChange={(e) => setForm({ ...form, densityMassUnit: e.target.value || null })}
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
                  disabled={!unitsLoaded || busy}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      densityVolumeUnit: e.target.value || null,
                      densityVolumeValue: 1,
                    })
                  }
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
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={!unitsLoaded || busy}>
              {busy ? "Saving…" : "Save"}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => nav("/ingredients")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}