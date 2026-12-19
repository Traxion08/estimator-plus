import * as XLSX from "xlsx";
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Accessory, StockRecord, saveAccessory, saveStock, loadAccessories, loadStock } from "../data/store";

export type DealershipSegment = "passenger" | "commercial" | "ev" | "xmart" | "all";

export type ParsedInventoryRow = {
  rawRowNumber: number;
  code: string;
  name: string;
  category: string;
  segment: DealershipSegment;
  compatibleVehicles: string[];
  stockQuantity: number;
  price: number;
  install: number;
  gst: number;
  supplier: string;
  reference: string;
  notes: string;
  isValid: boolean;
  validationError?: string;
};

export type ExcelParseSummary = {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  totalStockUnits: number;
  totalInventoryValue: number;
  segmentCounts: {
    passenger: number;
    commercial: number;
    ev: number;
    xmart: number;
  };
  rows: ParsedInventoryRow[];
};

/**
 * Normalizes user-entered segment strings to standard enum.
 */
export function normalizeSegment(val: any): DealershipSegment {
  if (!val) return "passenger";
  const s = String(val).trim().toLowerCase();
  if (s.includes("comm") || s === "cv" || s.includes("truck") || s.includes("pickup") || s.includes("bolero pik-up")) {
    return "commercial";
  }
  if (s.includes("ev") || s.includes("electr") || s.includes("battery")) {
    return "ev";
  }
  if (s.includes("xmart") || s.includes("x-mart") || s.includes("used") || s.includes("pre-owned") || s.includes("exchange") || s.includes("resale")) {
    return "xmart";
  }
  if (s === "all" || s.includes("universal") || s.includes("both")) {
    return "all";
  }
  return "passenger";
}

/**
 * Format segment for UI display
 */
export function getSegmentBadge(segment: DealershipSegment) {
  switch (segment) {
    case "commercial":
      return { label: "Commercial CV", icon: "bus-outline", color: "#F59E0B", bg: "rgba(245, 158, 11, 0.12)" };
    case "ev":
      return { label: "Electric EV", icon: "flash-outline", color: "#10B981", bg: "rgba(16, 185, 129, 0.12)" };
    case "xmart":
      return { label: "X-MART Pre-Owned", icon: "repeat-outline", color: "#8B5CF6", bg: "rgba(139, 92, 246, 0.12)" };
    case "all":
      return { label: "Universal / Multi", icon: "grid-outline", color: "#EC4899", bg: "rgba(236, 72, 153, 0.12)" };
    default:
      return { label: "Passenger PV", icon: "car-sport-outline", color: "#3B82F6", bg: "rgba(59, 130, 246, 0.12)" };
  }
}

/**
 * Generates and downloads the official Autobahn Mahindra Inventory Excel Template (.xlsx)
 * Includes pre-populated sample rows for Passenger, Commercial, EV, and X-MART segments.
 */
export async function downloadInventoryExcelTemplate(): Promise<void> {
  const wb = XLSX.utils.book_new();

  const headers = [
    "Part SKU *",
    "Accessory Name *",
    "Category *",
    "Dealership Segment *",
    "Compatible Vehicles",
    "Inward Stock Qty *",
    "Selling Price INR *",
    "Install Cost INR",
    "GST Rate %",
    "Supplier / Vendor",
    "PO Reference",
    "Description / Technical Notes"
  ];

  const sampleRows = [
    headers,
    [
      "AX-TR-101",
      "Thar Roxx Heavy Duty Side Footsteps",
      "Exterior",
      "Passenger",
      "Thar Roxx, Thar 3-Door",
      15,
      14500,
      800,
      18,
      "Mahindra OEM Central Logistics",
      "PO-2026-NOV-01",
      "High-tensile black powder-coated steel with anti-slip tread"
    ],
    [
      "AX-SN-202",
      "Scorpio-N Premium 7D Waterproof Floor Mats",
      "Interior",
      "Passenger",
      "Scorpio-N",
      25,
      6800,
      200,
      18,
      "Autobahn Central Spares Hub",
      "PO-2026-NOV-01",
      "Laser-measured precision fitment, raised edges, easy wipe clean"
    ],
    [
      "AX-X7-303",
      "XUV700 Integrated Dual 4K Dashcam System",
      "Electronics",
      "Passenger",
      "XUV700",
      10,
      12500,
      650,
      18,
      "Mahindra Tech Logistics",
      "PO-2026-NOV-01",
      "Front & rear dual recording with night vision and WiFi app link"
    ],
    [
      "CV-BP-401",
      "Bolero Pik-Up Heavy Duty Steel Bull Bar",
      "Protection",
      "Commercial",
      "Bolero Pik-Up, Bolero Maxx Pik-Up",
      30,
      8200,
      750,
      18,
      "Autobahn CV Ambattkavu Logistics",
      "PO-2026-CV-11",
      "Heavy gauge reinforced tubular steel bumper protection with tow hook"
    ],
    [
      "CV-BX-402",
      "Bolero Maxx HD Ribbed Cargo Bed Liner",
      "Protection",
      "Commercial",
      "Bolero Maxx Pik-Up, Supro Cargo",
      20,
      16500,
      1200,
      18,
      "Autobahn CV Ambattkavu Logistics",
      "PO-2026-CV-11",
      "UV-treated heavy duty high-density polyethylene drop-in bed liner"
    ],
    [
      "EV-X4-501",
      "XUV400 EV Fast Home Wallbox Charger 7.2 kW",
      "Electronics",
      "EV",
      "XUV400 EV, BE 6e",
      12,
      32000,
      1500,
      18,
      "Autobahn EV Hub Maradu Logistics",
      "PO-2026-EV-09",
      "Type 2 AC fast wallbox charger with RFID access and smart LED display"
    ],
    [
      "EV-TR-502",
      "Treo All-Weather Vinyl Passenger Canopy",
      "Exterior",
      "EV",
      "Treo, Treo Zor",
      18,
      5400,
      350,
      18,
      "Autobahn EV Hub Maradu Logistics",
      "PO-2026-EV-09",
      "Waterproof reinforced heavy grade vinyl passenger weather shield"
    ],
    [
      "XM-RF-601",
      "X-MART Certified Multi-Fit Leatherette Seat Refurb Kit",
      "Interior",
      "X-MART",
      "All X-MART Pre-Owned, Scorpio, XUV500",
      40,
      7500,
      500,
      18,
      "Autobahn X-MART Kalamassery",
      "PO-2026-XM-03",
      "Premium black breathable leatherette multi-fit seat reconditioning set"
    ],
    [
      "XM-CC-602",
      "X-MART Pre-Delivery 9H Ceramic Coating Detailing Pack",
      "Car Care",
      "X-MART",
      "All X-MART Pre-Owned",
      50,
      3200,
      0,
      18,
      "Autobahn X-MART Kalamassery",
      "PO-2026-XM-03",
      "9H nano ceramic paint protectant kit + interior sanitization spray"
    ]
  ];

  const wsTemplate = XLSX.utils.aoa_to_sheet(sampleRows);
  wsTemplate["!cols"] = [
    { wch: 15 }, // SKU
    { wch: 38 }, // Name
    { wch: 14 }, // Category
    { wch: 20 }, // Segment
    { wch: 30 }, // Compatible Vehicles
    { wch: 18 }, // Inward Stock Qty
    { wch: 18 }, // Selling Price
    { wch: 16 }, // Install Cost
    { wch: 12 }, // GST %
    { wch: 30 }, // Supplier
    { wch: 18 }, // PO Reference
    { wch: 45 }  // Notes
  ];

  XLSX.utils.book_append_sheet(wb, wsTemplate, "Inventory_Template");

  // Sheet 2: Guidelines
  const guideRows = [
    ["AUTOBAHN MAHINDRA - INVENTORY IMPORT GUIDE & SPECIFICATION"],
    [""],
    ["COLUMN", "REQUIRED", "ACCEPTED VALUES", "DESCRIPTION"],
    ["Part SKU *", "YES", "Unique alphanumeric string (e.g., AX-TR-101)", "Unique manufacturer or dealer part number. Used as primary key."],
    ["Accessory Name *", "YES", "Text (e.g. Thar Roxx Footsteps)", "Complete commercial name of the accessory."],
    ["Category *", "YES", "Interior, Exterior, Electronics, Protection, Styling, Car Care", "Main showroom accessory category."],
    ["Dealership Segment *", "YES", "Passenger, Commercial, EV, X-MART, Universal", "Target branch segment: Passenger Vehicles, Commercial CV (Ambattkavu), EV Hub, or X-MART Pre-Owned."],
    ["Compatible Vehicles", "NO", "Comma-separated vehicle model names", "e.g. 'Thar Roxx, Scorpio-N' or 'Bolero Pik-Up' or 'All X-MART Pre-Owned'."],
    ["Inward Stock Qty *", "YES", "Positive integer (e.g. 15)", "Quantity received in this stock batch to be logged into warehouse."],
    ["Selling Price INR *", "YES", "Numeric (e.g. 14500)", "Retail price of the accessory (excluding install)."],
    ["Install Cost INR", "NO", "Numeric (default 0)", "Showroom fitting and labour charges."],
    ["GST Rate %", "NO", "Numeric (default 18)", "Applicable GST percentage (e.g. 18 or 28)."],
    ["Supplier / Vendor", "NO", "Text (e.g. Mahindra OEM)", "Originating logistics distributor or vendor."],
    ["PO Reference", "NO", "Text (e.g. PO-2026-NOV-01)", "Purchase order / consignment invoice batch identifier."],
    ["Description / Technical Notes", "NO", "Text", "Fitment notes, specs, material details."],
    [""],
    ["DEALERSHIP BRANCH SEGMENTS COVERAGE:"],
    ["1. Passenger (PV)", "", "Autobahn Q1 Kochi & Autobahn Kottayam", "Thar Roxx, Scorpio-N, XUV700, Thar 3D, Bolero Neo"],
    ["2. Commercial (CV)", "", "Autobahn Mahindra CV Ambattkavu", "Bolero Pik-Up, Bolero Maxx Pik-Up, Supro Cargo, Furio"],
    ["3. Electric (EV)", "", "Autobahn EV Hub Maradu", "XUV400 EV, BE 6e, Treo 3W, Treo Zor"],
    ["4. X-MART Pre-Owned", "", "Autobahn X-MART Kalamassery", "Exchange refurbishments, multi-fit kits, reconditioning packs"]
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 35 }, { wch: 55 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Segment_And_Guide");

  const filename = "Autobahn_Mahindra_Inventory_Template.xlsx";

  if (Platform.OS === "web") {
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  // React Native Mobile
  const wboutBase64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
  const uri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, wboutBase64, {
    encoding: FileSystem.EncodingType.Base64
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      dialogTitle: "Autobahn Inventory Template"
    });
  }
}

/**
 * Parses raw ArrayBuffer or Uint8Array of an Excel or CSV file.
 * Returns normalized items and summary metrics.
 */
export async function parseInventoryExcelData(
  data: ArrayBuffer | Uint8Array,
  fileName = "uploaded_file.xlsx"
): Promise<ExcelParseSummary> {
  const wb = XLSX.read(data, { type: "array" });
  const sheetName = wb.SheetNames.includes("Inventory_Template")
    ? "Inventory_Template"
    : wb.SheetNames[0];

  const ws = wb.Sheets[sheetName];
  if (!ws) {
    throw new Error("No readable worksheet found in the uploaded workbook.");
  }

  // Parse as array of rows
  const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  if (rawRows.length < 2) {
    throw new Error("The spreadsheet is empty or has no data rows beneath the header.");
  }

  // Find header row (first row with SKU/Part or Name)
  let headerIndex = -1;
  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const rowStr = rawRows[i].map(c => String(c).toLowerCase()).join(" ");
    if (rowStr.includes("sku") || rowStr.includes("code") || rowStr.includes("part") || rowStr.includes("name")) {
      headerIndex = i;
      break;
    }
  }

  if (headerIndex === -1) {
    headerIndex = 0; // Default to row 0
  }

  const headerRow = rawRows[headerIndex].map(h => String(h).trim().toLowerCase());

  // Map header column indices
  const getCol = (patterns: string[]): number => {
    return headerRow.findIndex(h => patterns.some(p => h.includes(p)));
  };

  const colSku = getCol(["sku", "code", "part"]);
  const colName = getCol(["name", "accessory", "item", "title"]);
  const colCat = getCol(["category", "group", "type"]);
  const colSeg = getCol(["segment", "division", "vehicle type", "market"]);
  const colVehicles = getCol(["compatible", "vehicle", "models", "fitment"]);
  const colQty = getCol(["qty", "quantity", "stock", "units", "count"]);
  const colPrice = getCol(["price", "mrp", "rate", "selling", "cost"]);
  const colInstall = getCol(["install", "labour", "fitting"]);
  const colGst = getCol(["gst", "tax", "%"]);
  const colSupplier = getCol(["supplier", "vendor", "distributor"]);
  const colRef = getCol(["ref", "po", "batch", "invoice"]);
  const colNotes = getCol(["note", "desc", "remark", "detail"]);

  const parsedRows: ParsedInventoryRow[] = [];
  const segmentCounts = { passenger: 0, commercial: 0, ev: 0, xmart: 0 };
  let totalStockUnits = 0;
  let totalInventoryValue = 0;
  const seenSkus = new Set<string>();

  for (let r = headerIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.length === 0 || row.every(cell => String(cell).trim() === "")) {
      continue; // Skip empty row
    }

    const code = colSku >= 0 ? String(row[colSku] || "").trim() : "";
    const name = colName >= 0 ? String(row[colName] || "").trim() : "";
    const category = colCat >= 0 ? String(row[colCat] || "").trim() || "Exterior" : "Exterior";
    const rawSeg = colSeg >= 0 ? row[colSeg] : "Passenger";
    const segment = normalizeSegment(rawSeg);

    const rawVehicles = colVehicles >= 0 ? String(row[colVehicles] || "").trim() : "";
    const compatibleVehicles = rawVehicles
      ? rawVehicles.split(/[,;\n]+/).map(v => v.trim()).filter(Boolean)
      : [];

    const rawQty = colQty >= 0 ? Number(row[colQty]) : 1;
    const stockQuantity = Number.isFinite(rawQty) && rawQty >= 0 ? Math.round(rawQty) : 0;

    const rawPrice = colPrice >= 0 ? Number(row[colPrice]) : 0;
    const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;

    const rawInstall = colInstall >= 0 ? Number(row[colInstall]) : 0;
    const install = Number.isFinite(rawInstall) && rawInstall >= 0 ? rawInstall : 0;

    const rawGst = colGst >= 0 ? Number(row[colGst]) : 18;
    const gst = Number.isFinite(rawGst) && rawGst >= 0 ? rawGst : 18;

    const supplier = colSupplier >= 0 ? String(row[colSupplier] || "").trim() || "Mahindra Central Hub" : "Mahindra Central Hub";
    const reference = colRef >= 0 ? String(row[colRef] || "").trim() || `EXCEL-${new Date().toISOString().slice(0, 10)}` : `EXCEL-${new Date().toISOString().slice(0, 10)}`;
    const notes = colNotes >= 0 ? String(row[colNotes] || "").trim() : "";

    let isValid = true;
    let validationError: string | undefined;

    if (!code) {
      isValid = false;
      validationError = "Missing Part SKU / Code";
    } else if (!name) {
      isValid = false;
      validationError = "Missing Accessory Name";
    } else {
      const normalizedSku = code.toUpperCase();
      if (seenSkus.has(normalizedSku)) {
        isValid = false;
        validationError = "Duplicate SKU in Excel (can't upload the same data)";
      } else {
        seenSkus.add(normalizedSku);
      }
    }

    if (isValid) {
      if (segment === "commercial") segmentCounts.commercial++;
      else if (segment === "ev") segmentCounts.ev++;
      else if (segment === "xmart") segmentCounts.xmart++;
      else segmentCounts.passenger++;

      totalStockUnits += stockQuantity;
      totalInventoryValue += stockQuantity * price;
    }

    parsedRows.push({
      rawRowNumber: r + 1,
      code,
      name,
      category,
      segment,
      compatibleVehicles,
      stockQuantity,
      price,
      install,
      gst,
      supplier,
      reference,
      notes,
      isValid,
      validationError
    });
  }

  const validRows = parsedRows.filter(p => p.isValid).length;
  const invalidRows = parsedRows.length - validRows;

  return {
    fileName,
    totalRows: parsedRows.length,
    validRows,
    invalidRows,
    totalStockUnits,
    totalInventoryValue,
    segmentCounts,
    rows: parsedRows
  };
}

/**
 * Commits verified Excel parsed rows into the catalog and stock inventory.
 */
export async function executeInventoryExcelImport(
  rows: ParsedInventoryRow[],
  options: {
    upsertAccessories: boolean;
    recordStockInward: boolean;
    defaultSupplier?: string;
  }
): Promise<{ accessoriesUpdated: number; stockRecordsCreated: number; skippedDuplicates: number }> {
  const validRows = rows.filter(r => r.isValid);
  if (validRows.length === 0) {
    throw new Error("No valid rows to import (or all rows are duplicates).");
  }

  const [existingAccessories, existingStock] = await Promise.all([
    loadAccessories(),
    loadStock()
  ]);
  const accMap = new Map<string, Accessory>();
  existingAccessories.forEach(a => {
    accMap.set(a.code.toUpperCase().trim(), a);
  });

  const nowStr = new Date().toISOString().slice(0, 10);
  const existingBatchKeys = new Set<string>();
  existingStock.forEach(s => {
    const dateKey = String(s.receivedAt || "").slice(0, 10);
    const refKey = String(s.reference || "").toUpperCase().trim();
    const supKey = String(s.supplier || "").toUpperCase().trim();
    existingBatchKeys.add(`${String(s.accessoryId)}|${s.quantity}|${refKey}|${dateKey}`);
    existingBatchKeys.add(`${String(s.accessoryId)}|${s.quantity}|${supKey}|${dateKey}`);
  });

  let accessoriesUpdated = 0;
  let stockRecordsCreated = 0;
  let skippedDuplicates = 0;
  const batchId = `PO-IMP-${Date.now().toString().slice(-6)}`;

  for (const item of validRows) {
    const key = item.code.toUpperCase().trim();
    const currentAcc = accMap.get(key);
    let targetAccId = currentAcc?.id;
    let rowChangedCatalog = false;

    if (options.upsertAccessories) {
      if (!currentAcc) {
        targetAccId = `ACC-${item.code.replace(/[^A-Za-z0-9_-]/g, "")}-${Date.now().toString().slice(-4)}`;
        const newAcc: Accessory = {
          id: targetAccId,
          code: item.code,
          name: item.name,
          category: item.category,
          segment: item.segment,
          price: item.price,
          install: item.install,
          gst: item.gst,
          vehicleIds: [],
          description: item.notes || `${item.name} (${item.segment.toUpperCase()})`,
          inStock: item.stockQuantity > 0
        };
        await saveAccessory(newAcc);
        accMap.set(key, newAcc);
        accessoriesUpdated++;
        rowChangedCatalog = true;
      } else {
        const nextName = item.name || currentAcc.name;
        const nextCategory = item.category || currentAcc.category;
        const nextSegment = item.segment || (currentAcc as any).segment;
        const nextPrice = item.price > 0 ? item.price : currentAcc.price;
        const nextInstall = item.install >= 0 ? item.install : currentAcc.install;
        const nextGst = item.gst > 0 ? item.gst : currentAcc.gst;
        const nextDesc = item.notes || currentAcc.description;

        const isIdentical =
          nextName === currentAcc.name &&
          nextCategory === currentAcc.category &&
          nextSegment === (currentAcc as any).segment &&
          Number(nextPrice) === Number(currentAcc.price) &&
          Number(nextInstall) === Number(currentAcc.install) &&
          Number(nextGst) === Number(currentAcc.gst) &&
          (nextDesc || "") === (currentAcc.description || "");

        if (!isIdentical) {
          const updatedAcc: Accessory = {
            ...currentAcc,
            name: nextName,
            category: nextCategory,
            segment: nextSegment,
            price: nextPrice,
            install: nextInstall,
            gst: nextGst,
            description: nextDesc,
            inStock: true
          };
          await saveAccessory(updatedAcc);
          accMap.set(key, updatedAcc);
          accessoriesUpdated++;
          rowChangedCatalog = true;
        }
      }
    }

    if (options.recordStockInward && item.stockQuantity > 0 && targetAccId) {
      const refVal = item.reference || batchId;
      const supVal = item.supplier || options.defaultSupplier || "Mahindra Central Spares Hub";
      const sigRef = `${String(targetAccId)}|${item.stockQuantity}|${refVal.toUpperCase().trim()}|${nowStr}`;
      const sigSup = `${String(targetAccId)}|${item.stockQuantity}|${supVal.toUpperCase().trim()}|${nowStr}`;

      if (existingBatchKeys.has(sigRef) || existingBatchKeys.has(sigSup)) {
        skippedDuplicates++;
      } else {
        existingBatchKeys.add(sigRef);
        existingBatchKeys.add(sigSup);
        const stockEntry: StockRecord = {
          id: `STK-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`,
          accessoryId: targetAccId,
          accessoryName: item.name,
          quantity: item.stockQuantity,
          supplier: supVal,
          receivedAt: nowStr,
          reference: refVal,
          notes: `Excel Bulk Import: ${item.notes || item.segment}`
        };
        await saveStock(stockEntry);
        stockRecordsCreated++;
      }
    } else if (!rowChangedCatalog && currentAcc) {
      skippedDuplicates++;
    }
  }

  if (accessoriesUpdated === 0 && stockRecordsCreated === 0 && skippedDuplicates > 0) {
    throw new Error(
      `Can't upload the same data — all ${skippedDuplicates} item(s) already exist with identical data.`
    );
  }

  return { accessoriesUpdated, stockRecordsCreated, skippedDuplicates };
}

/**
 * Exports current stock records and catalog balances into a rich Excel workbook.
 */
export async function exportInventoryToExcel(
  accessories: Accessory[],
  stockTotals: Record<string, number>
): Promise<void> {
  const wb = XLSX.utils.book_new();

  const headers = [
    "Part SKU",
    "Accessory Name",
    "Category",
    "Segment",
    "Current Stock Units",
    "Selling Price (INR)",
    "Install Cost (INR)",
    "GST Rate %",
    "Total Inventory Valuation (INR)",
    "Stock Status"
  ];

  const rows = [headers];

  accessories.forEach(a => {
    const qty = stockTotals[String(a.id)] || 0;
    const valuation = qty * (Number(a.price) || 0);
    const status = qty <= 0 ? "OUT OF STOCK" : qty <= 3 ? "LOW STOCK" : "IN STOCK";
    const segment = (a as any).segment || "passenger";

    rows.push([
      a.code,
      a.name,
      a.category,
      segment.toUpperCase(),
      qty as any,
      Number(a.price) || 0,
      Number(a.install) || 0,
      Number(a.gst) || 18,
      valuation,
      status
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 15 },
    { wch: 38 },
    { wch: 15 },
    { wch: 15 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 12 },
    { wch: 28 },
    { wch: 16 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Current_Stock_Inventory");

  const filename = `Autobahn_Stock_Inventory_${new Date().toISOString().slice(0, 10)}.xlsx`;

  if (Platform.OS === "web") {
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const wboutBase64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
  const uri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, wboutBase64, {
    encoding: FileSystem.EncodingType.Base64
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      dialogTitle: "Autobahn Inventory Export"
    });
  }
}
