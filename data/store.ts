import { Platform } from "react-native";
import { supabase } from "../lib/supabase";

export type Vehicle = {
  id: string | number;
  model: string;
  variant: string;
  year: number;
  category?: "SUV" | "Compact SUV" | "Off-Road" | "MUV" | "Commercial" | "EV" | "X-MART" | string;
  segment?: "passenger" | "commercial" | "ev" | "xmart";
  fuel?: "Diesel" | "Petrol" | "Electric" | string;
  transmission?: "Automatic" | "Manual" | string;
  active?: boolean;
};

export type AccessoryVariant = {
  id?: string;
  color: string;
  colorCode?: string; // hex color e.g. '#1a1a1a'
  sku: string;
  price: number;
  inStock?: boolean;
};

export type Accessory = {
  id: string | number;
  name: string;
  code: string;
  category: "Interior" | "Exterior" | "Electronics" | "Protection" | "Styling" | "Car Care" | string;
  price: number;
  install: number;
  gst: number;
  vehicleIds: (string | number)[];
  segment?: "passenger" | "commercial" | "ev" | "xmart" | "all";
  description?: string;
  imageUrl?: string;
  inStock?: boolean;
  hasVariants?: boolean;
  variants?: AccessoryVariant[];
};

export type StockRecord = {
  id: string;
  accessoryId: string | number;
  quantity: number;
  supplier: string;
  receivedAt: string;
  reference: string;
  notes: string;
  accessoryName?: string;
};

export type EnquiryItem = {
  accessoryId: string | number;
  accessoryName?: string;
  code?: string;
  quantity: number;
};

export type CustomerEnquiry = {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  notes: string;
  vehicleId: string | number;
  vehicleName?: string;
  accessoryIds: (string | number)[];
  items?: EnquiryItem[];
  subtotal: number;
  gst: number;
  total: number;
  discount?: number;
  createdAt: string;
  status: "new" | "follow_up" | "contacted" | "closed" | "billed" | "reverted";
  followUpAt: string | null;
  followUpNotes: string;
  createdByUserId: string;
  createdByName: string;
  branchName?: string;
  vinNumber?: string;
  assignedToUserId?: string;
  assignedToName?: string;
};

export type AccessoryPack = {
  id: string;
  name: string;
  accessoryIds: string[];
  icon?: string;
  color?: string;
  isCustom?: boolean;
};

export type UserRole = "super_admin" | "admin" | "hod" | "manager" | "sales_executive" | "store_incharge" | "qc" | "user";

export type AppUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branchId: string | null;
  active: boolean;
  canViewEnquiries: boolean;
  canDeleteEnquiries?: boolean;
  canApprovePartsEdits?: boolean;
  canViewReports: boolean;
  canViewUsers: boolean;
  canManageAccessoryPrices: boolean;
  canManageStock: boolean;
};

export type Branch = {
  id: string;
  name: string;
  city: string;
  active: boolean;
  phone?: string;
  address?: string;
  branchType?: "passenger" | "commercial" | "ev" | "xmart" | "multi";
};

export const defaultVehicles: Vehicle[] = [];

export const defaultAccessories: Accessory[] = [];

export const defaultBranches: Branch[] = [
  { id: "b1", name: "Autobahn Q1 (Passenger)", city: "Kochi", active: true, phone: "+91 98200 11223", address: "Nippon Toyota Q1 Mall", branchType: "passenger" },
  { id: "b2", name: "Autobahn Mahindra Kottayam (Passenger)", city: "Kottayam", active: true, phone: "+91 98200 44556", address: "Kottayam", branchType: "passenger" },
  { id: "b3", name: "Autobahn Mahindra CV Ambattkavu (Commercial)", city: "Kochi", active: true, phone: "+91 98200 77889", address: "Kalamassery highway", branchType: "commercial" },
  { id: "b4", name: "Autobahn X-MART Kalamassery (Pre-Owned)", city: "Kochi", active: true, phone: "+91 98200 99881", address: "Kalamassery Junction", branchType: "xmart" },
  { id: "b5", name: "Autobahn EV Hub Maradu (Electric)", city: "Kochi", active: true, phone: "+91 98200 33445", address: "NH-66 Maradu, Kochi", branchType: "ev" }
];

export const defaultUsers: AppUser[] = [];

export const defaultStock: StockRecord[] = [];

export const defaultEnquiries: CustomerEnquiry[] = [];

// In-memory singletons for immediate synchronous availability
export let vehicles: Vehicle[] = [];
export let accessories: Accessory[] = [];

// Storage keys - bumped to v4 to guarantee a fresh clean state with no pre-defined login cache
const VEHICLES_KEY = "accessory-estimator-vehicles-v3";
const ACCESSORIES_KEY = "accessory-estimator-accessories-v3";
const USERS_KEY = "accessory-estimator-users-v4";
const BRANCHES_KEY = "accessory-estimator-branches-v3";
const SESSION_KEY = "accessory-estimator-session-v4";
const ENQUIRIES_KEY = "accessory-estimator-enquiries-v3";
const STOCK_KEY = "accessory-estimator-stock-v3";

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

function normalizeUser(user: AppUser): AppUser {
  const isSuperAdmin = user.role === "super_admin";
  const hasPermission = (key: keyof AppUser) => Object.prototype.hasOwnProperty.call(user, key);
  const legacyEnquiryAccess = user.canViewEnquiries === true;
  const legacyPriceAccess = user.canManageAccessoryPrices === true;
  return {
    ...user,
    canViewEnquiries: isSuperAdmin || legacyEnquiryAccess,
    canViewReports: isSuperAdmin || user.canViewReports === true || (!hasPermission("canViewReports") && legacyEnquiryAccess),
    canViewUsers: isSuperAdmin || user.canViewUsers === true,
    canManageAccessoryPrices: isSuperAdmin || legacyPriceAccess,
    canManageStock: isSuperAdmin || user.canManageStock === true || (!hasPermission("canManageStock") && legacyPriceAccess)
  };
}

// ---------------------- REALTIME SUBSCRIPTION ----------------------
export function subscribeToRealtime(
  callback: (table: string, eventType: string, record: any) => void
) {
  try {
    const channel = supabase
      .channel("public-db-sync-" + Math.random().toString(36).slice(2, 9))
      .on(
        "postgres_changes",
        { event: "*", schema: "public" },
        payload => {
          callback(payload.table, payload.eventType, payload.new || payload.old);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } catch {
    return () => {};
  }
}

// ---------------------- VEHICLES ----------------------
export async function loadVehicles(): Promise<Vehicle[]> {
  try {
    const { data, error } = await supabase.from("vehicles").select("*").order("model", { ascending: true });
    if (!error && Array.isArray(data)) {
      vehicles = data.map((v: any) => ({
        id: v.id,
        model: v.model,
        variant: v.variant,
        year: Number(v.year) || 2026,
        category: v.category || "SUV",
        fuel: v.fuel || "Diesel",
        transmission: v.transmission || "Automatic",
        active: v.active !== false
      }));
      await writeStored(VEHICLES_KEY, JSON.stringify(vehicles));
      return vehicles;
    }
  } catch {}

  const stored = await readList<Vehicle>(VEHICLES_KEY);
  if (stored && stored.length > 0) {
    vehicles = stored;
  } else {
    vehicles = [];
    await writeStored(VEHICLES_KEY, JSON.stringify(vehicles));
  }
  return vehicles;
}

export const addVehicle = async (v: Vehicle) => {
  await saveVehicle(v);
};

export async function saveVehicle(vehicle: Vehicle): Promise<void> {
  const current = await loadVehicles();
  const index = current.findIndex(item => String(item.id) === String(vehicle.id));
  if (index >= 0) current[index] = vehicle;
  else current.push(vehicle);
  vehicles = current;
  await writeStored(VEHICLES_KEY, JSON.stringify(current));

  try {
    await supabase.from("vehicles").upsert({
      id: String(vehicle.id),
      model: vehicle.model,
      variant: vehicle.variant,
      year: vehicle.year,
      category: vehicle.category,
      fuel: vehicle.fuel,
      transmission: vehicle.transmission,
      active: vehicle.active !== false
    });
  } catch {}
}

export async function deleteVehicle(id: string | number): Promise<void> {
  const current = await loadVehicles();
  const filtered = current.filter(item => String(item.id) !== String(id));
  vehicles = filtered;
  await writeStored(VEHICLES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("vehicles").delete().eq("id", String(id));
  } catch {}
}

// ---------------------- ACCESSORIES ----------------------
export async function loadAccessories(): Promise<Accessory[]> {
  try {
    const { data, error } = await supabase.from("accessories").select("*").order("name", { ascending: true });
    if (!error && Array.isArray(data)) {
      accessories = data.map((a: any) => {
        let variants: AccessoryVariant[] = [];
        let descriptionText = a.description || "";
        let parsedImageUrl = a.image_url || a.imageUrl || "";
        if (Array.isArray(a.variants)) {
          variants = a.variants.map((v: any) => ({
            id: v.id || v.sku,
            color: v.color || "Standard",
            colorCode: v.color_code || v.colorCode || "#222222",
            sku: v.sku || a.code,
            price: Number(v.price) || Number(a.price) || 0,
            inStock: v.in_stock !== false && v.inStock !== false
          }));
        } else if (typeof a.description === "string" && a.description.startsWith("{")) {
          try {
            const parsed = JSON.parse(a.description);
            if (parsed) {
              if (Array.isArray(parsed.variants)) {
                variants = parsed.variants.map((v: any) => ({
                  id: v.id || v.sku,
                  color: v.color || "Standard",
                  colorCode: v.color_code || v.colorCode || "#222222",
                  sku: v.sku || a.code,
                  price: Number(v.price) || Number(a.price) || 0,
                  inStock: v.in_stock !== false && v.inStock !== false
                }));
              }
              if (typeof parsed.summary === "string") {
                descriptionText = parsed.summary;
              }
              if (!parsedImageUrl && typeof parsed.imageUrl === "string") {
                parsedImageUrl = parsed.imageUrl;
              }
            }
          } catch {}
        }

        let seg: "passenger" | "commercial" | "ev" | "xmart" | "all" = (a as any).segment || "passenger";
        if (typeof a.description === "string" && a.description.startsWith("{")) {
          try {
            const parsed = JSON.parse(a.description);
            if (parsed.segment) seg = parsed.segment;
          } catch {}
        }

        return {
          id: a.id,
          name: a.name,
          code: a.code,
          category: a.category || "General",
          segment: seg,
          price: Number(a.price) || 0,
          install: Number(a.install_cost) || 0,
          gst: Number(a.gst_percent) || 18,
          vehicleIds: Array.isArray(a.compatible_vehicles) ? a.compatible_vehicles.map(String) : [],
          description: descriptionText,
          imageUrl: parsedImageUrl || undefined,
          inStock: a.in_stock !== false,
          hasVariants: variants.length > 0,
          variants: variants
        };
      });
      await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
      return accessories;
    }
  } catch {}

  const stored = await readList<Accessory>(ACCESSORIES_KEY);
  if (stored && stored.length > 0) {
    accessories = stored;
  } else {
    accessories = [];
    await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
  }
  return accessories;
}

export const addAccessory = async (a: Accessory) => {
  await saveAccessory(a);
};

export async function saveAccessory(accessory: Accessory): Promise<void> {
  const current = await loadAccessories();
  const index = current.findIndex(item => String(item.id) === String(accessory.id));
  if (index >= 0) current[index] = accessory;
  else current.push(accessory);
  accessories = current;
  await writeStored(ACCESSORIES_KEY, JSON.stringify(current));

  try {
    let descToSave = accessory.description || "";
    const hasVariants = Boolean(accessory.variants && accessory.variants.length > 0);
    if (hasVariants || accessory.imageUrl) {
      descToSave = JSON.stringify({
        summary: accessory.description || "",
        ...(accessory.imageUrl ? { imageUrl: accessory.imageUrl } : {}),
        ...(hasVariants
          ? {
              variants: accessory.variants!.map(v => ({
                id: v.id || v.sku,
                color: v.color,
                color_code: v.colorCode || "#222222",
                sku: v.sku,
                price: Number(v.price) || 0,
                in_stock: v.inStock !== false
              })),
              has_variants: true
            }
          : {})
      });
    }

    const payload: any = {
      id: String(accessory.id),
      name: accessory.name,
      code: accessory.code,
      category: accessory.category,
      price: accessory.price,
      install_cost: accessory.install,
      gst_percent: accessory.gst || 18,
      compatible_vehicles: (accessory.vehicleIds || []).map(String),
      description: descToSave,
      in_stock: accessory.inStock !== false,
      active: true
    };
    if (accessory.segment) {
      payload.segment = accessory.segment;
    }
    payload.image_url = accessory.imageUrl || null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { error } = await supabase.from("accessories").upsert(payload);
      if (!error) break;
      let stripped = false;
      if (error.message?.includes("segment") && "segment" in payload) {
        delete payload.segment;
        stripped = true;
      }
      if (error.message?.includes("image_url") && "image_url" in payload) {
        delete payload.image_url;
        stripped = true;
      }
      if (!stripped) break;
    }
  } catch {}
}

export async function deleteAccessory(id: string | number): Promise<void> {
  const current = await loadAccessories();
  const filtered = current.filter(item => String(item.id) !== String(id));
  accessories = filtered;
  await writeStored(ACCESSORIES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("accessories").delete().eq("id", String(id));
  } catch {}
}

// ---------------------- USERS ----------------------
export async function loadUsers(): Promise<AppUser[]> {
  try {
    const { data, error } = await supabase
      .from("app_users")
      .select(
        "id, name, email, role, branch_id, active, can_view_enquiries, can_view_reports, can_view_users, can_manage_accessory_prices, can_manage_stock"
      );
    if (!error && data && data.length) {
      const mapped = data.map((u: any) => normalizeUser({
        id: u.id,
        name: u.name,
        email: u.email,
        password: "",
        role: u.role,
        branchId: u.branch_id,
        active: u.active !== false,
        canViewEnquiries: u.can_view_enquiries === true,
        canViewReports: u.can_view_reports === true,
        canViewUsers: u.can_view_users === true,
        canManageAccessoryPrices: u.can_manage_accessory_prices === true,
        canManageStock: u.can_manage_stock === true
      }));
      await writeStored(USERS_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const users = await readList<AppUser>(USERS_KEY);
  if (users.length) return users.map(u => normalizeUser({ ...u, password: "" }));
  return [];
}

export async function saveUser(user: AppUser): Promise<void> {
  const cleanEmail = user.email.trim().toLowerCase();
  const cleanPassword = user.password ? user.password.trim() : "";

  const payload: Record<string, any> = {
    id: user.id,
    name: user.name.trim(),
    email: cleanEmail,
    role: user.role,
    branch_id: user.branchId || null,
    active: user.active,
    can_view_enquiries: user.canViewEnquiries,
    can_view_reports: user.canViewReports,
    can_view_users: user.canViewUsers,
    can_manage_accessory_prices: user.canManageAccessoryPrices,
    can_manage_stock: user.canManageStock
  };
  if (cleanPassword) {
    payload.password = cleanPassword;
  }

  const { error } = await supabase.from("app_users").upsert(payload);
  if (error) {
    throw new Error(error.message || "Failed to save user account in database.");
  }

  const users = await loadUsers();
  const normalized = normalizeUser({ ...user, email: cleanEmail, password: "" });
  const updated = [normalized, ...users.filter(item => item.id !== user.id)];
  await writeStored(USERS_KEY, JSON.stringify(updated));
}

export async function deleteUser(id: string): Promise<void> {
  const users = await loadUsers();
  const filtered = users.filter(item => item.id !== id);
  await writeStored(USERS_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("app_users").delete().eq("id", id);
  } catch {}
}

export async function authenticate(email: string, password: string): Promise<AppUser | null> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPassword = password.trim();
  if (!cleanEmail || !cleanPassword) return null;

  try {
    const { data, error } = await supabase
      .from("app_users")
      .select(
        "id, name, email, password, role, branch_id, active, can_view_enquiries, can_view_reports, can_view_users, can_manage_accessory_prices, can_manage_stock"
      )
      .ilike("email", cleanEmail)
      .limit(1);

    if (!error && data && data.length > 0) {
      const row = data[0] as any;
      if (row.active !== false && String(row.password || "").trim() === cleanPassword) {
        const safeUser = normalizeUser({
          id: row.id,
          name: row.name,
          email: row.email,
          password: "",
          role: row.role,
          branchId: row.branch_id,
          active: true,
          canViewEnquiries: row.can_view_enquiries === true,
          canViewReports: row.can_view_reports === true,
          canViewUsers: row.can_view_users === true,
          canManageAccessoryPrices: row.can_manage_accessory_prices === true,
          canManageStock: row.can_manage_stock === true
        });
        await writeStored(SESSION_KEY, JSON.stringify(safeUser));
        return safeUser;
      }
      return null;
    }
  } catch {}

  return null;
}

export async function loadSession(): Promise<AppUser | null> {
  const value = await readStored(SESSION_KEY);
  if (!value) return null;
  try {
    const user = JSON.parse(value) as AppUser;
    return normalizeUser(user);
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.removeItem(SESSION_KEY);
    return;
  }
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  await AsyncStorage.removeItem(SESSION_KEY);
}

// ---------------------- BRANCHES ----------------------
export async function loadBranches(): Promise<Branch[]> {
  try {
    const { data, error } = await supabase.from("branches").select("*");
    if (!error && data && data.length) {
      const mapped = data.map((b: any) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        active: true,
        phone: b.phone || "",
        address: b.address || ""
      }));
      await writeStored(BRANCHES_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const branches = await readList<Branch>(BRANCHES_KEY);
  if (branches.length) return branches;
  await writeStored(BRANCHES_KEY, JSON.stringify(defaultBranches));
  return defaultBranches;
}

export async function saveBranch(branch: Branch): Promise<void> {
  const branches = await loadBranches();
  const updated = [branch, ...branches.filter(item => item.id !== branch.id)];
  await writeStored(BRANCHES_KEY, JSON.stringify(updated));

  try {
    await supabase.from("branches").upsert({
      id: branch.id,
      name: branch.name,
      city: branch.city,
      phone: branch.phone,
      address: branch.address
    });
  } catch {}
}

export async function deleteBranch(id: string): Promise<void> {
  const branches = await loadBranches();
  const filtered = branches.filter(item => item.id !== id);
  await writeStored(BRANCHES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("branches").delete().eq("id", id);
  } catch {}
}

// ---------------------- STOCK ----------------------
export async function loadStock(): Promise<StockRecord[]> {
  try {
    const { data, error } = await supabase.from("stock_records").select("*").order("inward_date", { ascending: false });
    if (!error && Array.isArray(data)) {
      const mapped: StockRecord[] = data.map((s: any) => ({
        id: s.id,
        accessoryId: s.accessory_id,
        accessoryName: s.accessory_name || "Accessory",
        quantity: Number(s.quantity) || 0,
        supplier: s.supplier || "Mahindra Genuine Spares",
        receivedAt: s.inward_date || new Date().toISOString(),
        reference: s.reference || "",
        notes: s.notes || ""
      }));
      await writeStored(STOCK_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const records = await readList<StockRecord>(STOCK_KEY);
  if (records && records.length > 0) return records;
  await writeStored(STOCK_KEY, JSON.stringify([]));
  return [];
}

export async function saveStock(record: StockRecord): Promise<void> {
  const records = await loadStock();
  const updated = [record, ...records.filter(item => item.id !== record.id)];
  await writeStored(STOCK_KEY, JSON.stringify(updated));

  try {
    await supabase.from("stock_records").upsert({
      id: record.id,
      accessory_id: String(record.accessoryId),
      accessory_name: record.accessoryName || `Accessory #${record.accessoryId}`,
      quantity: record.quantity,
      supplier: record.supplier,
      reference: record.reference,
      notes: record.notes,
      inward_date: record.receivedAt || new Date().toISOString()
    });
  } catch {}
}

export async function deleteStock(id: string): Promise<void> {
  const records = await loadStock();
  const updated = records.filter(item => item.id !== id);
  await writeStored(STOCK_KEY, JSON.stringify(updated));

  try {
    await supabase.from("stock_records").delete().eq("id", id);
  } catch {}
}

// ---------------------- ENQUIRIES ----------------------
export async function loadEnquiries(): Promise<CustomerEnquiry[]> {
  try {
    const { data, error } = await supabase.from("enquiries").select("*").order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      const mapped: CustomerEnquiry[] = data.map((row: any) => {
        const rawNotes = String(row.notes || "");
        const assignMatch = rawNotes.match(/\[ASSIGNED:([^|\]]+)\|([^\]]+)\]/);
        const vinMatch = rawNotes.match(/VIN:\s*([A-Z0-9]{16})/i);
        return {
          id: row.id,
          customerName: row.customer_name,
          phone: row.phone,
          email: row.email || "",
          notes: rawNotes,
          vehicleId: row.vehicle_id,
          vehicleName: row.vehicle_name || "Mahindra Vehicle",
          accessoryIds: Array.isArray(row.items) ? row.items.map((i: any) => i.accessory_id || i.accessoryId || i.id) : [],
          items: row.items || [],
          subtotal: Number(row.subtotal) || 0,
          discount: Number(row.discount) || 0,
          gst: Number(row.gst) || 0,
          total: Number(row.total) || 0,
          status: row.status || "new",
          createdAt: row.created_at || new Date().toISOString(),
          followUpAt: row.follow_up_at || null,
          followUpNotes: row.follow_up_notes || "",
          createdByUserId: row.created_by || "staff",
          createdByName: row.created_by_name || "Sales Executive",
          branchName: row.branch_name || "Autobahn Q1",
          vinNumber: vinMatch ? vinMatch[1].toUpperCase() : undefined,
          assignedToUserId: assignMatch ? assignMatch[1] : undefined,
          assignedToName: assignMatch ? assignMatch[2] : undefined
        };
      });
      await writeStored(ENQUIRIES_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const enquiries = await readList<CustomerEnquiry>(ENQUIRIES_KEY);
  if (enquiries && enquiries.length > 0) {
    return enquiries.map(item => ({
      ...item,
      status: item.status || "new",
      followUpAt: item.followUpAt || null,
      followUpNotes: item.followUpNotes || "",
      createdByUserId: item.createdByUserId || "legacy",
      createdByName: item.createdByName || "Sales Executive"
    }));
  }
  await writeStored(ENQUIRIES_KEY, JSON.stringify([]));
  return [];
}

export async function saveEnquiry(enquiry: CustomerEnquiry): Promise<void> {
  const enquiries = await loadEnquiries();
  const updated = [enquiry, ...enquiries.filter(item => item.id !== enquiry.id)];
  await writeStored(ENQUIRIES_KEY, JSON.stringify(updated));

  try {
    let notesToSave = (enquiry.notes || "").replace(/\s*\[ASSIGNED:[^\]]+\]/g, "").trim();
    if (enquiry.assignedToUserId && enquiry.assignedToName) {
      notesToSave = `${notesToSave}${notesToSave ? "\n" : ""}[ASSIGNED:${enquiry.assignedToUserId}|${enquiry.assignedToName}]`;
    }
    await supabase.from("enquiries").upsert({
      id: enquiry.id,
      customer_name: enquiry.customerName,
      phone: enquiry.phone,
      email: enquiry.email || "",
      vehicle_id: String(enquiry.vehicleId),
      vehicle_name: enquiry.vehicleName || "Mahindra",
      items: enquiry.items || [],
      subtotal: enquiry.subtotal,
      discount: enquiry.discount || 0,
      gst: enquiry.gst,
      total: enquiry.total,
      status: enquiry.status || "new",
      notes: notesToSave,
      follow_up_at: enquiry.followUpAt,
      follow_up_notes: enquiry.followUpNotes || "",
      branch_id: enquiry.branchName === "Autobahn Mahindra Kottayam" ? "b2"
        : enquiry.branchName === "Autobahn Mahindra CV Ambattkavu" ? "b3"
        : "b1",
      branch_name: enquiry.branchName || "Autobahn Q1",
      created_by: enquiry.createdByUserId || "staff",
      updated_at: new Date().toISOString()
    });
  } catch {}
}

export async function deleteEnquiry(id: string): Promise<void> {
  const enquiries = await loadEnquiries();
  const filtered = enquiries.filter(item => item.id !== id);
  await writeStored(ENQUIRIES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("enquiries").delete().eq("id", id);
  } catch {}
}

// ---------------------- ACCESSORY PACKS ----------------------
const PACKS_KEY = "autobahn-accessory-packs-v1";

export async function loadAccessoryPacks(): Promise<AccessoryPack[]> {
  return readList<AccessoryPack>(PACKS_KEY);
}

export async function saveAccessoryPack(pack: AccessoryPack): Promise<AccessoryPack[]> {
  const current = await loadAccessoryPacks();
  const updated = [pack, ...current.filter(p => p.id !== pack.id)];
  await writeStored(PACKS_KEY, JSON.stringify(updated));
  return updated;
}

export async function deleteAccessoryPack(id: string): Promise<AccessoryPack[]> {
  const current = await loadAccessoryPacks();
  const updated = current.filter(p => p.id !== id);
  await writeStored(PACKS_KEY, JSON.stringify(updated));
  return updated;
}

// ---------------------- BILLING & STOCK DEDUCTION / REVERT ----------------------
export async function finalizeAndBillOrder(params: {
  billId?: string;
  customerName: string;
  phone: string;
  email?: string;
  notes?: string;
  vehicleId: string | number;
  vehicleName: string;
  items: EnquiryItem[];
  subtotal: number;
  gst: number;
  total: number;
  discount: number;
  user: AppUser | null;
  billProofUrl?: string;
}): Promise<CustomerEnquiry> {
  const billId = params.billId?.trim() || `BILL-${Date.now().toString().slice(-6)}`;
  const performedBy = params.user?.name || params.user?.email || "Staff";
  const branchName =
    params.user?.branchId === "b2"
      ? "Autobahn Mahindra Kottayam"
      : params.user?.branchId === "b3"
      ? "Autobahn Mahindra CV Ambattkavu"
      : "Autobahn Q1";

  // 1. Deduct stock from stock_records for each billed item
  const nowIso = new Date().toISOString();
  const dateOnly = nowIso.slice(0, 10);
  for (const item of params.items) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const stockDeduction: StockRecord = {
      id: `OUT-${billId}-${String(item.accessoryId)}-${Math.random().toString(36).slice(2, 5)}`,
      accessoryId: item.accessoryId,
      accessoryName: item.accessoryName || `Accessory #${item.accessoryId}`,
      quantity: -qty,
      supplier: `Billed to ${params.customerName.trim()}`,
      receivedAt: dateOnly,
      reference: billId,
      notes: params.billProofUrl
        ? `Finalized & Billed (${billId}) by ${performedBy} | Proof: ${params.billProofUrl}`
        : `Finalized & Billed (${billId}) by ${performedBy}`
    };
    await saveStock(stockDeduction);
  }

  // 2. Also mirror OUT deduction in stockManagement assets & transactions if matching asset exists
  try {
    const { loadAssets, recordTransaction, generateId } = await import("./stockManagement");
    const assets = await loadAssets();
    for (const item of params.items) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const match = assets.find(
        a =>
          (item.code && a.code.toLowerCase() === item.code.toLowerCase()) ||
          (item.accessoryName && a.name.toLowerCase() === item.accessoryName.toLowerCase())
      );
      if (match) {
        await recordTransaction({
          id: generateId("tx"),
          assetId: match.id,
          type: "OUT",
          quantity: qty,
          reference: billId,
          notes: `Finalized & Billed for ${params.customerName.trim()}`,
          performedBy,
          performedAt: nowIso
        });
      }
    }
  } catch {}

  // 3. Persist finalized bill record in enquiries
  const enquiry: CustomerEnquiry = {
    id: billId,
    customerName: params.customerName.trim(),
    phone: params.phone.trim(),
    email: params.email?.trim() || "",
    notes:
      (params.notes?.trim() ||
        `Finalized & Billed (${billId}) • Stock deducted for ${params.items.length} line item(s).`) +
      (params.billProofUrl ? ` • Bill Proof Attached` : ""),
    vehicleId: params.vehicleId,
    vehicleName: params.vehicleName,
    accessoryIds: params.items.map(i => i.accessoryId),
    items: params.items,
    subtotal: params.subtotal,
    gst: params.gst,
    total: params.total,
    discount: params.discount,
    createdAt: nowIso,
    status: "billed",
    followUpAt: null,
    followUpNotes: `Billed & stock deducted on ${dateOnly} by ${performedBy}.`,
    createdByUserId: params.user?.id || "staff",
    createdByName: performedBy,
    branchName
  };

  await saveEnquiry(enquiry);
  return enquiry;
}

export async function revertBilledOrderStock(
  enquiry: CustomerEnquiry,
  manager: AppUser | null
): Promise<CustomerEnquiry> {
  if (enquiry.status !== "billed") {
    return enquiry;
  }

  const performedBy = manager?.name || manager?.email || "Manager";
  const nowIso = new Date().toISOString();
  const dateOnly = nowIso.slice(0, 10);
  const revRef = `REV-${enquiry.id}`;

  const itemsToRevert: EnquiryItem[] =
    enquiry.items && enquiry.items.length > 0
      ? enquiry.items
      : enquiry.accessoryIds.map(id => ({ accessoryId: id, quantity: 1 }));

  // 1. Restore exact stock quantities to stock_records
  for (const item of itemsToRevert) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const stockRestore: StockRecord = {
      id: `REV-${enquiry.id}-${String(item.accessoryId)}-${Math.random().toString(36).slice(2, 5)}`,
      accessoryId: item.accessoryId,
      accessoryName: item.accessoryName || `Accessory #${item.accessoryId}`,
      quantity: qty,
      supplier: `Stock Reverted (${enquiry.customerName})`,
      receivedAt: dateOnly,
      reference: revRef,
      notes: `Reverted bill ${enquiry.id} by ${performedBy}`
    };
    await saveStock(stockRestore);
  }

  // 2. Mirror IN reversal in stockManagement assets & transactions
  try {
    const { loadAssets, recordTransaction, generateId } = await import("./stockManagement");
    const assets = await loadAssets();
    for (const item of itemsToRevert) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const match = assets.find(
        a =>
          (item.code && a.code.toLowerCase() === item.code.toLowerCase()) ||
          (item.accessoryName && a.name.toLowerCase() === item.accessoryName.toLowerCase())
      );
      if (match) {
        await recordTransaction({
          id: generateId("tx"),
          assetId: match.id,
          type: "IN",
          quantity: qty,
          reference: revRef,
          notes: `Manager stock revert for ${enquiry.id} (${enquiry.customerName})`,
          performedBy,
          performedAt: nowIso
        });
      }
    }
  } catch {}

  // 3. Update order status to reverted
  const updated: CustomerEnquiry = {
    ...enquiry,
    status: "reverted",
    followUpNotes: `${enquiry.followUpNotes ? enquiry.followUpNotes + "\n" : ""}Reverted back to stock on ${dateOnly} by ${performedBy} (Ref: ${revRef}).`
  };
  await saveEnquiry(updated);
  return updated;
}

export type UserPresence = {
  userId: string;
  userName: string;
  email: string;
  role: string;
  branchName: string;
  platform: string;
  currentScreen: string;
  lastSeenAt: string;
  isOnline: boolean;
};

export const PRESENCE_KEY = "autobahn_active_presence_v1";

export async function recordHeartbeat(user: AppUser | null, currentScreen: string = "/"): Promise<void> {
  if (!user) return;
  const platform = Platform.OS === "android" ? "Android App (APK)" : Platform.OS === "web" ? "Web Browser" : "Mobile Client";
  const presence: UserPresence = {
    userId: user.id,
    userName: user.name,
    email: user.email,
    role: user.role,
    branchName: user.branchId === "b2" ? "Autobahn Mahindra Kottayam" : user.branchId === "b3" ? "Autobahn Mahindra CV Ambattkavu" : "Autobahn Q1",
    platform,
    currentScreen,
    lastSeenAt: new Date().toISOString(),
    isOnline: true
  };

  try {
    const existing = await readList<UserPresence>(PRESENCE_KEY);
    const updated = [presence, ...existing.filter(p => p.userId !== user.id)].slice(0, 30);
    await writeStored(PRESENCE_KEY, JSON.stringify(updated));

    await supabase.from("user_presence").upsert({
      user_id: user.id,
      user_name: user.name,
      email: user.email,
      role: user.role,
      branch_name: presence.branchName,
      platform,
      current_screen: currentScreen,
      last_seen_at: presence.lastSeenAt,
      is_online: true
    });
  } catch {}
}

export async function loadUserPresenceList(): Promise<UserPresence[]> {
  try {
    const { data, error } = await supabase.from("user_presence").select("*").order("last_seen_at", { ascending: false });
    if (!error && data && data.length > 0) {
      return data.map((d: any) => ({
        userId: d.user_id,
        userName: d.user_name,
        email: d.email,
        role: d.role,
        branchName: d.branch_name,
        platform: d.platform,
        currentScreen: d.current_screen,
        lastSeenAt: d.last_seen_at,
        isOnline: (Date.now() - new Date(d.last_seen_at).getTime()) < 300000
      }));
    }
  } catch {}

  const stored = await readList<UserPresence>(PRESENCE_KEY);
  if (stored && stored.length > 0) {
    return stored.map(s => ({
      ...s,
      isOnline: (Date.now() - new Date(s.lastSeenAt).getTime()) < 300000
    }));
  }

  return [];
}
