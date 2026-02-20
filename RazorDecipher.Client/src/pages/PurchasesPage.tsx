import { useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import Button from "../components/Button";
import Field from "../components/Field";
import Input from "../components/Input";
import { getIngredients, type IngredientListItem } from "../api/ingredients";
import { getUnits, type UnitDto } from "../api/units";
import {
  addPurchaseLine,
  createPurchase,
  deletePurchase,
  deletePurchaseLine,
  getPurchase,
  getPurchases,
  updatePurchase,
  updatePurchaseLine,
  type AddPurchaseLineRequest,
  type CreatePurchaseRequest,
  type PurchaseDetail,
  type PurchaseListItem,
  type UpdatePurchaseLineRequest,
  type UpdatePurchaseRequest,
} from "../api/purchases";

function labelUnit(u: UnitDto) {
  return `${u.name} (${u.abbreviation})`;
}

function toIsoUtcFromDateInput(dateStr: string) {
  // dateStr: "YYYY-MM-DD"
  // Interpret as local midnight then convert to ISO (UTC).
  const [y, m, d] = dateStr.split("-").map((x) => Number(x));
  const localMidnight = new Date(y, (m ?? 1) - 1, d ?? 1, 0, 0, 0, 0);
  return localMidnight.toISOString();
}

function isoToDateInput(isoUtc: string) {
  // Convert ISO UTC to local date input string
  const dt = new Date(isoUtc);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function money(x: number) {
  // avoid Intl complexity; simple formatting
  return `$${x.toFixed(2)}`;
}

type PurchaseHeaderForm = {
  purchasedDate: string; // YYYY-MM-DD
  vendorName: string;
  referenceNumber: string;
  notes: string;
};

const emptyHeaderForm = (): PurchaseHeaderForm => ({
  purchasedDate: isoToDateInput(new Date().toISOString()),
  vendorName: "",
  referenceNumber: "",
  notes: "",
});

type LineForm = {
  ingredientId: string;
  quantity: string; // keep as string for input
  unit: string;
  lineTotal: string;
  packSizeText: string;
};

const emptyLineForm = (): LineForm => ({
  ingredientId: "",
  quantity: "",
  unit: "g",
  lineTotal: "",
  packSizeText: "",
});

export default function PurchasesPage() {
  const [error, setError] = useState("");

  // Purchases list + selection
  const [items, setItems] = useState<PurchaseListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PurchaseDetail | null>(null);

  // Units + Ingredients for dropdowns
  const [units, setUnits] = useState<UnitDto[]>([]);
  const [unitsError, setUnitsError] = useState<string>("");
  const [ingredients, setIngredients] = useState<IngredientListItem[]>([]);
  const [ingredientsError, setIngredientsError] = useState<string>("");

  const unitOptions = useMemo(() => {
    const sorted = [...units].sort((a, b) => {
      const ak = a.kind.localeCompare(b.kind);
      if (ak !== 0) return ak;
      return a.name.localeCompare(b.name);
    });
    return sorted;
  }, [units]);

  const unitsLoaded = unitOptions.length > 0;

  const ingredientOptions = useMemo(() => {
    return [...ingredients].sort((a, b) => a.name.localeCompare(b.name));
  }, [ingredients]);

  // Create purchase header form
  const [createHeader, setCreateHeader] = useState<PurchaseHeaderForm>(emptyHeaderForm());

  // Edit purchase header form
  const [editHeader, setEditHeader] = useState<PurchaseHeaderForm>(emptyHeaderForm());
  const [editingHeader, setEditingHeader] = useState(false);

  // Add line form
  const [lineForm, setLineForm] = useState<LineForm>(emptyLineForm());

  // Edit line state
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [editLineForm, setEditLineForm] = useState<LineForm>(emptyLineForm());

  async function loadPurchases() {
    setError("");
    try {
      const list = await getPurchases();
      setItems(list);

      // keep selection if possible
      if (selectedId) {
        const stillExists = list.some((p) => p.id === selectedId);
        if (!stillExists) {
          setSelectedId(null);
          setSelected(null);
        }
      }
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  }

  async function loadPurchaseDetail(id: string) {
    setError("");
    try {
      const p = await getPurchase(id);
      setSelected(p);
      setSelectedId(id);

      // preload edit header form from server
      setEditHeader({
        purchasedDate: isoToDateInput(p.purchasedAtUtc),
        vendorName: p.vendorName ?? "",
        referenceNumber: p.referenceNumber ?? "",
        notes: p.notes ?? "",
      });
      setEditingHeader(false);

      // reset line edit state on selection change
      setEditingLineId(null);
      setEditLineForm(emptyLineForm());
      setLineForm((prev) => ({
        ...emptyLineForm(),
        unit: prev.unit || "g",
      }));
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  }

  async function loadUnits() {
    setUnitsError("");
    try {
      const u = await getUnits();
      setUnits(u);
    } catch (e: any) {
      setUnitsError(String(e?.message ?? e));
    }
  }

  async function loadIngredients() {
    setIngredientsError("");
    try {
      const list = await getIngredients();
      setIngredients(list);
    } catch (e: any) {
      setIngredientsError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    loadPurchases();
    loadUnits();
    loadIngredients();
  }, []);

  const selectedTotal = useMemo(() => {
    if (!selected) return 0;
    return selected.lines.reduce((sum, l) => sum + (l.lineTotal ?? 0), 0);
  }, [selected]);

  function sanitizeCreatePurchase(x: PurchaseHeaderForm): CreatePurchaseRequest {
    return {
      purchasedAtUtc: toIsoUtcFromDateInput(x.purchasedDate),
      vendorName: x.vendorName.trim() || null,
      referenceNumber: x.referenceNumber.trim() || null,
      notes: x.notes.trim() || null,
    };
  }

  function sanitizeUpdatePurchase(x: PurchaseHeaderForm): UpdatePurchaseRequest {
    return sanitizeCreatePurchase(x);
  }

  function sanitizeAddLine(x: LineForm): AddPurchaseLineRequest {
    return {
      ingredientId: x.ingredientId,
      quantity: Number(x.quantity),
      unit: x.unit.trim(),
      lineTotal: Number(x.lineTotal),
      packSizeText: x.packSizeText.trim() || null,
    };
  }

  function sanitizeUpdateLine(x: LineForm): UpdatePurchaseLineRequest {
    return sanitizeAddLine(x);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Purchases</h2>
          <p className="text-sm text-slate-600">
            Track what you buy to compute ingredient costs.
          </p>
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

      {ingredientsError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          Ingredients error: {ingredientsError}
        </div>
      )}

      {/* CREATE PURCHASE */}
      <Card title="Add purchase">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const res = await createPurchase(sanitizeCreatePurchase(createHeader));
              setCreateHeader(emptyHeaderForm());
              await loadPurchases();

              // auto-open the new purchase
              if (res?.id) {
                await loadPurchaseDetail(res.id);
              }
            } catch (e: any) {
              setError(String(e?.message ?? e));
            }
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Purchase date">
              <Input
                type="date"
                value={createHeader.purchasedDate}
                onChange={(e) => setCreateHeader({ ...createHeader, purchasedDate: e.target.value })}
                required
              />
            </Field>

            <Field label="Vendor (optional)">
              <Input
                value={createHeader.vendorName}
                onChange={(e) => setCreateHeader({ ...createHeader, vendorName: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Reference # (optional)">
              <Input
                value={createHeader.referenceNumber}
                onChange={(e) =>
                  setCreateHeader({ ...createHeader, referenceNumber: e.target.value })
                }
              />
            </Field>

            <Field label="Notes (optional)">
              <Input
                value={createHeader.notes}
                onChange={(e) => setCreateHeader({ ...createHeader, notes: e.target.value })}
              />
            </Field>
          </div>

          <Button type="submit">Create purchase</Button>
        </form>
      </Card>

      {/* LIST + DETAIL */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="My purchases">
          {items.length === 0 ? (
            <p className="text-sm text-slate-600">No purchases yet.</p>
          ) : (
            <div className="space-y-3">
              {items.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-xl border p-4 ${
                    selectedId === p.id ? "border-slate-400" : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1">
                      <div className="font-semibold">
                        {p.vendorName?.trim() ? p.vendorName : "(No vendor)"}
                      </div>
                      <div className="text-sm text-slate-700">
                        Date: {isoToDateInput(p.purchasedAtUtc)}
                      </div>
                      {p.referenceNumber ? (
                        <div className="text-sm text-slate-700">Ref: {p.referenceNumber}</div>
                      ) : null}
                      <div className="text-sm text-slate-700">
                        Lines: {p.lineCount} · Total: {money(p.total ?? 0)}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          await loadPurchaseDetail(p.id);
                        }}
                      >
                        Open
                      </Button>

                      <Button
                        variant="danger"
                        onClick={async () => {
                          setError("");
                          try {
                            const isOpen = selectedId === p.id;
                            await deletePurchase(p.id);
                            if (isOpen) {
                              setSelectedId(null);
                              setSelected(null);
                            }
                            await loadPurchases();
                          } catch (e: any) {
                            setError(String(e?.message ?? e));
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Purchase detail">
          {!selectedId || !selected ? (
            <p className="text-sm text-slate-600">Select a purchase to view and add lines.</p>
          ) : (
            <div className="space-y-4">
              {/* Header view/edit */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">
                      {selected.vendorName?.trim() ? selected.vendorName : "(No vendor)"}
                    </div>
                    <div className="text-sm text-slate-700">
                      Date: {isoToDateInput(selected.purchasedAtUtc)}
                    </div>
                    {selected.referenceNumber ? (
                      <div className="text-sm text-slate-700">Ref: {selected.referenceNumber}</div>
                    ) : null}
                    <div className="text-sm text-slate-700">Total: {money(selectedTotal)}</div>
                  </div>

                  <div className="flex gap-2">
                    {!editingHeader ? (
                      <Button variant="secondary" onClick={() => setEditingHeader(true)}>
                        Edit header
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            setError("");
                            try {
                              await updatePurchase(selectedId, sanitizeUpdatePurchase(editHeader));
                              await loadPurchaseDetail(selectedId);
                            } catch (e: any) {
                              setError(String(e?.message ?? e));
                            } finally {
                              setEditingHeader(false);
                            }
                          }}
                        >
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            // reset from selected
                            setEditHeader({
                              purchasedDate: isoToDateInput(selected.purchasedAtUtc),
                              vendorName: selected.vendorName ?? "",
                              referenceNumber: selected.referenceNumber ?? "",
                              notes: selected.notes ?? "",
                            });
                            setEditingHeader(false);
                          }}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {editingHeader && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Purchase date">
                      <Input
                        type="date"
                        value={editHeader.purchasedDate}
                        onChange={(e) =>
                          setEditHeader({ ...editHeader, purchasedDate: e.target.value })
                        }
                        required
                      />
                    </Field>

                    <Field label="Vendor (optional)">
                      <Input
                        value={editHeader.vendorName}
                        onChange={(e) => setEditHeader({ ...editHeader, vendorName: e.target.value })}
                      />
                    </Field>

                    <Field label="Reference # (optional)">
                      <Input
                        value={editHeader.referenceNumber}
                        onChange={(e) =>
                          setEditHeader({ ...editHeader, referenceNumber: e.target.value })
                        }
                      />
                    </Field>

                    <Field label="Notes (optional)">
                      <Input
                        value={editHeader.notes}
                        onChange={(e) => setEditHeader({ ...editHeader, notes: e.target.value })}
                      />
                    </Field>
                  </div>
                )}
              </div>

              {/* Add line */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="font-semibold">Add line</div>

                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    try {
                      const req = sanitizeAddLine(lineForm);
                      await addPurchaseLine(selectedId, req);
                      setLineForm((prev) => ({ ...emptyLineForm(), unit: prev.unit || "g" }));
                      await loadPurchaseDetail(selectedId);
                    } catch (e: any) {
                      setError(String(e?.message ?? e));
                    }
                  }}
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Ingredient">
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        value={lineForm.ingredientId}
                        onChange={(e) => setLineForm({ ...lineForm, ingredientId: e.target.value })}
                        required
                      >
                        <option value="">Select…</option>
                        {ingredientOptions.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Unit">
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        value={lineForm.unit}
                        onChange={(e) => setLineForm({ ...lineForm, unit: e.target.value })}
                        disabled={!unitsLoaded}
                        required
                      >
                        {!unitOptions.some((u) => u.abbreviation === lineForm.unit) && (
                          <option value={lineForm.unit}>{lineForm.unit}</option>
                        )}
                        {unitOptions.map((u) => (
                          <option key={u.abbreviation} value={u.abbreviation}>
                            {labelUnit(u)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <Field label="Quantity">
                      <Input
                        type="number"
                        step="0.001"
                        value={lineForm.quantity}
                        onChange={(e) => setLineForm({ ...lineForm, quantity: e.target.value })}
                        required
                      />
                    </Field>

                    <Field label="Line total ($)">
                      <Input
                        type="number"
                        step="0.01"
                        value={lineForm.lineTotal}
                        onChange={(e) => setLineForm({ ...lineForm, lineTotal: e.target.value })}
                        required
                      />
                    </Field>

                    <Field label="Pack Size">
                      <Input
                        value={lineForm.packSizeText}
                        onChange={(e) =>
                          setLineForm({ ...lineForm, packSizeText: e.target.value })
                        }
                      />
                    </Field>

                    <div className="flex items-end">
                      <Button type="submit" disabled={!unitsLoaded}>
                        Add line
                      </Button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Lines list */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">Lines</div>
                  <div className="text-sm text-slate-600">{selected.lines.length} total</div>
                </div>

                {selected.lines.length === 0 ? (
                  <p className="text-sm text-slate-600">No lines yet.</p>
                ) : (
                  <div className="space-y-3">
                    {selected.lines.map((l) => (
                      <div key={l.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-1">
                            <div className="font-semibold">{l.ingredientName}</div>
                            <div className="text-sm text-slate-700">
                              {l.quantity} {l.unit} · {money(l.lineTotal)}
                            </div>
                            {l.packSizeText ? (
                              <div className="text-sm text-slate-700">Pack: {l.packSizeText}</div>
                            ) : null}
                          </div>

                          <div className="flex gap-2">
                            <Button
                              variant="secondary"
                              disabled={!unitsLoaded}
                              onClick={() => {
                                setEditingLineId(l.id);
                                setEditLineForm({
                                  ingredientId: l.ingredientId,
                                  quantity: String(l.quantity),
                                  unit: l.unit,
                                  lineTotal: String(l.lineTotal),
                                  packSizeText: l.packSizeText ?? "",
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
                                  if (editingLineId === l.id) {
                                    setEditingLineId(null);
                                    setEditLineForm(emptyLineForm());
                                  }
                                  await deletePurchaseLine(selectedId, l.id);
                                  await loadPurchaseDetail(selectedId);
                                } catch (e: any) {
                                  setError(String(e?.message ?? e));
                                }
                              }}
                            >
                              Delete
                            </Button>

                            {editingLineId === l.id && (
                              <Button
                                variant="ghost"
                                onClick={() => {
                                  setEditingLineId(null);
                                  setEditLineForm(emptyLineForm());
                                }}
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>

                        {editingLineId === l.id && (
                          <form
                            className="mt-4 space-y-4"
                            onSubmit={async (e) => {
                              e.preventDefault();
                              setError("");
                              try {
                                const req = sanitizeUpdateLine(editLineForm);
                                await updatePurchaseLine(selectedId, l.id, req);
                                setEditingLineId(null);
                                setEditLineForm(emptyLineForm());
                                await loadPurchaseDetail(selectedId);
                              } catch (e: any) {
                                setError(String(e?.message ?? e));
                              }
                            }}
                          >
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              <Field label="Ingredient">
                                <select
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                  value={editLineForm.ingredientId}
                                  onChange={(e) =>
                                    setEditLineForm({ ...editLineForm, ingredientId: e.target.value })
                                  }
                                  required
                                >
                                  <option value="">Select…</option>
                                  {ingredientOptions.map((i) => (
                                    <option key={i.id} value={i.id}>
                                      {i.name}
                                    </option>
                                  ))}
                                </select>
                              </Field>

                              <Field label="Unit">
                                <select
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                  value={editLineForm.unit}
                                  onChange={(e) =>
                                    setEditLineForm({ ...editLineForm, unit: e.target.value })
                                  }
                                  disabled={!unitsLoaded}
                                  required
                                >
                                  {!unitOptions.some((u) => u.abbreviation === editLineForm.unit) && (
                                    <option value={editLineForm.unit}>{editLineForm.unit}</option>
                                  )}
                                  {unitOptions.map((u) => (
                                    <option key={u.abbreviation} value={u.abbreviation}>
                                      {labelUnit(u)}
                                    </option>
                                  ))}
                                </select>
                              </Field>
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                              <Field label="Quantity">
                                <Input
                                  type="number"
                                  step="0.001"
                                  value={editLineForm.quantity}
                                  onChange={(e) =>
                                    setEditLineForm({ ...editLineForm, quantity: e.target.value })
                                  }
                                  required
                                />
                              </Field>

                              <Field label="Line total ($)">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={editLineForm.lineTotal}
                                  onChange={(e) =>
                                    setEditLineForm({ ...editLineForm, lineTotal: e.target.value })
                                  }
                                  required
                                />
                              </Field>

                              <Field label="Pack size text (optional)">
                                <Input
                                  value={editLineForm.packSizeText}
                                  onChange={(e) =>
                                    setEditLineForm({ ...editLineForm, packSizeText: e.target.value })
                                  }
                                />
                              </Field>

                              <div className="flex items-end">
                                <Button type="submit" disabled={!unitsLoaded}>
                                  Save
                                </Button>
                              </div>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
