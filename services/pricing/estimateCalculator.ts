import { Accessory, AccessoryVariant } from "../../data/store";

export type TaxMode = "intrastate" | "interstate";

export interface EstimateLineInput {
  accessory: Accessory;
  quantity: number;
  selectedVariant?: AccessoryVariant;
}

export interface EstimateCalculationOptions {
  taxMode?: TaxMode;
  gstRateOverride?: number | null;
}

export interface EstimateLineBreakdown {
  accessoryId: string | number;
  name: string;
  unitPrice: number;
  installCharge: number;
  quantity: number;
  gstRate: number;
  itemTotal: number;
  installationTotal: number;
  taxableAmount: number;
  allocatedDiscount: number;
  netTaxableAmount: number;
  gstAmount: number;
  lineTotal: number;
}

export interface EstimateCalculationResult {
  lines: EstimateLineBreakdown[];
  partsSubtotal: number;
  labourSubtotal: number;
  taxableAmount: number;
  approvedDiscount: number;
  netTaxableAmount: number;
  taxMode: TaxMode;
  gstTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  grandTotal: number;
}

function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function roundPaise(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Validates and computes line-item and summary totals for an accessory quotation.
 *
 * Formula per specification:
 *   Item Total = Unit Price * Quantity
 *   Installation Total = Installation Charge * Quantity
 *   Taxable Amount = Item Total + Installation Total
 *   Discount = Approved Discount (clamped to [0, total Taxable Amount])
 *   GST Amount = (Taxable Amount - Discount) * GST Percentage / 100
 *   - Intrastate: CGST = GST / 2, SGST = GST - CGST, IGST = 0
 *   - Interstate: IGST = GST, CGST = 0, SGST = 0
 *   Grand Total = Taxable Amount - Discount + GST Amount
 */
export function calculateEstimate(
  items: EstimateLineInput[],
  rawDiscount = 0,
  options: EstimateCalculationOptions = {}
): EstimateCalculationResult {
  const taxMode: TaxMode = options.taxMode === "interstate" ? "interstate" : "intrastate";
  const hasOverride =
    options.gstRateOverride !== null &&
    options.gstRateOverride !== undefined &&
    Number.isFinite(Number(options.gstRateOverride)) &&
    Number(options.gstRateOverride) >= 0;
  const overrideRate = hasOverride ? Number(options.gstRateOverride) : null;

  const preDiscountLines = items
    .map((entry) => {
      const qty = Math.floor(clampNonNegative(entry.quantity));
      if (qty <= 0) return null;

      const rawUnit =
        entry.selectedVariant && Number.isFinite(Number(entry.selectedVariant.price))
          ? Number(entry.selectedVariant.price)
          : Number(entry.accessory.price);
      const unitPrice = clampNonNegative(rawUnit);
      const installCharge = clampNonNegative(Number(entry.accessory.install));
      const defaultRate =
        Number.isFinite(Number(entry.accessory.gst)) && Number(entry.accessory.gst) >= 0
          ? Number(entry.accessory.gst)
          : 18;
      const gstRate = overrideRate !== null ? overrideRate : defaultRate;

      const itemTotal = roundPaise(unitPrice * qty);
      const installationTotal = roundPaise(installCharge * qty);
      const taxableAmount = roundPaise(itemTotal + installationTotal);

      return {
        accessoryId: entry.accessory.id,
        name: entry.accessory.name,
        unitPrice,
        installCharge,
        quantity: qty,
        gstRate,
        itemTotal,
        installationTotal,
        taxableAmount
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);

  const partsSubtotal = roundPaise(
    preDiscountLines.reduce((sum, l) => sum + l.itemTotal, 0)
  );
  const labourSubtotal = roundPaise(
    preDiscountLines.reduce((sum, l) => sum + l.installationTotal, 0)
  );
  const taxableAmount = roundPaise(partsSubtotal + labourSubtotal);
  const approvedDiscount = roundPaise(
    Math.min(taxableAmount, clampNonNegative(Number(rawDiscount)))
  );
  const netTaxableAmount = roundPaise(Math.max(0, taxableAmount - approvedDiscount));

  const lines: EstimateLineBreakdown[] = preDiscountLines.map((l) => {
    const share = taxableAmount > 0 ? l.taxableAmount / taxableAmount : 0;
    const allocatedDiscount = roundPaise(approvedDiscount * share);
    const lineNetTaxable = roundPaise(Math.max(0, l.taxableAmount - allocatedDiscount));
    const gstAmount = roundPaise((lineNetTaxable * l.gstRate) / 100);
    const lineTotal = roundPaise(lineNetTaxable + gstAmount);

    return {
      ...l,
      allocatedDiscount,
      netTaxableAmount: lineNetTaxable,
      gstAmount,
      lineTotal
    };
  });

  const gstTotal = roundPaise(lines.reduce((sum, l) => sum + l.gstAmount, 0));
  const cgstTotal = taxMode === "intrastate" ? roundPaise(gstTotal / 2) : 0;
  const sgstTotal = taxMode === "intrastate" ? roundPaise(gstTotal - cgstTotal) : 0;
  const igstTotal = taxMode === "interstate" ? gstTotal : 0;
  const grandTotal = Math.round(netTaxableAmount + gstTotal);

  return {
    lines,
    partsSubtotal,
    labourSubtotal,
    taxableAmount,
    approvedDiscount,
    netTaxableAmount,
    taxMode,
    gstTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    grandTotal
  };
}
