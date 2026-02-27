import { errorMessage } from "../../api/errors";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Card from "../../components/Card";
import Button from "../../components/Button";
import Field from "../../components/Field";
import Input from "../../components/Input";

import {
  createPurchase,
  deletePurchase,
  getPurchasesPaged,
  type CreatePurchaseRequest,
  type PurchaseListItem,
  type PagedResult,
} from "../../api/purchases";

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

function formatDateShort(isoUtc: string) {
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}

function money(x: number) {
  const v = Number.isFinite(x) ? x : 0;
  return `$${v.toFixed(2)}`;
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

type SortKey =
  | "purchasedAtUtc"
  | "updatedUtc"
  | "vendorName"
  | "referenceNumber"
  | "linesCount"
  | "total";
type SortDir = "asc" | "desc";

export default function PurchasesListPage() {
  const nav = useNavigate();

  const [error, setError] = useState("");

  // CREATE form (manual)
  const [createHeader, setCreateHeader] = useState<PurchaseHeaderForm>(emptyHeaderForm());

  function sanitizeCreatePurchase(x: PurchaseHeaderForm): CreatePurchaseRequest {
    return {
      purchasedAtUtc: toIsoUtcFromDateInput(x.purchasedDate),
      vendorName: x.vendorName.trim() || null,
      referenceNumber: x.referenceNumber.trim() || null,
      notes: x.notes.trim() || null,
    };
  }

  // ---- LIST (paged) ----
  const [paged, setPaged] = useState<PagedResult<PurchaseListItem> | null>(null);
  const [listBusy, setListBusy] = useState(false);

  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [sort, setSort] = useState<SortKey>("purchasedAtUtc");
  const [dir, setDir] = useState<SortDir>("desc");

  function toggleSort(next: SortKey) {
    if (sort === next) {
      setDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSort(next);

      // sensible defaults
      if (next === "vendorName" || next === "referenceNumber") setDir("asc");
      else setDir("desc");
    }
    setPage(1);
  }

  function sortIcon(col: SortKey) {
    if (sort !== col) return "↕";
    return dir === "asc" ? "↑" : "↓";
  }

  async function loadList(opts?: { page?: number; q?: string; sort?: SortKey; dir?: SortDir; pageSize?: number }) {
    setError("");
    setListBusy(true);
    try {
      const res = await getPurchasesPaged({
        q: opts?.q ?? q,
        page: opts?.page ?? page,
        pageSize: opts?.pageSize ?? pageSize,
        sort: opts?.sort ?? sort,
        dir: opts?.dir ?? dir,
      });
      setPaged(res);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setListBusy(false);
    }
  }

  // initial list load + reload on sort/page/pageSize
  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, sort, dir]);

  // debounced search
  useEffect(() => {
    const t = window.setTimeout(() => {
      setPage(1);
      loadList({ page: 1, q });
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Purchases</h2>
          <p className="text-sm text-slate-600">Track what you buy to compute ingredient costs.</p>
        </div>

        <Button variant="secondary" onClick={() => nav("/purchases/upload")}>
          Upload receipt
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* CREATE */}
      <Card title="Add purchase (manual)">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const res = await createPurchase(sanitizeCreatePurchase(createHeader));
              setCreateHeader(emptyHeaderForm());
              await loadList({ page: 1 }); // refresh list
              if (res?.id) nav(`/purchases/${res.id}`);
            } catch (e) {
              setError(errorMessage(e));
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
                onChange={(e) => setCreateHeader({ ...createHeader, referenceNumber: e.target.value })}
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

      {/* LIST */}
      <Card
        title="My purchases"
        right={
          <div className="flex items-center gap-3">
            <div className="w-64">
              <Input
                value={q}
                placeholder="Search vendor, ref, notes…"
                onChange={(e) => setQ(e.target.value)}
                disabled={listBusy}
              />
            </div>

            <select
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              disabled={listBusy}
              aria-label="Page size"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}/page
                </option>
              ))}
            </select>

            <div className="text-sm text-slate-600">{paged ? `${paged.total} total` : "—"}</div>
          </div>
        }
      >
        {!paged || paged.items.length === 0 ? (
          <p className="text-sm text-slate-600">{listBusy ? "Loading…" : "No purchases found."}</p>
        ) : (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="border-b border-slate-200 py-2 pr-3">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("vendorName")}
                      >
                        Vendor <span className="text-slate-400">{sortIcon("vendorName")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 pr-3">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("purchasedAtUtc")}
                      >
                        Date <span className="text-slate-400">{sortIcon("purchasedAtUtc")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 pr-3">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("referenceNumber")}
                      >
                        Ref <span className="text-slate-400">{sortIcon("referenceNumber")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 pr-3 text-right">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("linesCount")}
                      >
                        Lines <span className="text-slate-400">{sortIcon("linesCount")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 pr-3 text-right">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("total")}
                      >
                        Total <span className="text-slate-400">{sortIcon("total")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 pr-3">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 hover:text-slate-700"
                        onClick={() => toggleSort("updatedUtc")}
                      >
                        Updated <span className="text-slate-400">{sortIcon("updatedUtc")}</span>
                      </button>
                    </th>

                    <th className="border-b border-slate-200 py-2 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="text-sm">
                  {paged.items.map((p) => {
                    const vendor = p.vendorName?.trim() ? p.vendorName : "(No vendor)";
                    const ref = p.referenceNumber?.trim() ? p.referenceNumber : "—";
                    const lines = p.lineCount ?? 0;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="border-b border-slate-100 py-2 pr-3 font-medium text-slate-900">
                          {vendor}
                        </td>

                        <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">
                          {formatDateShort(p.purchasedAtUtc)}
                        </td>

                        <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">{ref}</td>

                        <td className="border-b border-slate-100 py-2 pr-3 text-right text-slate-700">
                          {lines === 0 ? "—" : lines}
                        </td>

                        <td className="border-b border-slate-100 py-2 pr-3 text-right text-slate-700">
                          {money(p.total ?? 0)}
                        </td>

                        <td className="border-b border-slate-100 py-2 pr-3 text-slate-700">
                          {formatDateShort(p.updatedUtc)}
                        </td>

                        <td className="border-b border-slate-100 py-2 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button variant="secondary" onClick={() => nav(`/purchases/${p.id}`)}>
                              Open
                            </Button>

                            <Button
                              variant="danger"
                              onClick={async () => {
                                setError("");
                                try {
                                  await deletePurchase(p.id);
                                  await loadList(); // reload page (keeps paging correct)
                                } catch (e) {
                                  setError(errorMessage(e));
                                }
                              }}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between text-sm">
              <div className="text-slate-600">
                Page {paged.page} of {paged.totalPages}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  type="button"
                  disabled={listBusy || paged.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>

                <Button
                  variant="secondary"
                  type="button"
                  disabled={listBusy || paged.page >= paged.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}