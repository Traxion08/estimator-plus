# Autoestimator — Algorithm Documentation (`ALGORITHM_DOCUMENTATION.md`)

## 1. Estimation & GST Calculation (`services/pricing/estimateCalculator.ts`)
For each selected accessory line item with `quantity > 0`:
- `Unit Price = selectedVariant?.price ?? accessory.price` (clamped `>= 0`)
- `Item Total = Unit Price × Quantity`
- `Installation Total = Installation Charge × Quantity`
- `Taxable Amount = Item Total + Installation Total`
- `Approved Discount = min(Total Taxable Amount, max(0, rawDiscount))`
- Proportional discount allocation per item:
  - `Line Net Taxable = Line Taxable Amount - (Approved Discount × (Line Taxable Amount / Total Taxable Amount))`
  - `Line GST = Line Net Taxable × (accessory.gst / 100)`
- `Grand Total = Math.round(Net Taxable Amount + Sum(Line GST))`

## 2. Inventory Valuation & Stock Balance (`services/inventory/inventoryService.ts`)
- **Available Stock per SKU:** `sum(stock_records.quantity)` across inward (`+`), billing deduction (`-`), manual adjustment (`+/-`), and transfers (`-`).
- **Transfer Validation (`validateStockTransfer`):** Rejects `requestedUnits <= 0` or `requestedUnits > availableUnits`.
- **Inventory Valuation (`computeInventoryValuation`):** `sum(max(0, units) × accessory.price)`.
- **Low-Stock Alert (`getLowStockAccessories`):** Filters items where `units <= threshold` (default `3`).
