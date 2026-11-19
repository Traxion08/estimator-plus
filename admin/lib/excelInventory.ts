import * as XLSX from 'xlsx'
import { supabase } from './supabase'

export type DealershipSegment = 'passenger' | 'commercial' | 'ev' | 'xmart' | 'all'

export type ParsedInventoryRow = {
  rawRowNumber: number
  code: string
  name: string
  category: string
  segment: DealershipSegment
  compatibleVehicles: string[]
  stockQuantity: number
  price: number
  install: number
  gst: number
  supplier: string
  reference: string
  notes: string
  isValid: boolean
  validationError?: string
}

export type ExcelParseSummary = {
  fileName: string
  totalRows: number
  validRows: number
  invalidRows: number
  totalStockUnits: number
  totalInventoryValue: number
  segmentCounts: {
    passenger: number
    commercial: number
    ev: number
    xmart: number
  }
  rows: ParsedInventoryRow[]
}

export function normalizeSegment(val: any): DealershipSegment {
  if (!val) return 'passenger'
  const s = String(val).trim().toLowerCase()
  if (s.includes('comm') || s === 'cv' || s.includes('truck') || s.includes('pickup') || s.includes('bolero pik-up')) {
    return 'commercial'
  }
  if (s.includes('ev') || s.includes('electr') || s.includes('battery')) {
    return 'ev'
  }
  if (s.includes('xmart') || s.includes('x-mart') || s.includes('used') || s.includes('pre-owned') || s.includes('exchange') || s.includes('resale')) {
    return 'xmart'
  }
  if (s === 'all' || s.includes('universal') || s.includes('both')) {
    return 'all'
  }
  return 'passenger'
}

export function downloadInventoryExcelTemplate(): void {
  const wb = XLSX.utils.book_new()

  const headers = [
    'Part SKU *',
    'Accessory Name *',
    'Category *',
    'Dealership Segment *',
    'Compatible Vehicles',
    'Inward Stock Qty *',
    'Selling Price INR *',
    'Install Cost INR',
    'GST Rate %',
    'Supplier / Vendor',
    'PO Reference',
    'Description / Technical Notes'
  ]

  const sampleRows = [
    headers,
    [
      'AX-TR-101',
      'Thar Roxx Heavy Duty Side Footsteps',
      'Exterior',
      'Passenger',
      'Thar Roxx, Thar 3-Door',
      15,
      14500,
      800,
      18,
      'Mahindra OEM Central Logistics',
      'PO-2026-NOV-01',
      'High-tensile black powder-coated steel with anti-slip tread'
    ],
    [
      'AX-SN-202',
      'Scorpio-N Premium 7D Waterproof Floor Mats',
      'Interior',
      'Passenger',
      'Scorpio-N',
      25,
      6800,
      200,
      18,
      'Autobahn Central Spares Hub',
      'PO-2026-NOV-01',
      'Laser-measured precision fitment, raised edges, easy wipe clean'
    ],
    [
      'AX-X7-303',
      'XUV700 Integrated Dual 4K Dashcam System',
      'Electronics',
      'Passenger',
      'XUV700',
      10,
      12500,
      650,
      18,
      'Mahindra Tech Logistics',
      'PO-2026-NOV-01',
      'Front & rear dual recording with night vision and WiFi app link'
    ],
    [
      'CV-BP-401',
      'Bolero Pik-Up Heavy Duty Steel Bull Bar',
      'Protection',
      'Commercial',
      'Bolero Pik-Up, Bolero Maxx Pik-Up',
      30,
      8200,
      750,
      18,
      'Autobahn CV Ambattkavu Logistics',
      'PO-2026-CV-11',
      'Heavy gauge reinforced tubular steel bumper protection with tow hook'
    ],
    [
      'CV-BX-402',
      'Bolero Maxx HD Ribbed Cargo Bed Liner',
      'Protection',
      'Commercial',
      'Bolero Maxx Pik-Up, Supro Cargo',
      20,
      16500,
      1200,
      18,
      'Autobahn CV Ambattkavu Logistics',
      'PO-2026-CV-11',
      'UV-treated heavy duty high-density polyethylene drop-in bed liner'
    ],
    [
      'EV-X4-501',
      'XUV400 EV Fast Home Wallbox Charger 7.2 kW',
      'Electronics',
      'EV',
      'XUV400 EV, BE 6e',
      12,
      32000,
      1500,
      18,
      'Autobahn EV Hub Maradu Logistics',
      'PO-2026-EV-09',
      'Type 2 AC fast wallbox charger with RFID access and smart LED display'
    ],
    [
      'EV-TR-502',
      'Treo All-Weather Vinyl Passenger Canopy',
      'Exterior',
      'EV',
      'Treo, Treo Zor',
      18,
      5400,
      350,
      18,
      'Autobahn EV Hub Maradu Logistics',
      'PO-2026-EV-09',
      'Waterproof reinforced heavy grade vinyl passenger weather shield'
    ],
    [
      'XM-RF-601',
      'X-MART Certified Multi-Fit Leatherette Seat Refurb Kit',
      'Interior',
      'X-MART',
      'All X-MART Pre-Owned, Scorpio, XUV500',
      40,
      7500,
      500,
      18,
      'Autobahn X-MART Kalamassery',
      'PO-2026-XM-03',
      'Premium black breathable leatherette multi-fit seat reconditioning set'
    ],
    [
      'XM-CC-602',
      'X-MART Pre-Delivery 9H Ceramic Coating Detailing Pack',
      'Car Care',
      'X-MART',
      'All X-MART Pre-Owned',
      50,
      3200,
      0,
      18,
      'Autobahn X-MART Kalamassery',
      'PO-2026-XM-03',
      '9H nano ceramic paint protectant kit + interior sanitization spray'
    ]
  ]

  const wsTemplate = XLSX.utils.aoa_to_sheet(sampleRows)
  wsTemplate['!cols'] = [
    { wch: 15 },
    { wch: 38 },
    { wch: 14 },
    { wch: 20 },
    { wch: 30 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 12 },
    { wch: 30 },
    { wch: 18 },
    { wch: 45 }
  ]

  XLSX.utils.book_append_sheet(wb, wsTemplate, 'Inventory_Template')

  const guideRows = [
    ['AUTOBAHN MAHINDRA - INVENTORY IMPORT GUIDE & SPECIFICATION'],
    [''],
    ['COLUMN', 'REQUIRED', 'ACCEPTED VALUES', 'DESCRIPTION'],
    ['Part SKU *', 'YES', 'Unique alphanumeric string (e.g. AX-TR-101)', 'Unique manufacturer or dealer part number.'],
    ['Accessory Name *', 'YES', 'Text (e.g. Thar Roxx Footsteps)', 'Commercial name of the accessory.'],
    ['Category *', 'YES', 'Interior, Exterior, Electronics, Protection, Styling, Car Care', 'Showroom accessory category.'],
    ['Dealership Segment *', 'YES', 'Passenger, Commercial, EV, X-MART, Universal', 'Target branch segment.'],
    ['Compatible Vehicles', 'NO', 'Comma-separated vehicle model names', 'e.g. Thar Roxx, Scorpio-N or Bolero Pik-Up.'],
    ['Inward Stock Qty *', 'YES', 'Positive integer (e.g. 15)', 'Quantity received in this batch.'],
    ['Selling Price INR *', 'YES', 'Numeric (e.g. 14500)', 'Retail price of the accessory.'],
    ['Install Cost INR', 'NO', 'Numeric (default 0)', 'Showroom fitting and labour charges.'],
    ['GST Rate %', 'NO', 'Numeric (default 18)', 'Applicable GST percentage.'],
    ['Supplier / Vendor', 'NO', 'Text (e.g. Mahindra OEM)', 'Distributor or vendor.'],
    ['PO Reference', 'NO', 'Text (e.g. PO-2026-NOV-01)', 'Purchase order / invoice batch identifier.'],
    ['Description / Technical Notes', 'NO', 'Text', 'Fitment notes and specifications.']
  ]

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows)
  wsGuide['!cols'] = [{ wch: 30 }, { wch: 12 }, { wch: 35 }, { wch: 55 }]
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Segment_And_Guide')

  const filename = 'Autobahn_Mahindra_Inventory_Template.xlsx'
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export async function parseInventoryExcelData(
  data: ArrayBuffer | Uint8Array,
  fileName = 'uploaded_file.xlsx'
): Promise<ExcelParseSummary> {
  const wb = XLSX.read(data, { type: 'array' })
  const sheetName = wb.SheetNames.includes('Inventory_Template')
    ? 'Inventory_Template'
    : wb.SheetNames[0]

  const ws = wb.Sheets[sheetName]
  if (!ws) {
    throw new Error('No readable worksheet found in the uploaded workbook.')
  }

  const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
  if (rawRows.length < 2) {
    throw new Error('The spreadsheet is empty or has no data rows beneath the header.')
  }

  let headerIndex = -1
  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const rowStr = rawRows[i].map(c => String(c).toLowerCase()).join(' ')
    if (rowStr.includes('sku') || rowStr.includes('code') || rowStr.includes('part') || rowStr.includes('name')) {
      headerIndex = i
      break
    }
  }

  if (headerIndex === -1) headerIndex = 0

  const headerRow = rawRows[headerIndex].map(h => String(h).trim().toLowerCase())
  const getCol = (patterns: string[]): number => {
    return headerRow.findIndex(h => patterns.some(p => h.includes(p)))
  }

  const colSku = getCol(['sku', 'code', 'part'])
  const colName = getCol(['name', 'accessory', 'item', 'title'])
  const colCat = getCol(['category', 'group', 'type'])
  const colSeg = getCol(['segment', 'division', 'vehicle type', 'market'])
  const colVehicles = getCol(['compatible', 'vehicle', 'models', 'fitment'])
  const colQty = getCol(['qty', 'quantity', 'stock', 'units', 'count'])
  const colPrice = getCol(['price', 'mrp', 'rate', 'selling', 'cost'])
  const colInstall = getCol(['install', 'labour', 'fitting'])
  const colGst = getCol(['gst', 'tax', '%'])
  const colSupplier = getCol(['supplier', 'vendor', 'distributor'])
  const colRef = getCol(['ref', 'po', 'batch', 'invoice'])
  const colNotes = getCol(['note', 'desc', 'remark', 'detail'])

  const parsedRows: ParsedInventoryRow[] = []
  const segmentCounts = { passenger: 0, commercial: 0, ev: 0, xmart: 0 }
  let totalStockUnits = 0
  let totalInventoryValue = 0

  for (let r = headerIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r]
    if (!row || row.length === 0 || row.every(cell => String(cell).trim() === '')) {
      continue
    }

    const code = colSku >= 0 ? String(row[colSku] || '').trim() : ''
    const name = colName >= 0 ? String(row[colName] || '').trim() : ''
    const category = colCat >= 0 ? String(row[colCat] || '').trim() || 'Exterior' : 'Exterior'
    const rawSeg = colSeg >= 0 ? row[colSeg] : 'Passenger'
    const segment = normalizeSegment(rawSeg)

    const rawVehicles = colVehicles >= 0 ? String(row[colVehicles] || '').trim() : ''
    const compatibleVehicles = rawVehicles
      ? rawVehicles.split(/[,;\n]+/).map(v => v.trim()).filter(Boolean)
      : []

    const rawQty = colQty >= 0 ? Number(row[colQty]) : 1
    const stockQuantity = Number.isFinite(rawQty) && rawQty >= 0 ? Math.round(rawQty) : 0

    const rawPrice = colPrice >= 0 ? Number(row[colPrice]) : 0
    const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0

    const rawInstall = colInstall >= 0 ? Number(row[colInstall]) : 0
    const install = Number.isFinite(rawInstall) && rawInstall >= 0 ? rawInstall : 0

    const rawGst = colGst >= 0 ? Number(row[colGst]) : 18
    const gst = Number.isFinite(rawGst) && rawGst >= 0 ? rawGst : 18

    const supplier = colSupplier >= 0 ? String(row[colSupplier] || '').trim() || 'Mahindra Central Hub' : 'Mahindra Central Hub'
    const reference = colRef >= 0 ? String(row[colRef] || '').trim() || `EXCEL-${new Date().toISOString().slice(0, 10)}` : `EXCEL-${new Date().toISOString().slice(0, 10)}`
    const notes = colNotes >= 0 ? String(row[colNotes] || '').trim() : ''

    let isValid = true
    let validationError: string | undefined

    if (!code) {
      isValid = false
      validationError = 'Missing Part SKU / Code'
    } else if (!name) {
      isValid = false
      validationError = 'Missing Accessory Name'
    }

    if (isValid) {
      if (segment === 'commercial') segmentCounts.commercial++
      else if (segment === 'ev') segmentCounts.ev++
      else if (segment === 'xmart') segmentCounts.xmart++
      else segmentCounts.passenger++

      totalStockUnits += stockQuantity
      totalInventoryValue += stockQuantity * price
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
    })
  }

  const validRows = parsedRows.filter(p => p.isValid).length
  const invalidRows = parsedRows.length - validRows

  return {
    fileName,
    totalRows: parsedRows.length,
    validRows,
    invalidRows,
    totalStockUnits,
    totalInventoryValue,
    segmentCounts,
    rows: parsedRows
  }
}

export async function executeInventoryExcelImport(
  rows: ParsedInventoryRow[],
  options: {
    upsertAccessories: boolean
    recordStockInward: boolean
    defaultSupplier?: string
  }
): Promise<{ accessoriesUpdated: number; stockRecordsCreated: number }> {
  const validRows = rows.filter(r => r.isValid)
  if (validRows.length === 0) {
    throw new Error('No valid rows to import.')
  }

  // Fetch existing accessories
  const { data: existingAccessories } = await supabase.from('accessories').select('id, code, name')
  const accMap = new Map<string, any>()
  if (existingAccessories) {
    existingAccessories.forEach(a => accMap.set(a.code.toUpperCase().trim(), a))
  }

  let accessoriesUpdated = 0
  let stockRecordsCreated = 0
  const nowIso = new Date().toISOString()
  const batchId = `PO-IMP-${Date.now().toString().slice(-6)}`

  for (const item of validRows) {
    const key = item.code.toUpperCase().trim()
    let currentAcc = accMap.get(key)
    let targetAccId = currentAcc?.id

    if (options.upsertAccessories) {
      if (!currentAcc) {
        targetAccId = `ACC-${item.code.replace(/[^A-Za-z0-9_-]/g, '')}-${Date.now().toString().slice(-4)}`
        const newAcc = {
          id: targetAccId,
          code: item.code,
          name: item.name,
          category: item.category,
          price: item.price,
          install_cost: item.install,
          gst_percent: item.gst,
          compatible_vehicles: item.compatibleVehicles,
          description: item.notes || `${item.name} (${item.segment.toUpperCase()})`,
          in_stock: item.stockQuantity > 0,
          active: true
        }
        await supabase.from('accessories').upsert(newAcc)
        accMap.set(key, newAcc)
        accessoriesUpdated++
      } else {
        await supabase.from('accessories').update({
          name: item.name,
          category: item.category,
          price: item.price > 0 ? item.price : undefined,
          install_cost: item.install >= 0 ? item.install : undefined,
          gst_percent: item.gst > 0 ? item.gst : undefined,
          description: item.notes || undefined,
          in_stock: true
        }).eq('id', targetAccId)
        accessoriesUpdated++
      }
    }

    if (options.recordStockInward && item.stockQuantity > 0 && targetAccId) {
      const stockEntry = {
        id: `STK-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`,
        accessory_id: targetAccId,
        accessory_name: item.name,
        quantity: item.stockQuantity,
        supplier: item.supplier || options.defaultSupplier || 'Mahindra Central Spares Hub',
        inward_date: nowIso,
        reference: item.reference || batchId,
        notes: `Excel Bulk Import: ${item.notes || item.segment}`
      }
      await supabase.from('stock_records').insert(stockEntry)
      stockRecordsCreated++
    }
  }

  return { accessoriesUpdated, stockRecordsCreated }
}
