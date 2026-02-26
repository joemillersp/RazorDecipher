import { apiGet, apiPost, apiPut, apiDelete } from "./http";

// --------------------
// Existing DTOs
// --------------------

export type PurchaseListItem = {
  id: string;
  purchasedAtUtc: string;
  vendorName: string | null;
  referenceNumber: string | null;
  updatedUtc: string;
  lineCount: number;
  total: number;
};

export type PurchaseLineDto = {
  id: string;
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  lineTotal: number;
  packSizeText: string | null;
  updatedUtc: string;
};

export type PurchaseDetail = {
  id: string;
  purchasedAtUtc: string;
  vendorName: string | null;
  referenceNumber: string | null;
  notes: string | null;
  createdUtc: string;
  updatedUtc: string;
  lines: PurchaseLineDto[];
};

export type CreatePurchaseRequest = {
  purchasedAtUtc: string; // ISO string
  vendorName: string | null;
  referenceNumber: string | null;
  notes: string | null;
};

export type UpdatePurchaseRequest = {
  purchasedAtUtc: string; // ISO string
  vendorName: string | null;
  referenceNumber: string | null;
  notes: string | null;
};

export type AddPurchaseLineRequest = {
  ingredientId: string;
  quantity: number;
  unit: string;
  lineTotal: number;
  packSizeText: string | null;
};

export type UpdatePurchaseLineRequest = {
  ingredientId: string;
  quantity: number;
  unit: string;
  lineTotal: number;
  packSizeText: string | null;
};

// --------------------
// NEW: Receipt upload + parse DTOs (match backend)
// --------------------

export type PurchaseParseLineDraft = {
  description: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  lineTotal: number | null;
};

export type PurchaseParseDraft = {
  vendorName: string | null;
  purchasedAtUtc: string | null; // backend is DateTime?; comes back as ISO string or null
  referenceNumber: string | null;
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  lines: PurchaseParseLineDraft[];
  notes: string | null;
};

export type PurchaseUploadParseResponse = {
  uploadId: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  draft: PurchaseParseDraft;
};

export type QuickCreateIngredientRequest = {
  name: string;
  defaultUnit: string;
  isGeneral: boolean;
  brand: string | null;
};

export type PurchaseConfirmLine = {
  description: string;
  ingredientId: string | null;
  createIngredient: QuickCreateIngredientRequest | null;
  quantity: number;
  unit: string;
  lineTotal: number;
  packSizeText: string | null;
};

export type PurchaseConfirmRequest = {
  uploadId: string;
  purchasedAtUtc: string; // ISO string
  vendorName: string | null;
  referenceNumber: string | null;
  notes: string | null;
  lines: PurchaseConfirmLine[];
};

export type PurchaseConfirmResponse = {
  purchaseId: string;
};

// --------------------
// Purchases endpoints
// --------------------

export function getPurchases() {
  return apiGet<PurchaseListItem[]>("/api/purchases");
}

export async function createPurchase(req: CreatePurchaseRequest) {
  // Your controller returns `new { Id = id }`. Depending on JSON settings, it may serialize as { id } or { Id }.
  const res = await apiPost<any>("/api/purchases", req);
  const id = res?.id ?? res?.Id;
  return { id } as { id: string };
}

export function getPurchase(id: string) {
  return apiGet<PurchaseDetail>(`/api/purchases/${id}`);
}

export function updatePurchase(id: string, req: UpdatePurchaseRequest) {
  return apiPut(`/api/purchases/${id}`, req);
}

export function deletePurchase(id: string) {
  return apiDelete(`/api/purchases/${id}`);
}

// --------------------
// Purchase lines endpoints
// --------------------

export async function addPurchaseLine(purchaseId: string, req: AddPurchaseLineRequest) {
  const res = await apiPost<any>(`/api/purchases/${purchaseId}/lines`, req);
  const id = res?.id ?? res?.Id;
  return { id } as { id: string };
}

export function updatePurchaseLine(purchaseId: string, lineId: string, req: UpdatePurchaseLineRequest) {
  return apiPut(`/api/purchases/${purchaseId}/lines/${lineId}`, req);
}

export function deletePurchaseLine(purchaseId: string, lineId: string) {
  return apiDelete(`/api/purchases/${purchaseId}/lines/${lineId}`);
}

// --------------------
// NEW: Upload + Confirm endpoints
// --------------------

export async function uploadPurchaseReceipt(file: File, locale: string | null = "US") {
  const fd = new FormData();
  // IMPORTANT: must match PurchaseUploadRequest property names: File + Locale
  fd.append("File", file);
  if (locale) fd.append("Locale", locale);

  const res = await fetch("/api/purchases/upload", {
    method: "POST",
    credentials: "include",
    body: fd,
    headers: {
      accept: "application/json",
    },
  });

  const text = await res.text();

  if (!res.ok) {
    // backend returns BadRequest(ex.Message) as plain text
    throw new Error(text || `Upload failed (${res.status})`);
  }

  return JSON.parse(text) as PurchaseUploadParseResponse;
}

export function confirmPurchase(req: PurchaseConfirmRequest) {
  return apiPost<PurchaseConfirmResponse>("/api/purchases/confirm", req);
}

// --------------------
// Shared paging DTO
// --------------------
export type PagedResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

// --------------------
// NEW: paged purchases
// --------------------
export async function getPurchasesPaged(params?: {
  q?: string | null;
  page?: number;
  pageSize?: number;
  sort?: string | null;
  dir?: "asc" | "desc" | string | null;
}) {
  const q = params?.q?.trim() || "";
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 25;
  const sort = (params?.sort ?? "purchasedAtUtc")?.toString();
  const dir = (params?.dir ?? "desc")?.toString();

  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  sp.set("page", String(page));
  sp.set("pageSize", String(pageSize));
  if (sort) sp.set("sort", sort);
  if (dir) sp.set("dir", dir);

  return apiGet<PagedResult<PurchaseListItem>>(`/api/purchases/paged?${sp.toString()}`);
}