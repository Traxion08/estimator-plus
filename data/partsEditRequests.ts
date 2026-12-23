import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";

export type PartsEditStatus = "pending" | "approved" | "rejected";

export type PartsEditRequest = {
  id: string;
  partId: string;
  partNumber: string;
  partDescription: string;
  fieldChanged: string;
  oldValue: string;
  newValue: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: string;
  status: PartsEditStatus;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
};

const STORAGE_KEY = "autobahn_parts_edit_requests_v1";

async function readLocal(): Promise<PartsEditRequest[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocal(items: PartsEditRequest[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export async function loadPartsEditRequests(): Promise<PartsEditRequest[]> {
  try {
    const { data, error } = await supabase
      .from("parts_edit_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      const mapped: PartsEditRequest[] = data.map((r: any) => ({
        id: String(r.id),
        partId: String(r.part_id || ""),
        partNumber: String(r.part_number || ""),
        partDescription: String(r.part_description || ""),
        fieldChanged: String(r.field_changed || "price"),
        oldValue: String(r.old_value ?? ""),
        newValue: String(r.new_value ?? ""),
        requestedById: String(r.requested_by_id || ""),
        requestedByName: String(r.requested_by_name || "Staff"),
        requestedByRole: String(r.requested_by_role || "user"),
        status:
          r.status === "approved" || r.status === "rejected"
            ? r.status
            : "pending",
        reviewedByName: r.reviewed_by_name || undefined,
        reviewedAt: r.reviewed_at || undefined,
        createdAt: r.created_at || new Date().toISOString(),
      }));
      await writeLocal(mapped);
      return mapped;
    }
  } catch {}
  return readLocal();
}

export async function submitPartsEditRequest(
  req: PartsEditRequest
): Promise<void> {
  const existing = await readLocal();
  await writeLocal([req, ...existing.filter((x) => x.id !== req.id)]);

  try {
    await supabase.from("parts_edit_requests").upsert({
      id: req.id,
      part_id: req.partId,
      part_number: req.partNumber,
      part_description: req.partDescription,
      field_changed: req.fieldChanged,
      old_value: req.oldValue,
      new_value: req.newValue,
      requested_by_id: req.requestedById,
      requested_by_name: req.requestedByName,
      requested_by_role: req.requestedByRole,
      status: req.status,
      reviewed_by_name: req.reviewedByName || null,
      reviewed_at: req.reviewedAt || null,
      created_at: req.createdAt,
    });
  } catch {}
}

export async function reviewPartsEditRequest(
  req: PartsEditRequest,
  status: "approved" | "rejected",
  reviewerName: string
): Promise<PartsEditRequest> {
  const updated: PartsEditRequest = {
    ...req,
    status,
    reviewedByName: reviewerName,
    reviewedAt: new Date().toISOString(),
  };
  await submitPartsEditRequest(updated);
  return updated;
}
