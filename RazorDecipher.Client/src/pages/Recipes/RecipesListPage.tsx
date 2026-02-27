import { errorMessage } from "../../api/errors";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getRecipes, type RecipeListItem } from "../../api/recipes";
import Card from "../../components/Card";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Field from "../../components/Field";

export default function RecipesListPage() {
  const nav = useNavigate();
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [error, setError] = useState<string>("");
  const [q, setQ] = useState("");

  useEffect(() => {
    let active = true;
    getRecipes()
      .then((items) => {
        if (active) setRecipes(items);
      })
      .catch((error: unknown) => {
        if (active) setError(errorMessage(error));
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return recipes;
    return recipes.filter((r) => r.name.toLowerCase().includes(needle));
  }, [q, recipes]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Recipes</h2>
          <p className="text-sm text-slate-600">Browse and manage your recipe repository.</p>
        </div>

        <div className="flex gap-2">
          <Button onClick={() => nav("/recipes/new")}>New recipe</Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card>
        <div className="max-w-xl">
          <Field label="Search">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Chili" />
          </Field>
        </div>
      </Card>

      <Card
        title="My recipes"
        right={<div className="text-sm text-slate-500">{filtered.length} item{filtered.length === 1 ? "" : "s"}</div>}
      >
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-600">No recipes found.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => nav(`/recipes/${r.id}`)}
                className={[
                  "w-full rounded-xl border border-slate-200 p-4 text-left",
                  "cursor-pointer transition",
                  "hover:border-slate-300 hover:bg-slate-100",
                  "hover:shadow-sm active:scale-[0.99]",
                  "focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-2 focus:ring-offset-slate-50",
                ].join(" ")}
              >
                <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-sm text-slate-700">
                      Yield: {r.yieldQty} {r.yieldUnit}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    Updated: {new Date(r.updatedUtc).toLocaleString()}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
