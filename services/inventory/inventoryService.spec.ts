/// <reference path="../../backend/node_modules/@types/jest/index.d.ts" />
jest.mock("../../data/store", () => ({}));

import {
  computeInventoryValuation,
  computeStockTotals,
  getLowStockAccessories,
  validateStockTransfer
} from "./inventoryService";
import { Accessory, StockRecord } from "../../data/store";

describe("inventoryService", () => {
  const accessories: Accessory[] = [
    { id: "a1", name: "Mat", code: "M1", category: "Interior", price: 1000, install: 0, gst: 18, vehicleIds: [] },
    { id: "a2", name: "Visor", code: "V1", category: "Exterior", price: 500, install: 0, gst: 18, vehicleIds: [] }
  ];

  it("computes stock totals across inward, deduction, and transfer records", () => {
    const records: StockRecord[] = [
      { id: "1", accessoryId: "a1", quantity: 10, supplier: "OEM", receivedAt: "2026-12-01", reference: "PO1", notes: "" },
      { id: "2", accessoryId: "a1", quantity: -3, supplier: "Transfer", receivedAt: "2026-12-02", reference: "TRF1", notes: "" },
      { id: "3", accessoryId: "a2", quantity: 2, supplier: "OEM", receivedAt: "2026-12-01", reference: "PO2", notes: "" }
    ];
    const totals = computeStockTotals(records);
    expect(totals["a1"]).toBe(7);
    expect(totals["a2"]).toBe(2);
    expect(computeInventoryValuation(accessories, totals)).toBe(8000);
    expect(getLowStockAccessories(accessories, totals, 3).map(a => a.id)).toEqual(["a2"]);
  });

  it("rejects zero/negative and insufficient stock transfers", () => {
    expect(validateStockTransfer(5, 0).ok).toBe(false);
    expect(validateStockTransfer(5, -2).ok).toBe(false);
    expect(validateStockTransfer(5, 6).ok).toBe(false);
    expect(validateStockTransfer(5, 5).ok).toBe(true);
  });
});
