import { errorMessage } from "../../api/errors";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/Card";
import Button from "../../components/Button";
import Field from "../../components/Field";
import Input from "../../components/Input";
import { createRecipe, type CreateRecipeRequest } from "../../api/recipes";
import { getUnits, type UnitDto } from "../../api/units";
import { useEffect } from "react";

function labelUnit(u: UnitDto) {
  return `${u.name} (${u.abbreviation})`;
}

export default function RecipeNewPage() {
  const nav = useNavigate();
  const [error, setError] = useState("");

  const [units, setUnits] = useState<UnitDto[]>([]);
  const unitOptions = [...units].sort((a, b) => {
    const ak = a.kind.localeCompare(b.kind);
    if (ak !== 0) return ak;
    return a.name.localeCompare(b.name);
  });
  const unitsLoaded = unitOptions.length > 0;

  const [form, setForm] = useState<CreateRecipeRequest>({
    name: "",
    yieldQty: 4,
    yieldUnit: "portion",
  });

  useEffect(() => {
    (async () => {
      try {
        setUnits(await getUnits());
      } catch {
        // ignore
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">New recipe</h2>
          <p className="text-sm text-slate-600">Create the recipe, then add ingredients + steps.</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card title="Recipe details">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const res = await createRecipe(form);
              // Accept either JSON property casing.
              const newId = res?.id ?? res?.Id;
              if (!newId) throw new Error("Create recipe did not return an id.");
              nav(`/recipes/${newId}`);
            } catch (e) {
              setError(errorMessage(e));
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
                step="0.001"
                value={form.yieldQty}
                onChange={(e) => setForm({ ...form, yieldQty: Number(e.target.value) })}
                disabled={!unitsLoaded}
              />
            </Field>

            <Field label="Yield unit">
              <select
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.yieldUnit}
                onChange={(e) => setForm({ ...form, yieldUnit: e.target.value })}
                disabled={!unitsLoaded}
                required
              >
                {!unitOptions.some((u) => u.abbreviation === form.yieldUnit) && (
                  <option value={form.yieldUnit}>{form.yieldUnit}</option>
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
            Create recipe
          </Button>
        </form>
      </Card>
    </div>
  );
}
