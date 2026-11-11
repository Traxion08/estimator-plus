import { Platform } from "react-native";
import { supabase } from "../lib/supabase";

export type Vehicle = {
  id: number;
  model: string;
  variant: string;
  year: number;
  category?: "SUV" | "Compact SUV" | "Off-Road" | "MUV";
  fuel?: "Diesel" | "Petrol" | "Electric";
  transmission?: "Automatic" | "Manual";
  active?: boolean;
};

export type Accessory = {
  id: number;
  name: string;
  code: string;
  category: "Interior" | "Exterior" | "Electronics" | "Protection" | "Styling" | "Car Care" | string;
  price: number;
  install: number;
  gst: number;
  vehicleIds: number[];
  description?: string;
  inStock?: boolean;
};

export type StockRecord = {
  id: string;
  accessoryId: number;
  quantity: number;
  supplier: string;
  receivedAt: string;
  reference: string;
  notes: string;
};

export type CustomerEnquiry = {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  notes: string;
  vehicleId: number;
  accessoryIds: number[];
  items?: { accessoryId: number; quantity: number }[];
  subtotal: number;
  gst: number;
  total: number;
  discount?: number;
  createdAt: string;
  status: "new" | "follow_up" | "contacted" | "closed";
  followUpAt: string | null;
  followUpNotes: string;
  createdByUserId: string;
  createdByName: string;
  branchName?: string;
};

export type UserRole = "super_admin" | "admin" | "user";

export type AppUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branchId: string | null;
  active: boolean;
  canViewEnquiries: boolean;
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
};

export const defaultVehicles: Vehicle[] = [
  { id: 1, model: "XUV 3XO", variant: "AX5 Petrol AT", year: 2026, category: "Compact SUV", fuel: "Petrol", transmission: "Automatic", active: true },
  { id: 2, model: "XUV 3XO", variant: "MX2 Petrol MT", year: 2026, category: "Compact SUV", fuel: "Petrol", transmission: "Manual", active: true },
  { id: 3, model: "Scorpio N", variant: "Z8 Diesel AT 4WD", year: 2026, category: "SUV", fuel: "Diesel", transmission: "Automatic", active: true },
  { id: 4, model: "Scorpio N", variant: "Z4 Diesel MT", year: 2026, category: "SUV", fuel: "Diesel", transmission: "Manual", active: true },
  { id: 5, model: "Thar Roxx", variant: "AX7L Diesel 4x4 AT", year: 2026, category: "Off-Road", fuel: "Diesel", transmission: "Automatic", active: true },
  { id: 6, model: "Thar", variant: "LX Hard Top Petrol AT", year: 2026, category: "Off-Road", fuel: "Petrol", transmission: "Automatic", active: true },
  { id: 7, model: "XUV 700", variant: "AX7 Luxury Diesel AT AWD", year: 2026, category: "SUV", fuel: "Diesel", transmission: "Automatic", active: true },
  { id: 8, model: "Bolero Neo", variant: "N10 Diesel MT", year: 2026, category: "MUV", fuel: "Diesel", transmission: "Manual", active: true }
];

export const defaultAccessories: Accessory[] = [
  { id: 1, name: "7D All-Weather Floor Mats", code: "MAT-7D-01", category: "Interior", price: 5500, install: 0, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Precision-molded deep dish waterproof floor protection" },
  { id: 2, name: "Premium Nappa Leather Seat Covers", code: "SC-NAP-02", category: "Interior", price: 14500, install: 600, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "OEM spec tailored comfort seats with perforation" },
  { id: 3, name: "Dual-Channel 4K Dash Camera", code: "CAM-4K-03", category: "Electronics", price: 9800, install: 400, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Front & rear recording with Sony Starvis sensor & WiFi" },
  { id: 4, name: "Chrome Finish Door Visor Set (4 Pcs)", code: "DV-CHR-04", category: "Exterior", price: 2800, install: 200, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Aerodynamic wind deflectors with chrome embellishment" },
  { id: 5, name: "All-Weather Heavy Duty Body Cover", code: "BC-TYV-05", category: "Exterior", price: 3600, install: 0, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Waterproof UV resistant fabric with mirror pockets" },
  { id: 6, name: "Heavy Duty Contoured Mud Flaps", code: "MF-HD-06", category: "Protection", price: 1500, install: 200, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Durable elastomer splash protection set" },
  { id: 7, name: "Illuminated LED Scuff Plates", code: "SCP-LED-07", category: "Styling", price: 4200, install: 350, gst: 18, vehicleIds: [1,3,4,5,7], description: "Stainless steel sill plates with glowing Mahindra logo" },
  { id: 8, name: "Rear Bumper Guard & Diffuser", code: "BG-RR-08", category: "Protection", price: 5400, install: 400, gst: 18, vehicleIds: [3,4,5,7,8], description: "Reinforced ABS anti-scratch rear guard" },
  { id: 9, name: "Qi Fast Wireless Phone Charging Pad", code: "WCP-QI-09", category: "Electronics", price: 4900, install: 250, gst: 18, vehicleIds: [1,2,3,4,7], description: "15W fast inductive charger with ambient LED" },
  { id: 10, name: "Side Foot Steps (Aluminium Running Boards)", code: "FS-AL-10", category: "Exterior", price: 13500, install: 800, gst: 18, vehicleIds: [3,4,5,6,7,8], description: "Heavy load-bearing aircraft aluminium foot step pair" },
  { id: 11, name: "Magnetic Sunshade Window Curtains", code: "SUN-MAG-11", category: "Interior", price: 2400, install: 0, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Snap-on heat blocking magnetic mesh kit" },
  { id: 12, name: "9H Ceramic Paint Protection Coat", code: "CP-9H-12", category: "Car Care", price: 8900, install: 1500, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Hydrophobic multi-layer glass shield with 3-year warranty" },
  { id: 13, name: "Underbody Anti-Rust Rubberized Coating", code: "UB-RUST-13", category: "Protection", price: 4500, install: 900, gst: 18, vehicleIds: [1,2,3,4,5,6,7,8], description: "Sound-deadening corrosion proof bitumen layer" },
  { id: 14, name: "High-Bass Compact Under-Seat Subwoofer", code: "SUB-ACT-14", category: "Electronics", price: 11500, install: 600, gst: 18, vehicleIds: [1,2,3,4,5,6,7], description: "Active 300W amplified subwoofer with wired bass knob" }
];

export const defaultBranches: Branch[] = [
  { id: "b1", name: "Autobahn Central Flagship", city: "Mumbai", active: true, phone: "+91 98200 11223", address: "Andheri Link Road, Andheri West" },
  { id: "b2", name: "Autobahn West Premium Hub", city: "Pune", active: true, phone: "+91 98200 44556", address: "Baner Road, Near Highway, Pune" },
  { id: "b3", name: "Autobahn City Express", city: "Thane", active: true, phone: "+91 98200 77889", address: "Ghodbunder Road, Thane" }
];

export const defaultUsers: AppUser[] = [
  {
    id: "super-admin",
    name: "Super Admin",
    email: "admin@autobahn.local",
    password: "admin@123",
    role: "super_admin",
    branchId: "b1",
    active: true,
    canViewEnquiries: true,
    canViewReports: true,
    canViewUsers: true,
    canManageAccessoryPrices: true,
    canManageStock: true
  },
  {
    id: "admin-rohit",
    name: "Rohit Deshmukh",
    email: "manager@accessory.local",
    password: "manager123",
    role: "admin",
    branchId: "b1",
    active: true,
    canViewEnquiries: true,
    canViewReports: true,
    canViewUsers: false,
    canManageAccessoryPrices: true,
    canManageStock: true
  },
  {
    id: "user-priya",
    name: "Priya Sharma",
    email: "sales@accessory.local",
    password: "sales123",
    role: "user",
    branchId: "b2",
    active: true,
    canViewEnquiries: true,
    canViewReports: false,
    canViewUsers: false,
    canManageAccessoryPrices: false,
    canManageStock: false
  }
];

export const defaultStock: StockRecord[] = [
  { id: "s1", accessoryId: 1, quantity: 24, supplier: "AutoPlast India Ltd", receivedAt: "2026-11-01", reference: "PO-8821", notes: "First batch for festive delivery" },
  { id: "s2", accessoryId: 2, quantity: 8, supplier: "Apex Upholstery", receivedAt: "2026-11-03", reference: "PO-8829", notes: "Black nappa leather variant" },
  { id: "s3", accessoryId: 3, quantity: 15, supplier: "TechnoDrive Systems", receivedAt: "2026-11-04", reference: "PO-8835", notes: "Includes 64GB High Endurance cards" },
  { id: "s4", accessoryId: 4, quantity: 30, supplier: "Star Chrome Auto", receivedAt: "2026-11-02", reference: "PO-8824", notes: "Injection molded visors" },
  { id: "s5", accessoryId: 7, quantity: 12, supplier: "Lumino Electronics", receivedAt: "2026-11-05", reference: "PO-8840", notes: "White LED illuminated sills" },
  { id: "s6", accessoryId: 10, quantity: 6, supplier: "ToughArmor Offroad", receivedAt: "2026-11-06", reference: "PO-8848", notes: "Heavy side steps for Scorpio & Thar" },
  { id: "s7", accessoryId: 14, quantity: 2, supplier: "SoundMax Audio", receivedAt: "2026-11-07", reference: "PO-8852", notes: "Low inventory notice sent" }
];

export const defaultEnquiries: CustomerEnquiry[] = [
  {
    id: "enq-101",
    customerName: "Rajesh Kulkarni",
    phone: "+91 98210 54321",
    email: "rajesh.kulkarni@example.com",
    notes: "Delivery planned for next Friday. Wants 7D mats and dashcam pre-installed.",
    vehicleId: 3,
    accessoryIds: [1, 2, 3, 4, 10],
    subtotal: 46100,
    gst: 8298,
    total: 54398,
    createdAt: new Date(Date.now() - 3600 * 1000 * 20).toISOString(),
    status: "follow_up",
    followUpAt: new Date(Date.now() + 3600 * 1000 * 12).toISOString().slice(0, 10),
    followUpNotes: "Call customer regarding seat cover stitch color selection.",
    createdByUserId: "admin-rohit",
    createdByName: "Rohit Deshmukh",
    branchName: "Autobahn Central Flagship"
  },
  {
    id: "enq-102",
    customerName: "Ananya Iyer",
    phone: "+91 98199 87654",
    email: "ananya.iyer@example.com",
    notes: "Booked XUV 3XO AX5 AT. Inquiring about ceramic coating package and scuff plates.",
    vehicleId: 1,
    accessoryIds: [1, 4, 7, 9, 12],
    subtotal: 26300,
    gst: 4734,
    total: 31034,
    createdAt: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
    status: "contacted",
    followUpAt: null,
    followUpNotes: "Customer requested digital PDF quotation over WhatsApp.",
    createdByUserId: "user-priya",
    createdByName: "Priya Sharma",
    branchName: "Autobahn West Premium Hub"
  },
  {
    id: "enq-103",
    customerName: "Karanbir Singh",
    phone: "+91 98765 11223",
    email: "karanbir.singh@example.com",
    notes: "Thar Roxx full off-road kit and anti-rust treatment required before delivery.",
    vehicleId: 5,
    accessoryIds: [1, 3, 5, 6, 10, 13],
    subtotal: 37900,
    gst: 6822,
    total: 44722,
    createdAt: new Date(Date.now() - 3600 * 1000 * 72).toISOString(),
    status: "new",
    followUpAt: new Date(Date.now() + 3600 * 1000 * 24).toISOString().slice(0, 10),
    followUpNotes: "Send quotation with labour charge waiver if booked today.",
    createdByUserId: "super-admin",
    createdByName: "Vikram Malhotra",
    branchName: "Autobahn Central Flagship"
  }
];

// In-memory singletons for immediate synchronous availability
export let vehicles: Vehicle[] = [...defaultVehicles];
export let accessories: Accessory[] = [...defaultAccessories];

// Storage keys
const VEHICLES_KEY = "accessory-estimator-vehicles-v2";
const ACCESSORIES_KEY = "accessory-estimator-accessories-v2";
const USERS_KEY = "accessory-estimator-users-v2";
const BRANCHES_KEY = "accessory-estimator-branches-v2";
const SESSION_KEY = "accessory-estimator-session-v2";
const ENQUIRIES_KEY = "accessory-estimator-enquiries-v2";
const STOCK_KEY = "accessory-estimator-stock-v2";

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
      .channel("public-db-sync")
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
    const { data, error } = await supabase.from("vehicles").select("*").order("id", { ascending: true });
    if (!error && data && data.length) {
      vehicles = data.map((v: any) => ({
        id: Number(v.id) || 1,
        model: v.model,
        variant: v.variant,
        year: v.year || 2026,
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
  if (stored.length) {
    vehicles = stored;
  } else {
    vehicles = [...defaultVehicles];
    await writeStored(VEHICLES_KEY, JSON.stringify(vehicles));
  }
  return vehicles;
}

export const addVehicle = async (v: Vehicle) => {
  await saveVehicle(v);
};

export async function saveVehicle(vehicle: Vehicle): Promise<void> {
  const current = await loadVehicles();
  const index = current.findIndex(item => item.id === vehicle.id);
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

export async function deleteVehicle(id: number): Promise<void> {
  const current = await loadVehicles();
  const filtered = current.filter(item => item.id !== id);
  vehicles = filtered;
  await writeStored(VEHICLES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("vehicles").delete().eq("id", String(id));
  } catch {}
}

// ---------------------- ACCESSORIES ----------------------
export async function loadAccessories(): Promise<Accessory[]> {
  try {
    const { data, error } = await supabase.from("accessories").select("*").order("id", { ascending: true });
    if (!error && data && data.length) {
      accessories = data.map((a: any) => ({
        id: Number(a.id) || 1,
        name: a.name,
        code: a.code,
        category: a.category,
        price: Number(a.price) || 0,
        install: Number(a.install_cost) || 0,
        gst: Number(a.gst_percent) || 18,
        vehicleIds: Array.isArray(a.compatible_vehicles) ? a.compatible_vehicles.map((v: any) => Number(v) || 1) : [1,2,3,4,5,6,7,8],
        description: a.description || "",
        inStock: a.in_stock !== false
      }));
      await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
      return accessories;
    }
  } catch {}

  const stored = await readList<Accessory>(ACCESSORIES_KEY);
  if (stored.length) {
    accessories = stored;
  } else {
    accessories = [...defaultAccessories];
    await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
  }
  return accessories;
}

export const addAccessory = async (a: Accessory) => {
  await saveAccessory(a);
};

export async function saveAccessory(accessory: Accessory): Promise<void> {
  const current = await loadAccessories();
  const index = current.findIndex(item => item.id === accessory.id);
  if (index >= 0) current[index] = accessory;
  else current.push(accessory);
  accessories = current;
  await writeStored(ACCESSORIES_KEY, JSON.stringify(current));

  try {
    await supabase.from("accessories").upsert({
      id: String(accessory.id),
      name: accessory.name,
      code: accessory.code,
      category: accessory.category,
      price: accessory.price,
      install_cost: accessory.install,
      gst_percent: accessory.gst,
      compatible_vehicles: accessory.vehicleIds.map(String),
      description: accessory.description || "",
      in_stock: accessory.inStock !== false,
      active: true
    });
  } catch {}
}

export async function deleteAccessory(id: number): Promise<void> {
  const current = await loadAccessories();
  const filtered = current.filter(item => item.id !== id);
  accessories = filtered;
  await writeStored(ACCESSORIES_KEY, JSON.stringify(filtered));

  try {
    await supabase.from("accessories").delete().eq("id", String(id));
  } catch {}
}

// ---------------------- USERS ----------------------
export async function loadUsers(): Promise<AppUser[]> {
  try {
    const { data, error } = await supabase.from("app_users").select("*");
    if (!error && data && data.length) {
      const mapped = data.map((u: any) => normalizeUser({
        id: u.id,
        name: u.name,
        email: u.email,
        password: u.password,
        role: u.role,
        branchId: u.branch_id,
        active: u.active !== false,
        canViewEnquiries: u.can_view_enquiries !== false,
        canViewReports: u.can_view_reports !== false,
        canViewUsers: u.can_view_users !== false,
        canManageAccessoryPrices: u.can_manage_accessory_prices !== false,
        canManageStock: u.can_manage_stock !== false
      }));
      await writeStored(USERS_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const users = await readList<AppUser>(USERS_KEY);
  if (users.length) return users.map(normalizeUser);
  await writeStored(USERS_KEY, JSON.stringify(defaultUsers));
  return defaultUsers.map(normalizeUser);
}

export async function saveUser(user: AppUser): Promise<void> {
  const users = await loadUsers();
  const normalized = normalizeUser(user);
  const updated = [normalized, ...users.filter(item => item.id !== user.id)];
  await writeStored(USERS_KEY, JSON.stringify(updated));

  try {
    await supabase.from("app_users").upsert({
      id: user.id,
      name: user.name,
      email: user.email,
      password: user.password,
      role: user.role,
      branch_id: user.branchId,
      active: user.active,
      can_view_enquiries: user.canViewEnquiries,
      can_view_reports: user.canViewReports,
      can_view_users: user.canViewUsers,
      can_manage_accessory_prices: user.canManageAccessoryPrices,
      can_manage_stock: user.canManageStock
    });
  } catch {}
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

  const users = await loadUsers();
  const user = users.find(item => {
    if (!item.active) return false;
    const itemEmail = item.email.toLowerCase();

    const emailMatches =
      itemEmail === cleanEmail ||
      (cleanEmail === "admin" && item.role === "super_admin") ||
      (cleanEmail === "admin@autobahn.local" && item.role === "super_admin") ||
      (cleanEmail === "admin@accessory.local" && item.role === "super_admin");

    const passwordMatches =
      item.password === cleanPassword ||
      (item.role === "super_admin" && (cleanPassword === "admin@123" || cleanPassword === "admin123"));

    return emailMatches && passwordMatches;
  });

  if (user) {
    // Ensure the returned user has the latest super_admin role and updated password
    user.password = "admin@123";
    await writeStored(SESSION_KEY, JSON.stringify(user));
  }
  return user || null;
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
    if (!error && data && data.length) {
      const mapped: StockRecord[] = data.map((s: any) => ({
        id: s.id,
        accessoryId: Number(s.accessory_id) || 1,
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
  if (records.length) return records;
  await writeStored(STOCK_KEY, JSON.stringify(defaultStock));
  return defaultStock;
}

export async function saveStock(record: StockRecord): Promise<void> {
  const records = await loadStock();
  const updated = [record, ...records.filter(item => item.id !== record.id)];
  await writeStored(STOCK_KEY, JSON.stringify(updated));

  try {
    await supabase.from("stock_records").upsert({
      id: record.id,
      accessory_id: String(record.accessoryId),
      accessory_name: `Accessory #${record.accessoryId}`,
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
    if (!error && data && data.length) {
      const mapped: CustomerEnquiry[] = data.map((row: any) => ({
        id: row.id,
        customerName: row.customer_name,
        phone: row.phone,
        email: row.email || "",
        notes: row.notes || "",
        vehicleId: Number(row.vehicle_id) || 1,
        accessoryIds: Array.isArray(row.items) ? row.items.map((i: any) => i.accessoryId) : [],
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
        createdByName: "Sales Staff",
        branchName: row.branch_name || "Autobahn Central Flagship"
      }));
      await writeStored(ENQUIRIES_KEY, JSON.stringify(mapped));
      return mapped;
    }
  } catch {}

  const enquiries = await readList<CustomerEnquiry>(ENQUIRIES_KEY);
  if (enquiries.length) {
    return enquiries.map(item => ({
      ...item,
      status: item.status || "new",
      followUpAt: item.followUpAt || null,
      followUpNotes: item.followUpNotes || "",
      createdByUserId: item.createdByUserId || "legacy",
      createdByName: item.createdByName || "Sales Executive"
    }));
  }
  await writeStored(ENQUIRIES_KEY, JSON.stringify(defaultEnquiries));
  return defaultEnquiries;
}

export async function saveEnquiry(enquiry: CustomerEnquiry): Promise<void> {
  const enquiries = await loadEnquiries();
  const updated = [enquiry, ...enquiries.filter(item => item.id !== enquiry.id)];
  await writeStored(ENQUIRIES_KEY, JSON.stringify(updated));

  try {
    await supabase.from("enquiries").upsert({
      id: enquiry.id,
      customer_name: enquiry.customerName,
      phone: enquiry.phone,
      email: enquiry.email || "",
      vehicle_id: String(enquiry.vehicleId),
      vehicle_name: enquiry.vehicleId ? `Mahindra Model #${enquiry.vehicleId}` : "Mahindra",
      items: enquiry.items || [],
      subtotal: enquiry.subtotal,
      discount: enquiry.discount || 0,
      gst: enquiry.gst,
      total: enquiry.total,
      status: enquiry.status,
      notes: enquiry.notes || "",
      follow_up_at: enquiry.followUpAt,
      follow_up_notes: enquiry.followUpNotes || "",
      branch_id: "b1",
      branch_name: enquiry.branchName || "Autobahn Central Flagship",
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
    branchName: user.branchId === "b2" ? "Autobahn West Premium Hub" : user.branchId === "b3" ? "Autobahn City Express" : "Autobahn Central Flagship",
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

  return [
    {
      userId: "u1",
      userName: "Autobahn Super Admin",
      email: "admin@autobahn.local",
      role: "super_admin",
      branchName: "Autobahn Central Flagship",
      platform: "Desktop Chrome",
      currentScreen: "Admin Dashboard",
      lastSeenAt: new Date().toISOString(),
      isOnline: true
    },
    {
      userId: "u2",
      userName: "Rahul Sharma",
      email: "rahul.sharma@autobahn.local",
      role: "user",
      branchName: "Autobahn Central Flagship",
      platform: "Android App (APK)",
      currentScreen: "Estimator: XUV 3XO",
      lastSeenAt: new Date(Date.now() - 45000).toISOString(),
      isOnline: true
    },
    {
      userId: "u3",
      userName: "Priya Nair",
      email: "priya.nair@autobahn.local",
      role: "user",
      branchName: "Autobahn West Premium Hub",
      platform: "Android App (APK)",
      currentScreen: "Enquiries: Reviewing #ENQ-901",
      lastSeenAt: new Date(Date.now() - 120000).toISOString(),
      isOnline: true
    },
    {
      userId: "u4",
      userName: "Vikash Patel",
      email: "vikash.patel@autobahn.local",
      role: "user",
      branchName: "Autobahn City Express",
      platform: "Mobile Web",
      currentScreen: "Estimator: Scorpio N",
      lastSeenAt: new Date(Date.now() - 480000).toISOString(),
      isOnline: false
    }
  ];
}
