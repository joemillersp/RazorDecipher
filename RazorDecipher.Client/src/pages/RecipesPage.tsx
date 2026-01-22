import { useEffect, useState } from "react";
import {
  getRecipes,
  createRecipe,
  getRecipe,
  updateRecipe,
  type RecipeListItem,
  type CreateRecipeRequest,
} from "../api/recipes";

import Card from "../components/Card";
import Button from "../components/Button";
import Input from "../components/Input";
import Field from "../components/Field";

function money(v: number) {
  return `$${v.toFixed(2)}`;
}

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<RecipeListItem[]>([]);
  const [recipesError, setRecipesError] = useState<string>("");

  const [createForm, setCreateForm] = useState<CreateRecipeRequest>({
    name: "",
    yieldQty: 4,
    yieldUnit: "portion",
    salePrice: null,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CreateRecipeRequest>({
    name: "",
    yieldQty: 1,
    yieldUnit: "portion",
    salePrice: null,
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

  useEffect(() => {
    loadRecipes();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Recipes</h2>
          <p className="text-sm text-slate-600">
            Create and edit recipes. Next we’ll attach ingredients and compute cost.
          </p>
        </div>
        <Button variant="secondary" onClick={loadRecipes}>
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
            await createRecipe(createForm);
            setCreateForm({ ...createForm, name: "" });
            await loadRecipes();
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

            <Field label="Sale price">
              <Input
                type="number"
                step="0.01"
                value={createForm.salePrice ?? ""}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    salePrice: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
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
                    <div className="text-sm text-slate-700">
                      Sale price: {r.salePrice == null ? "—" : money(r.salePrice)}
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
                        const full = await getRecipe(r.id);
                        setEditingId(r.id);
                        setEditForm({
                          name: full.name,
                          yieldQty: full.yieldQty,
                          yieldUnit: full.yieldUnit,
                          salePrice: full.salePrice,
                        });
                      }}
                    >
                      Edit
                    </Button>

                    {editingId === r.id && (
                      <Button variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {editingId === r.id && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setRecipesError("");
                      await updateRecipe(r.id, editForm);
                      setEditingId(null);
                      await loadRecipes();
                    }}
                    className="mt-4 space-y-4"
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
                          onChange={(e) => setEditForm({ ...editForm, yieldQty: Number(e.target.value) })}
                        />
                      </Field>

                      <Field label="Yield unit">
                        <Input
                          value={editForm.yieldUnit}
                          onChange={(e) => setEditForm({ ...editForm, yieldUnit: e.target.value })}
                        />
                      </Field>

                      <Field label="Sale price">
                        <Input
                          type="number"
                          step="0.01"
                          value={editForm.salePrice ?? ""}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              salePrice: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                      </Field>
                    </div>

                    <Button type="submit">Save changes</Button>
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
