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
  roundOff: number;
  grandTotal: number;
}

function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function parseFiniteNonNegative(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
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
 *   Grand Total = round(Taxable Amount - Discount + GST Amount)
 */
export function calculateEstimate(
  items: EstimateLineInput[],
  rawDiscount = 0,
  options: EstimateCalculationOptions = {}
): EstimateCalculationResult {
  const taxMode: TaxMode = options.taxMode === "interstate" ? "interstate" : "intrastate";
  const overrideRate = parseFiniteNonNegative(options.gstRateOverride);

  const preDiscountLines = items
    .map((entry) => {
      const qty = Math.floor(clampNonNegative(Number(entry.quantity)));
      if (qty <= 0) return null;

      const variantPrice = entry.selectedVariant
        ? parseFiniteNonNegative(entry.selectedVariant.price)
        : null;
      const basePrice = parseFiniteNonNegative(entry.accessory.price) ?? 0;
      const unitPrice = variantPrice !== null ? variantPrice : basePrice;
      const installCharge = parseFiniteNonNegative(entry.accessory.install) ?? 0;
      const defaultRate = parseFiniteNonNegative(entry.accessory.gst) ?? 18;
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
    Math.min(taxableAmount, parseFiniteNonNegative(rawDiscount) ?? 0)
  );
  const netTaxableAmount = roundPaise(Math.max(0, taxableAmount - approvedDiscount));

  let remainingDiscount = approvedDiscount;
  const lines: EstimateLineBreakdown[] = preDiscountLines.map((l, idx) => {
    const isLast = idx === preDiscountLines.length - 1;
    const allocatedDiscount =
      taxableAmount > 0
        ? isLast
          ? roundPaise(Math.min(l.taxableAmount, Math.max(0, remainingDiscount)))
          : roundPaise(Math.min(l.taxableAmount, approvedDiscount * (l.taxableAmount / taxableAmount)))
        : 0;
    remainingDiscount = roundPaise(Math.max(0, remainingDiscount - allocatedDiscount));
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
  const exactTotal = roundPaise(netTaxableAmount + gstTotal);
  const grandTotal = Math.round(exactTotal);
  const roundOff = roundPaise(grandTotal - exactTotal);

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
    roundOff,
    grandTotal
  };
}
