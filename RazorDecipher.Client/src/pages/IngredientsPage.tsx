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
  type IngredientListItem,
  type UpsertIngredientRequest,
} from "../api/ingredients";

export default function IngredientsPage() {
  const [items, setItems] = useState<IngredientListItem[]>([]);
  const [error, setError] = useState("");

  const [form, setForm] = useState<UpsertIngredientRequest>({
    name: "",
    defaultUnit: "g",
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<UpsertIngredientRequest>(form);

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

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Ingredients</h2>
          <p className="text-sm text-slate-600">
            Your ingredient library (used by recipes).
          </p>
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

      <Card title="Add ingredient">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              await createIngredient(form);
              setForm({ ...form, name: "" });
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

          <Button type="submit">Add ingredient</Button>
        </form>
      </Card>

      <Card title="My ingredients">
        {items.length === 0 ? (
          <p className="text-sm text-slate-600">No ingredients yet.</p>
        ) : (
          <div className="space-y-3">
            {items.map((i) => (
              <div key={i.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <div className="font-semibold">{i.name}</div>
                    <div className="text-sm text-slate-700">
                      Default Unit: {i.defaultUnit}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditingId(i.id);
                        setEditForm({ name: i.name, defaultUnit: i.defaultUnit });
                      }}
                    >
                      Edit
                    </Button>

                    <Button
                      variant="danger" // if you don't have this variant, use "ghost" or "secondary"
                      onClick={async () => {
                        setError("");
                        try {
                          // if currently editing this item, close editor
                          if (editingId === i.id) setEditingId(null);

                          await deleteIngredient(i.id);
                          // optimistic-ish refresh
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
                        await updateIngredient(i.id, editForm);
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
                          onChange={(e) =>
                            setEditForm({ ...editForm, name: e.target.value })
                          }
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
