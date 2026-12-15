import {
  Accessory,
  StockRecord,
  deleteStock,
  loadStock,
  saveStock
} from "../../data/store";

export { loadStock, saveStock, deleteStock, type StockRecord };

export function computeStockTotals(records: StockRecord[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const r of records) {
    const key = String(r.accessoryId);
    totals[key] = (totals[key] || 0) + (Number(r.quantity) || 0);
  }
  return totals;
}

export function validateStockTransfer(
  availableUnits: number,
  requestedUnits: number
): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(requestedUnits) || requestedUnits <= 0) {
    return { ok: false, reason: "Transfer quantity must be greater than 0." };
  }
  if (requestedUnits > Math.max(0, availableUnits)) {
    return {
      ok: false,
      reason: `Insufficient stock: only ${Math.max(0, availableUnits)} units available.`
    };
  }
  return { ok: true };
}

export function computeInventoryValuation(
  accessories: Accessory[],
  totals: Record<string, number>
): number {
  return accessories.reduce((sum, acc) => {
    const units = Math.max(0, totals[String(acc.id)] || 0);
    return sum + units * (Number(acc.price) || 0);
  }, 0);
}

export function getLowStockAccessories(
  accessories: Accessory[],
  totals: Record<string, number>,
  threshold = 3
): Accessory[] {
  return accessories.filter((acc) => (totals[String(acc.id)] || 0) <= threshold);
}
