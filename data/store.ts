import { Platform } from "react-native";

export type Vehicle = {
  id: number; model: string; variant: string; year: number;
};
export type Accessory = {
  id: number; name: string; code: string; category: string;
  price: number; install: number; gst: number; vehicleIds: number[];
};
export type StockRecord = {
  id: string; accessoryId: number; quantity: number; supplier: string;
  receivedAt: string; reference: string; notes: string;
};
export type CustomerEnquiry = {
  id: string; customerName: string; phone: string; email: string;
  notes: string; vehicleId: number; accessoryIds: number[];
  subtotal: number; gst: number; total: number; createdAt: string;
  status: "new" | "follow_up" | "contacted" | "closed";
  followUpAt: string | null; followUpNotes: string;
  createdByUserId: string; createdByName: string;
};
export type UserRole = "super_admin" | "admin" | "user";
export type AppUser = {
  id: string; name: string; email: string; password: string;
  role: UserRole; branchId: string | null; active: boolean;
  canViewEnquiries: boolean;
  canViewReports: boolean;
  canViewUsers: boolean;
  canManageAccessoryPrices: boolean;
  canManageStock: boolean;
};
export type Branch = { id: string; name: string; city: string; active: boolean };

export const vehicles: Vehicle[] = [
  { id: 1, model: "XUV 3XO", variant: "AX5 Petrol AT", year: 2026 },
  { id: 2, model: "XUV 3XO", variant: "MX2 Petrol MT", year: 2026 },
  { id: 3, model: "Scorpio N", variant: "Z8 Diesel AT", year: 2026 }
];

export const accessories: Accessory[] = [
  { id: 1, name: "Floor Mat", code: "MAT-XUV3XO", category: "Interior", price: 4500, install: 0, gst: 18, vehicleIds: [1,2,3] },
  { id: 2, name: "Seat Cover", code: "SC-XUV3XO", category: "Interior", price: 12000, install: 500, gst: 18, vehicleIds: [1,2,3] },
  { id: 3, name: "Door Visor", code: "DV-XUV3XO", category: "Exterior", price: 2500, install: 250, gst: 18, vehicleIds: [1,2,3] },
  { id: 4, name: "Dash Camera", code: "DC-001", category: "Electronics", price: 8500, install: 250, gst: 18, vehicleIds: [1,2] },
  { id: 5, name: "Body Cover", code: "BC-001", category: "Exterior", price: 3200, install: 0, gst: 18, vehicleIds: [1,2,3] },
  { id: 6, name: "Mud Flap Set", code: "MF-001", category: "Exterior", price: 1800, install: 200, gst: 18, vehicleIds: [1,2,3] }
];

export const addVehicle = (v: Vehicle) => vehicles.push(v);
export const addAccessory = async (a: Accessory) => {
  accessories.push(a);
  await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
};

const USERS_KEY = "accessory-estimator-users";
const BRANCHES_KEY = "accessory-estimator-branches";
const SESSION_KEY = "accessory-estimator-session";
const ENQUIRIES_KEY = "accessory-estimator-enquiries";
const ACCESSORIES_KEY = "accessory-estimator-accessories";
const STOCK_KEY = "accessory-estimator-stock";

async function readStored(key: string): Promise<string | null> {
  if (Platform.OS === "web") return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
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
  return value ? JSON.parse(value) as T[] : [];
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

export async function loadUsers(): Promise<AppUser[]> {
  const users = await readList<AppUser>(USERS_KEY);
  if (users.length) return users.map(normalizeUser);
  const initial: AppUser = {
    id: "super-admin", name: "Super Admin", email: "admin@accessory.local", password: "admin123",
    role: "super_admin", branchId: null, active: true, canViewEnquiries: true, canViewReports: true,
    canViewUsers: true, canManageAccessoryPrices: true, canManageStock: true
  };
  await writeStored(USERS_KEY, JSON.stringify([initial]));
  return [initial];
}

export async function saveUser(user: AppUser): Promise<void> {
  const users = await loadUsers();
  const normalized = normalizeUser(user);
  await writeStored(USERS_KEY, JSON.stringify([normalized, ...users.filter(item => item.id !== user.id)]));
}

export async function loadAccessories(): Promise<Accessory[]> {
  const stored = await readList<Accessory>(ACCESSORIES_KEY);
  if (stored.length) {
    accessories.splice(0, accessories.length, ...stored);
  } else {
    await writeStored(ACCESSORIES_KEY, JSON.stringify(accessories));
  }
  return accessories;
}

export async function saveAccessory(accessory: Accessory): Promise<void> {
  const current = await loadAccessories();
  const index = current.findIndex(item => item.id === accessory.id);
  if (index >= 0) current[index] = accessory;
  else current.push(accessory);
  await writeStored(ACCESSORIES_KEY, JSON.stringify(current));
}

export async function loadStock(): Promise<StockRecord[]> {
  return readList<StockRecord>(STOCK_KEY);
}

export async function saveStock(record: StockRecord): Promise<void> {
  const records = await loadStock();
  await writeStored(STOCK_KEY, JSON.stringify([record, ...records.filter(item => item.id !== record.id)]));
}

export async function deleteStock(id: string): Promise<void> {
  const records = await loadStock();
  await writeStored(STOCK_KEY, JSON.stringify(records.filter(item => item.id !== id)));
}

export async function authenticate(email: string, password: string): Promise<AppUser | null> {
  const user = (await loadUsers()).find(item => item.active && item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password);
  if (user) await writeStored(SESSION_KEY, JSON.stringify(user));
  return user || null;
}

export async function loadSession(): Promise<AppUser | null> {
  const value = await readStored(SESSION_KEY);
  if (!value) return null;
  const user = JSON.parse(value) as AppUser;
  return normalizeUser(user);
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.removeItem(SESSION_KEY);
    return;
  }
  const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function loadBranches(): Promise<Branch[]> {
  return readList<Branch>(BRANCHES_KEY);
}

export async function saveBranch(branch: Branch): Promise<void> {
  const branches = await loadBranches();
  await writeStored(BRANCHES_KEY, JSON.stringify([branch, ...branches.filter(item => item.id !== branch.id)]));
}

async function readStoredEnquiries(): Promise<string | null> {
  return readStored(ENQUIRIES_KEY);
}

async function writeStoredEnquiries(value: string): Promise<void> {
  await writeStored(ENQUIRIES_KEY, value);
}

export async function loadEnquiries(): Promise<CustomerEnquiry[]> {
  const value = await readStoredEnquiries();
  const enquiries = value ? JSON.parse(value) as Partial<CustomerEnquiry>[] : [];
  return enquiries.map(item => ({ ...item, status: item.status || "new", followUpAt: item.followUpAt || null, followUpNotes: item.followUpNotes || "", createdByUserId: item.createdByUserId || "legacy", createdByName: item.createdByName || "Imported enquiry" } as CustomerEnquiry));
}

export async function saveEnquiry(enquiry: CustomerEnquiry): Promise<void> {
  const enquiries = await loadEnquiries();
  await writeStoredEnquiries(JSON.stringify([enquiry, ...enquiries.filter(item => item.id !== enquiry.id)]));
}
