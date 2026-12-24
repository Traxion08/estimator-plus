import AsyncStorage from "@react-native-async-storage/async-storage";

const TARGETS_STORAGE_KEY = "autobahn_sales_targets_v1";
const CONGRATS_SHOWN_KEY = "autobahn_target_congrats_shown_v1";

export type TargetScope = "branch" | "executive";

export interface SalesTarget {
  id: string;
  month: string; // "YYYY-MM"
  scope: TargetScope;
  branchId?: string;
  branchName?: string;
  userId?: string;
  userName?: string;
  targetAmount: number;
  updatedBy: string;
  updatedAt: string;
}

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export async function loadTargets(month?: string): Promise<SalesTarget[]> {
  try {
    const raw = await AsyncStorage.getItem(TARGETS_STORAGE_KEY);
    const list: SalesTarget[] = raw ? JSON.parse(raw) : [];
    if (month) return list.filter((t) => t.month === month);
    return list;
  } catch {
    return [];
  }
}

export async function saveTarget(
  target: Omit<SalesTarget, "id" | "updatedAt"> & { id?: string }
): Promise<SalesTarget> {
  const all = await loadTargets();
  const matchIdx = all.findIndex((t) => {
    if (target.id && t.id === target.id) return true;
    if (t.month !== target.month || t.scope !== target.scope) return false;
    if (target.scope === "branch") return String(t.branchId) === String(target.branchId);
    return String(t.userId) === String(target.userId);
  });

  const saved: SalesTarget = {
    id:
      matchIdx >= 0
        ? all[matchIdx].id
        : target.id || `tgt-${target.scope}-${target.month}-${Date.now()}`,
    month: target.month,
    scope: target.scope,
    branchId: target.branchId,
    branchName: target.branchName,
    userId: target.userId,
    userName: target.userName,
    targetAmount: Math.max(0, Number(target.targetAmount) || 0),
    updatedBy: target.updatedBy,
    updatedAt: new Date().toISOString(),
  };

  if (matchIdx >= 0) {
    all[matchIdx] = saved;
  } else {
    all.push(saved);
  }

  await AsyncStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(all));
  return saved;
}

export async function hasShownCongrats(userId: string, month: string): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(CONGRATS_SHOWN_KEY);
    const map: Record<string, boolean> = raw ? JSON.parse(raw) : {};
    return Boolean(map[`${userId}_${month}`]);
  } catch {
    return false;
  }
}

export async function markCongratsShown(userId: string, month: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CONGRATS_SHOWN_KEY);
    const map: Record<string, boolean> = raw ? JSON.parse(raw) : {};
    map[`${userId}_${month}`] = true;
    await AsyncStorage.setItem(CONGRATS_SHOWN_KEY, JSON.stringify(map));
  } catch {}
}
