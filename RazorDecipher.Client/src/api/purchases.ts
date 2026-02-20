import { apiGet, apiPost, apiPut, apiDelete } from "./http";

// --------------------
// DTOs (match backend)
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
// Purchases endpoints
// --------------------

export function getPurchases() {
  return apiGet<PurchaseListItem[]>("/api/purchases");
}

export function createPurchase(req: CreatePurchaseRequest) {
  // Backend returns { id: Guid } (C# anonymous object). ASP.NET serializes as "id".
  return apiPost<{ id: string }>("/api/purchases", req);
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

export function addPurchaseLine(purchaseId: string, req: AddPurchaseLineRequest) {
  return apiPost<{ id: string }>(`/api/purchases/${purchaseId}/lines`, req);
}

export function updatePurchaseLine(
  purchaseId: string,
  lineId: string,
  req: UpdatePurchaseLineRequest
) {
  return apiPut(`/api/purchases/${purchaseId}/lines/${lineId}`, req);
}

export function deletePurchaseLine(purchaseId: string, lineId: string) {
  return apiDelete(`/api/purchases/${purchaseId}/lines/${lineId}`);
}
