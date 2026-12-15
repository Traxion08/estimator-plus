/// <reference path="../../backend/node_modules/@types/jest/index.d.ts" />
import { calculateEstimate } from "./estimateCalculator";
import { Accessory } from "../../data/store";

const makeAccessory = (overrides: Partial<Accessory> = {}): Accessory => ({
  id: "acc-1",
  name: "7D Floor Mat",
  code: "MAT-01",
  category: "Interior",
  price: 1000,
  install: 200,
  gst: 18,
  vehicleIds: ["v1"],
  ...overrides
});

describe("estimateCalculator", () => {
  it("computes item total, installation total, GST, and grand total without discount", () => {
    const result = calculateEstimate([
      { accessory: makeAccessory({ price: 1000, install: 200, gst: 18 }), quantity: 2 }
    ]);

    expect(result.partsSubtotal).toBe(2000);
    expect(result.labourSubtotal).toBe(400);
    expect(result.taxableAmount).toBe(2400);
    expect(result.approvedDiscount).toBe(0);
    expect(result.netTaxableAmount).toBe(2400);
    expect(result.gstTotal).toBe(432);
    expect(result.grandTotal).toBe(2832);
  });

  it("applies approved discount before GST calculation", () => {
    const result = calculateEstimate(
      [{ accessory: makeAccessory({ price: 1000, install: 0, gst: 18 }), quantity: 1 }],
      200
    );

    expect(result.taxableAmount).toBe(1000);
    expect(result.approvedDiscount).toBe(200);
    expect(result.netTaxableAmount).toBe(800);
    expect(result.gstTotal).toBe(144);
    expect(result.grandTotal).toBe(944);
  });

  it("supports mixed GST rates across accessories", () => {
    const result = calculateEstimate([
      { accessory: makeAccessory({ id: "a1", price: 1000, install: 0, gst: 18 }), quantity: 1 },
      { accessory: makeAccessory({ id: "a2", price: 1000, install: 0, gst: 28 }), quantity: 1 }
    ]);

    expect(result.taxableAmount).toBe(2000);
    expect(result.gstTotal).toBe(460); // 180 + 280
    expect(result.grandTotal).toBe(2460);
  });

  it("uses selectedVariant price when present", () => {
    const acc = makeAccessory({ price: 1000, install: 100, gst: 18 });
    const result = calculateEstimate([
      {
        accessory: acc,
        quantity: 2,
        selectedVariant: { color: "Black", sku: "MAT-BLK", price: 1500 }
      }
    ]);

    expect(result.partsSubtotal).toBe(3000);
    expect(result.labourSubtotal).toBe(200);
    expect(result.taxableAmount).toBe(3200);
    expect(result.gstTotal).toBe(576);
    expect(result.grandTotal).toBe(3776);
  });

  it("clamps negative inputs and oversized discounts safely", () => {
    const result = calculateEstimate(
      [
        { accessory: makeAccessory({ price: -500, install: -50, gst: 18 }), quantity: 1 },
        { accessory: makeAccessory({ id: "a2", price: 500, install: 0, gst: 12 }), quantity: 1 }
      ],
      9999
    );

    expect(result.taxableAmount).toBe(500);
    expect(result.approvedDiscount).toBe(500);
    expect(result.netTaxableAmount).toBe(0);
    expect(result.gstTotal).toBe(0);
    expect(result.grandTotal).toBe(0);
  });

  it("splits GST into CGST + SGST for intrastate and IGST for interstate", () => {
    const item = [{ accessory: makeAccessory({ price: 1000, install: 0, gst: 18 }), quantity: 1 }];
    const intra = calculateEstimate(item, 0, { taxMode: "intrastate" });
    expect(intra.cgstTotal).toBe(90);
    expect(intra.sgstTotal).toBe(90);
    expect(intra.igstTotal).toBe(0);

    const inter = calculateEstimate(item, 0, { taxMode: "interstate" });
    expect(inter.cgstTotal).toBe(0);
    expect(inter.sgstTotal).toBe(0);
    expect(inter.igstTotal).toBe(180);
  });

  it("applies gstRateOverride across the bill when specified", () => {
    const result = calculateEstimate(
      [{ accessory: makeAccessory({ price: 1000, install: 0, gst: 18 }), quantity: 1 }],
      0,
      { taxMode: "intrastate", gstRateOverride: 28 }
    );
    expect(result.gstTotal).toBe(280);
    expect(result.cgstTotal).toBe(140);
    expect(result.sgstTotal).toBe(140);
    expect(result.grandTotal).toBe(1280);
  });
});
