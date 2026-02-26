import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Card from "../../components/Card";
import Button from "../../components/Button";
import Field from "../../components/Field";
import Input from "../../components/Input";

import { getIngredients, type IngredientListItem } from "../../api/ingredients";
import { getUnits, type UnitDto } from "../../api/units";

import {
  confirmPurchase,
  uploadPurchaseReceipt,
  type PurchaseConfirmLine,
  type PurchaseConfirmRequest,
  type PurchaseParseDraft,
  type PurchaseUploadParseResponse,
} from "../../api/purchases";

function labelUnit(u: UnitDto) {
  return `${u.name} (${u.abbreviation})`;
}

function toIsoUtcFromDateInput(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map((x) => Number(x));
  const localMidnight = new Date(y, (m ?? 1) - 1, d ?? 1, 0, 0, 0, 0);
  return localMidnight.toISOString();
}

function isoToDateInput(isoUtc: string) {
  const dt = new Date(isoUtc);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function money(x: number) {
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

// --------- Upload UI state ---------
type ParsedLineState = {
  description: string;
  quantity: number;
  unit: string;
  lineTotal: number;
  packSizeText: string;

  mode: "match" | "create" | "skip";
  ingredientId: string; // when match
  createDefaultUnit: string; // when create
  createIsGeneral: boolean;
  createBrand: string;
};

function coerceNumber(x: number | null | undefined, fallback: number) {
  return typeof x === "number" && Number.isFinite(x) ? x : fallback;
}

function coerceString(x: string | null | undefined, fallback: string) {
  return (x ?? "").trim() || fallback;
}

export default function PurchaseUploadPage() {
  const nav = useNavigate();

  const [error, setError] = useState("");

  // Units + Ingredients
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

  // Upload
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadLocale, setUploadLocale] = useState("US");

  const [parsed, setParsed] = useState<PurchaseUploadParseResponse | null>(null);
  const [parsedHeader, setParsedHeader] = useState<PurchaseHeaderForm>(emptyHeaderForm());
  const [parsedLines, setParsedLines] = useState<ParsedLineState[]>([]);

  async function loadUnits() {
    setUnitsError("");
    try {
      setUnits(await getUnits());
    } catch (e: any) {
      setUnitsError(String(e?.message ?? e));
    }
  }

  async function loadIngredients() {
    setIngredientsError("");
    try {
      setIngredients(await getIngredients());
    } catch (e: any) {
      setIngredientsError(String(e?.message ?? e));
    }
  }

  useEffect(() => {
    loadUnits();
    loadIngredients();
  }, []);

  function buildParsedUiState(draft: PurchaseParseDraft) {
    const purchasedIso = draft.purchasedAtUtc ?? new Date().toISOString();

    setParsedHeader({
      purchasedDate: isoToDateInput(purchasedIso),
      vendorName: draft.vendorName ?? "",
      referenceNumber: draft.referenceNumber ?? "",
      notes: draft.notes ?? "",
    });

    const defaultUnit = (u: string | null) => {
      const abbr = (u ?? "").trim();
      if (!abbr) return "g";
      const ok = unitOptions.some((x) => x.abbreviation === abbr);
      return ok ? abbr : "g";
    };

    const lines = (draft.lines ?? []).map((l): ParsedLineState => {
      const desc = (l.description ?? "").trim();
      return {
        description: desc,
        quantity: coerceNumber(l.quantity, 1),
        unit: coerceString(l.unit, "ea"),
        lineTotal: coerceNumber(l.lineTotal, 0),
        packSizeText: "",

        mode: "match",
        ingredientId: "",
        createDefaultUnit: defaultUnit(l.unit),
        createIsGeneral: true,
        createBrand: "",
      };
    });

    setParsedLines(lines);
  }

  async function doUploadAndParse() {
    if (!uploadFile) return;

    setError("");
    setUploadBusy(true);
    try {
      const res = await uploadPurchaseReceipt(uploadFile, uploadLocale || "US");
      setParsed(res);
      buildParsedUiState(res.draft);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setUploadBusy(false);
    }
  }

  async function doConfirmParsed() {
    if (!parsed) return;

    setError("");
    try {
      const lines: PurchaseConfirmLine[] = parsedLines
        .filter((l) => l.mode !== "skip")
        .map((l) => {
          const qty = Number.isFinite(l.quantity) ? l.quantity : 1;
          const unit = (l.unit ?? "").trim() || "ea";
          const total = Number.isFinite(l.lineTotal) ? l.lineTotal : 0;

          if (l.mode === "create") {
            return {
              description: l.description,
              ingredientId: null,
              createIngredient: {
                name: l.description,
                defaultUnit: l.createDefaultUnit || "g",
                isGeneral: l.createIsGeneral,
                brand: l.createIsGeneral ? null : (l.createBrand.trim() || null),
              },
              quantity: qty,
              unit,
              lineTotal: total,
              packSizeText: l.packSizeText.trim() || null,
            };
          }

          return {
            description: l.description,
            ingredientId: l.ingredientId || null,
            createIngredient: null,
            quantity: qty,
            unit,
            lineTotal: total,
            packSizeText: l.packSizeText.trim() || null,
          };
        });

      const missing = lines.some((l) => !l.createIngredient && !l.ingredientId);
      if (missing) throw new Error("One or more lines are set to Match but have no ingredient selected.");

      const req: PurchaseConfirmRequest = {
        uploadId: parsed.uploadId,
        purchasedAtUtc: toIsoUtcFromDateInput(parsedHeader.purchasedDate),
        vendorName: parsedHeader.vendorName.trim() || null,
        referenceNumber: parsedHeader.referenceNumber.trim() || null,
        notes: parsedHeader.notes.trim() || null,
        lines,
      };

      const res = await confirmPurchase(req);
      nav(`/purchases/${res.purchaseId}`);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    }
  }

  const parsedTotal = useMemo(() => {
    return parsedLines
      .filter((l) => l.mode !== "skip")
      .reduce((sum, l) => sum + (l.lineTotal ?? 0), 0);
  }, [parsedLines]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Upload receipt</h2>
          <p className="text-sm text-slate-600">Upload → parse → map lines → confirm.</p>
        </div>

        <Button variant="secondary" onClick={() => nav("/purchases")}>
          Back to list
        </Button>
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

      <Card title="Upload + parse">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="File (pdf or image)">
              <div className="space-y-2">
                <input
                  id="receipt-upload"
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  disabled={uploadBusy}
                  className="sr-only"
                />

                <label
                  htmlFor="receipt-upload"
                  className={
                    "inline-flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm transition " +
                    (uploadBusy
                      ? "cursor-not-allowed opacity-60"
                      : "hover:border-slate-400 hover:bg-slate-50")
                  }
                >
                  <span className="truncate">
                    {uploadFile ? uploadFile.name : "Choose file…"}
                  </span>
                  <span className="ml-3 shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600">
                    Browse
                  </span>
                </label>

                <div className="min-h-4 text-xs text-slate-500">
                  {uploadFile ? `${Math.round(uploadFile.size / 1024)} KB` : "\u00A0"}
                </div>
              </div>
            </Field>

            <Field label="Locale">
              <Input
                value={uploadLocale}
                onChange={(e) => setUploadLocale(e.target.value)}
                disabled={uploadBusy}
                placeholder="US"
              />
            </Field>

            <div className="flex items-start md:pt-6.5">
              <Button type="button" onClick={doUploadAndParse} disabled={!uploadFile || uploadBusy}>
                {uploadBusy ? "Uploading…" : "Upload + parse"}
              </Button>
            </div>
          </div>

          {parsed && (
            <div className="rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="text-sm text-slate-600">
                Parsed: <span className="font-medium">{parsed.originalFileName}</span> ·{" "}
                {Math.round(parsed.sizeBytes / 1024)} KB
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Purchase date">
                  <Input
                    type="date"
                    value={parsedHeader.purchasedDate}
                    onChange={(e) =>
                      setParsedHeader({ ...parsedHeader, purchasedDate: e.target.value })
                    }
                    required
                  />
                </Field>

                <Field label="Vendor">
                  <Input
                    value={parsedHeader.vendorName}
                    onChange={(e) => setParsedHeader({ ...parsedHeader, vendorName: e.target.value })}
                  />
                </Field>

                <Field label="Reference #">
                  <Input
                    value={parsedHeader.referenceNumber}
                    onChange={(e) =>
                      setParsedHeader({ ...parsedHeader, referenceNumber: e.target.value })
                    }
                  />
                </Field>

                <Field label="Notes">
                  <Input
                    value={parsedHeader.notes}
                    onChange={(e) => setParsedHeader({ ...parsedHeader, notes: e.target.value })}
                  />
                </Field>
              </div>

              <div className="flex items-center justify-between text-sm text-slate-700">
                <div>Lines: {parsedLines.length}</div>
                <div>Total (kept lines): {money(parsedTotal)}</div>
              </div>

              <div className="space-y-3">
                <div className="font-semibold">Lines (map to ingredients)</div>

                {parsedLines.length === 0 ? (
                  <div className="text-sm text-slate-600">No parsed lines.</div>
                ) : (
                  <div className="space-y-3">
                    {parsedLines.map((l, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-3">
                        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-1">
                            <div className="font-semibold">{l.description || "(blank)"}</div>
                            <div className="text-sm text-slate-700">
                              {l.quantity} {l.unit} · {money(l.lineTotal)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                              value={l.mode}
                              onChange={(e) => {
                                const mode = e.target.value as ParsedLineState["mode"];
                                setParsedLines((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, mode } : x))
                                );
                              }}
                            >
                              <option value="match">Match ingredient</option>
                              <option value="create">Create ingredient</option>
                              <option value="skip">Skip</option>
                            </select>
                          </div>
                        </div>

                        {l.mode === "match" && (
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Field label="Ingredient">
                              <select
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                value={l.ingredientId}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedLines((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, ingredientId: v } : x))
                                  );
                                }}
                                required
                              >
                                <option value="">Select…</option>
                                {ingredientOptions.map((ing) => (
                                  <option key={ing.id} value={ing.id}>
                                    {ing.name}
                                  </option>
                                ))}
                              </select>
                            </Field>

                            <Field label="Pack size text (optional)">
                              <Input
                                value={l.packSizeText}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedLines((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, packSizeText: v } : x))
                                  );
                                }}
                                placeholder="e.g., 16 oz, 1 lb bag"
                              />
                            </Field>
                          </div>
                        )}

                        {l.mode === "create" && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              <Field label="Default unit for new ingredient">
                                <select
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                  value={l.createDefaultUnit}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setParsedLines((prev) =>
                                      prev.map((x, i) =>
                                        i === idx ? { ...x, createDefaultUnit: v } : x
                                      )
                                    );
                                  }}
                                  disabled={!unitsLoaded}
                                >
                                  {unitOptions.map((u) => (
                                    <option key={u.abbreviation} value={u.abbreviation}>
                                      {labelUnit(u)}
                                    </option>
                                  ))}
                                </select>
                              </Field>

                              <Field label="Pack size text (optional)">
                                <Input
                                  value={l.packSizeText}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setParsedLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, packSizeText: v } : x))
                                    );
                                  }}
                                  placeholder="e.g., 16 oz, 1 lb bag"
                                />
                              </Field>
                            </div>

                            <Field label="General?">
                              <label className="flex items-center gap-2 text-sm text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={l.createIsGeneral}
                                  onChange={(e) => {
                                    const v = e.target.checked;
                                    setParsedLines((prev) =>
                                      prev.map((x, i) =>
                                        i === idx
                                          ? {
                                            ...x,
                                            createIsGeneral: v,
                                            createBrand: v ? "" : x.createBrand,
                                          }
                                          : x
                                      )
                                    );
                                  }}
                                />
                                General ingredient (no regular brand)
                              </label>
                            </Field>

                            {!l.createIsGeneral && (
                              <Field label="Brand (optional)">
                                <Input
                                  value={l.createBrand}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setParsedLines((prev) =>
                                      prev.map((x, i) => (i === idx ? { ...x, createBrand: v } : x))
                                    );
                                  }}
                                />
                              </Field>
                            )}
                          </div>
                        )}

                        {l.mode !== "skip" && (
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <Field label="Quantity">
                              <Input
                                type="number"
                                step="0.001"
                                value={String(l.quantity)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  setParsedLines((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, quantity: v } : x))
                                  );
                                }}
                              />
                            </Field>

                            <Field label="Unit (raw)">
                              <Input
                                value={l.unit}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setParsedLines((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, unit: v } : x))
                                  );
                                }}
                              />
                            </Field>

                            <Field label="Line total ($)">
                              <Input
                                type="number"
                                step="0.01"
                                value={String(l.lineTotal)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  setParsedLines((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, lineTotal: v } : x))
                                  );
                                }}
                              />
                            </Field>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setParsed(null);
                    setParsedLines([]);
                    setUploadFile(null);
                    setParsedHeader(emptyHeaderForm());
                  }}
                >
                  Clear
                </Button>

                <Button type="button" onClick={doConfirmParsed} disabled={!unitsLoaded}>
                  Confirm → Create purchase
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}