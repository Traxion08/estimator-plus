import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";

export type JobCardStatus = "open" | "pending_billing" | "billed";

export type JobCardItem = {
  accessoryId: string | number;
  accessoryName: string;
  code?: string;
  quantity: number;
  installed: boolean;
  installedAt?: string;
  installedBy?: string;
};

export type JobCard = {
  id: string;
  enquiryId: string;
  customerName: string;
  phone: string;
  vehicleName: string;
  vinNumber?: string;
  branchName: string;
  createdByName: string;
  items: JobCardItem[];
  status: JobCardStatus;
  createdAt: string;
  finalizedAt?: string;
  finalizedBy?: string;
  billNumber?: string;
  billedAt?: string;
  billedBy?: string;
};

const STORAGE_KEY = "autobahn_job_cards_v1";

async function readLocal(): Promise<JobCard[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocal(items: JobCard[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export async function loadJobCards(): Promise<JobCard[]> {
  try {
    const { data, error } = await supabase
      .from("job_cards")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      const mapped: JobCard[] = data.map((r: any) => ({
        id: String(r.id),
        enquiryId: String(r.enquiry_id || ""),
        customerName: String(r.customer_name || ""),
        phone: String(r.phone || ""),
        vehicleName: String(r.vehicle_name || "Mahindra"),
        vinNumber: r.vin_number || undefined,
        branchName: String(r.branch_name || "Autobahn Q1"),
        createdByName: String(r.created_by_name || "Executive"),
        items: Array.isArray(r.items) ? r.items : [],
        status:
          r.status === "pending_billing" || r.status === "billed"
            ? r.status
            : "open",
        createdAt: r.created_at || new Date().toISOString(),
        finalizedAt: r.finalized_at || undefined,
        finalizedBy: r.finalized_by || undefined,
        billNumber: r.bill_number || undefined,
        billedAt: r.billed_at || undefined,
        billedBy: r.billed_by || undefined,
      }));
      await writeLocal(mapped);
      return mapped;
    }
  } catch {}
  return readLocal();
}

export async function saveJobCard(card: JobCard): Promise<void> {
  const existing = await readLocal();
  await writeLocal([card, ...existing.filter((c) => c.id !== card.id)]);

  try {
    await supabase.from("job_cards").upsert({
      id: card.id,
      enquiry_id: card.enquiryId,
      customer_name: card.customerName,
      phone: card.phone,
      vehicle_name: card.vehicleName,
      vin_number: card.vinNumber || null,
      branch_name: card.branchName,
      created_by_name: card.createdByName,
      items: card.items,
      status: card.status,
      created_at: card.createdAt,
      finalized_at: card.finalizedAt || null,
      finalized_by: card.finalizedBy || null,
      bill_number: card.billNumber || null,
      billed_at: card.billedAt || null,
      billed_by: card.billedBy || null,
    });
  } catch {}
}
