// ==============================================================================
// STOCK / ASSET MANAGEMENT – Backend CRUD Layer
// ==============================================================================
// Follows the same pattern as data/store.ts:
//   • Supabase-first with localStorage/AsyncStorage fallback
//   • snake_case ↔ camelCase mapping between DB and app types
//   • Silent try/catch on network calls for offline resilience
// ==============================================================================

import { Platform } from "react-native";
import { supabase } from "../lib/supabase";

// ---------------------- TYPES ----------------------

export const PART_BRAND_OPTIONS = [
  "Mahindra Genuine",
  "Minda",
  "Bosch",
  "3M",
  "Hella",
  "Uno Minda",
  "Philips",
  "Pioneer",
  "Garware",
  "Aftermarket",
] as const;

export function parseBrandFromText(text?: string | null): string {
  if (!text) return "";
  const match = text.match(/\[BRAND:([^\]]+)\]/i);
  return match ? match[1].trim() : "";
}

export function stripBrandTag(text?: string | null): string {
  if (!text) return "";
  return text.replace(/\s*\[BRAND:[^\]]+\]\s*/gi, " ").trim();
}

export function attachBrandTag(text: string | undefined, brand: string | undefined): string {
  const clean = stripBrandTag(text);
  const b = (brand || "").trim();
  if (!b) return clean;
  return clean ? `${clean} [BRAND:${b}]` : `[BRAND:${b}]`;
}

export type Asset = {
  id: string;
  name: string;
  code: string;
  category: string;
  brand?: string;
  segment?: string; // "Passenger" | "Commercial" | "EV" | "X-MART" | etc.
  description?: string;
  locationId?: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type Location = {
  id: string;
  name: string;
  branchId: string;
  address?: string;
  createdAt?: string;
};

export type TransactionType = "IN" | "OUT" | "ADJUST";

export type StockTransaction = {
  id: string;
  assetId: string;
  type: TransactionType;
  quantity: number;
  reference?: string;
  notes?: string;
  performedBy: string;
  performedAt?: string;
  // Denormalized helpers (populated at read-time, not stored)
  assetName?: string;
  assetCode?: string;
};

// ---------------------- STORAGE HELPERS ----------------------

const ASSETS_KEY = "autobahn-assets-v1";
const LOCATIONS_KEY = "autobahn-locations-v1";
const TRANSACTIONS_KEY = "autobahn-transactions-v1";

async function readStored(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  }
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  return AsyncStorage.getItem(key);
}

async function writeStored(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    return;
  }
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  await AsyncStorage.setItem(key, value);
}

async function readList<T>(key: string): Promise<T[]> {
  const value = await readStored(key);
  return value ? (JSON.parse(value) as T[]) : [];
}

// ---------------------- ASSETS ----------------------

export async function loadAssets(): Promise<Asset[]> {
  try {
    const { data, error } = await supabase
      .from("assets")
      .select("*")
      .order("name", { ascending: true });

    if (!error && Array.isArray(data)) {
      const mapped: Asset[] = data.map((a: any) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        category: a.category || "General",
        segment: a.segment || undefined,
        description: a.description || "",
        locationId: a.location_id || undefined,
        quantity: Number(a.quantity) || 0,
        unitPrice: Number(a.unit_price) || 0,
        gstPercent: Number(a.gst_percent) || 18,
        active: a.active !== false,
        createdAt: a.created_at,
        updatedAt: a.updated_at,
      }));
      await writeStored(ASSETS_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const stored = await readList<Asset>(ASSETS_KEY);
  if (stored && stored.length > 0) return stored;
  await writeStored(ASSETS_KEY, JSON.stringify([]));
  return [];
}

export async function saveAsset(asset: Asset): Promise<void> {
  const current = await loadAssets();
  const index = current.findIndex((item) => item.id === asset.id);
  if (index >= 0) current[index] = asset;
  else current.push(asset);
  await writeStored(ASSETS_KEY, JSON.stringify(current));

  try {
    await supabase.from("assets").upsert({
      id: asset.id,
      name: asset.name,
      code: asset.code,
      category: asset.category,
      segment: asset.segment || null,
      description: asset.description || "",
      location_id: asset.locationId || null,
      quantity: asset.quantity,
      unit_price: asset.unitPrice,
      gst_percent: asset.gstPercent || 18,
      active: asset.active !== false,
      updated_at: new Date().toISOString(),
    });
  } catch {}
}

export const addAsset = async (a: Asset) => {
  await saveAsset(a);
};

export async function updateAsset(asset: Asset): Promise<void> {
  await saveAsset(asset);
}

export async function deleteAsset(id: string): Promise<void> {
  const current = await loadAssets();
  const filtered = current.filter((item) => item.id !== id);
  await writeStored(ASSETS_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("assets").delete().eq("id", id);
  } catch {}
}

// ---------------------- LOCATIONS ----------------------

export async function loadLocations(): Promise<Location[]> {
  try {
    const { data, error } = await supabase
      .from("locations")
      .select("*")
      .order("name", { ascending: true });

    if (!error && Array.isArray(data)) {
      const mapped: Location[] = data.map((l: any) => ({
        id: l.id,
        name: l.name,
        branchId: l.branch_id,
        address: l.address || "",
        createdAt: l.created_at,
      }));
      await writeStored(LOCATIONS_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const stored = await readList<Location>(LOCATIONS_KEY);
  if (stored && stored.length > 0) return stored;
  await writeStored(LOCATIONS_KEY, JSON.stringify([]));
  return [];
}

export async function saveLocation(location: Location): Promise<void> {
  const current = await loadLocations();
  const index = current.findIndex((item) => item.id === location.id);
  if (index >= 0) current[index] = location;
  else current.push(location);
  await writeStored(LOCATIONS_KEY, JSON.stringify(current));

  try {
    await supabase.from("locations").upsert({
      id: location.id,
      name: location.name,
      branch_id: location.branchId,
      address: location.address || "",
    });
  } catch {}
}

export const addLocation = async (l: Location) => {
  await saveLocation(l);
};

export async function updateLocation(location: Location): Promise<void> {
  await saveLocation(location);
}

export async function deleteLocation(id: string): Promise<void> {
  const current = await loadLocations();
  const filtered = current.filter((item) => item.id !== id);
  await writeStored(LOCATIONS_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("locations").delete().eq("id", id);
  } catch {}
}

// ---------------------- TRANSACTIONS ----------------------

export async function loadTransactions(): Promise<StockTransaction[]> {
  try {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("performed_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mapped: StockTransaction[] = data.map((t: any) => ({
        id: t.id,
        assetId: t.asset_id,
        type: t.type as TransactionType,
        quantity: Number(t.quantity) || 0,
        reference: t.reference || "",
        notes: t.notes || "",
        performedBy: t.performed_by,
        performedAt: t.performed_at,
      }));
      await writeStored(TRANSACTIONS_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const stored = await readList<StockTransaction>(TRANSACTIONS_KEY);
  if (stored && stored.length > 0) return stored;
  await writeStored(TRANSACTIONS_KEY, JSON.stringify([]));
  return [];
}

/**
 * Record a stock movement (IN / OUT / ADJUST).
 * Also updates the related asset's quantity in a single call.
 */
export async function recordTransaction(tx: StockTransaction): Promise<void> {
  // 1. Persist the transaction
  const records = await loadTransactions();
  const updated = [tx, ...records.filter((item) => item.id !== tx.id)];
  await writeStored(TRANSACTIONS_KEY, JSON.stringify(updated));

  try {
    await supabase.from("transactions").upsert({
      id: tx.id,
      asset_id: tx.assetId,
      type: tx.type,
      quantity: tx.quantity,
      reference: tx.reference || "",
      notes: tx.notes || "",
      performed_by: tx.performedBy,
      performed_at: tx.performedAt || new Date().toISOString(),
    });
  } catch {}

  // 2. Adjust the parent asset's quantity
  try {
    const assets = await loadAssets();
    const asset = assets.find((a) => a.id === tx.assetId);
    if (asset) {
      let newQty = asset.quantity;
      if (tx.type === "IN") newQty += tx.quantity;
      else if (tx.type === "OUT") newQty = Math.max(0, newQty - tx.quantity);
      else if (tx.type === "ADJUST") newQty = tx.quantity; // absolute set

      await saveAsset({ ...asset, quantity: newQty });
    }
  } catch {}
}

export async function deleteTransaction(id: string): Promise<void> {
  const records = await loadTransactions();
  const filtered = records.filter((item) => item.id !== id);
  await writeStored(TRANSACTIONS_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("transactions").delete().eq("id", id);
  } catch {}
}

// ---------------------- HELPERS ----------------------

/** Enrich transactions with asset name/code for display purposes. */
export async function loadTransactionsWithAssetInfo(): Promise<StockTransaction[]> {
  const [txns, assets] = await Promise.all([loadTransactions(), loadAssets()]);
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  return txns.map((tx) => {
    const asset = assetMap.get(tx.assetId);
    return {
      ...tx,
      assetName: asset?.name || "Unknown Asset",
      assetCode: asset?.code || "—",
    };
  });
}

/** Quick KPI summary for dashboards. */
export async function getAssetSummary(): Promise<{
  totalAssets: number;
  totalValue: number;
  lowStockCount: number;
  segmentBreakdown: Record<string, number>;
}> {
  const assets = await loadAssets();
  const active = assets.filter((a) => a.active);

  const totalValue = active.reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
  const lowStockCount = active.filter((a) => a.quantity > 0 && a.quantity <= 5).length;

  const segmentBreakdown: Record<string, number> = {};
  for (const a of active) {
    const seg = a.segment || "Uncategorized";
    segmentBreakdown[seg] = (segmentBreakdown[seg] || 0) + 1;
  }

  return {
    totalAssets: active.length,
    totalValue,
    lowStockCount,
    segmentBreakdown,
  };
}

/** Generate a unique ID for new records. */
export function generateId(prefix: string = "ast"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
