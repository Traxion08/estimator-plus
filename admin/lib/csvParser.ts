/**
 * CSV / TSV parser and template generator for Asset and Stock imports.
 * Zero external dependencies, robust handling of quotes, commas, and newlines.
 */

export interface ParsedAssetRow {
  name: string
  code: string
  category: string
  segment: string
  quantity: number
  unit_price: number
  gst_percent: number
  description?: string
  location_id?: string
}

export function generateAssetTemplateCSV(): string {
  const headers = [
    'Name',
    'Code',
    'Category',
    'Segment',
    'Quantity',
    'UnitPrice',
    'GSTPercent',
    'Description',
  ]

  const sampleRows = [
    [
      '7D All-Weather Floor Mats',
      'MAT-7D-01',
      'Interior',
      'Passenger',
      '25',
      '5500',
      '18',
      'Precision-molded deep dish waterproof floor protection',
    ],
    [
      'Commercial Heavy-Duty Seat Covers',
      'SC-COM-02',
      'Interior',
      'Commercial',
      '15',
      '4200',
      '18',
      'Water-repellent heavy canvas seat protection for Bolero Maxi Truck',
    ],
    [
      'EV Smart Home Wallbox Charger 7.4kW',
      'EV-CHG-03',
      'Electronics',
      'EV',
      '10',
      '38000',
      '18',
      'Fast AC home charging station with RFID and WiFi',
    ],
    [
      'X-MART Certified Refurbishment Kit',
      'XM-RFB-04',
      'Car Care',
      'X-MART',
      '30',
      '2900',
      '18',
      'Full exterior detailing polish and cabin sanitizer pack',
    ],
  ]

  const csvLines = [
    headers.join(','),
    ...sampleRows.map((row) =>
      row
        .map((val) => {
          const str = String(val)
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str
        })
        .join(',')
    ),
  ]

  return csvLines.join('\n')
}

export function downloadAssetTemplate(): void {
  const csvContent = generateAssetTemplateCSV()
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `autobahn_assets_import_template.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Parses raw CSV text into array of rows handling quotes and linebreaks.
 */
export function parseCSVText(text: string): string[][] {
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentVal = ''
  let inQuotes = false

  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i]
    const nextChar = cleanText[i + 1]

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentVal += '"'
          i++ // skip escaped quote
        } else {
          inQuotes = false
        }
      } else {
        currentVal += char
      }
    } else {
      if (char === '"') {
        inQuotes = true
      } else if (char === ',' || char === '\t') {
        currentRow.push(currentVal.trim())
        currentVal = ''
      } else if (char === '\n') {
        currentRow.push(currentVal.trim())
        if (currentRow.some((c) => c.length > 0)) {
          rows.push(currentRow)
        }
        currentRow = []
        currentVal = ''
      } else {
        currentVal += char
      }
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim())
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow)
    }
  }

  return rows
}

/**
 * Parses CSV file text into typed Asset rows.
 */
export function parseAssetsCSV(csvText: string): {
  success: boolean
  rows: ParsedAssetRow[]
  errors: string[]
} {
  const rawRows = parseCSVText(csvText)
  if (rawRows.length < 2) {
    return {
      success: false,
      rows: [],
      errors: ['File must contain a header row and at least one data row.'],
    }
  }

  const header = rawRows[0].map((h) => h.toLowerCase().replace(/[\s_-]/g, ''))
  const nameIdx = header.findIndex((h) => h.includes('name') || h.includes('title') || h.includes('asset'))
  const codeIdx = header.findIndex((h) => h.includes('code') || h.includes('sku') || h.includes('part'))
  const catIdx = header.findIndex((h) => h.includes('cat'))
  const segIdx = header.findIndex((h) => h.includes('seg') || h.includes('type'))
  const qtyIdx = header.findIndex((h) => h.includes('qty') || h.includes('quantity') || h.includes('stock'))
  const priceIdx = header.findIndex((h) => h.includes('price') || h.includes('rate') || h.includes('cost'))
  const gstIdx = header.findIndex((h) => h.includes('gst') || h.includes('tax'))
  const descIdx = header.findIndex((h) => h.includes('desc') || h.includes('note'))

  if (nameIdx === -1 && codeIdx === -1) {
    return {
      success: false,
      rows: [],
      errors: ['Header must contain at least "Name" and "Code" columns.'],
    }
  }

  const results: ParsedAssetRow[] = []
  const errors: string[] = []

  for (let i = 1; i < rawRows.length; i++) {
    const r = rawRows[i]
    const name = nameIdx !== -1 ? r[nameIdx] || '' : ''
    const code = codeIdx !== -1 ? r[codeIdx] || '' : ''

    if (!name && !code) continue // skip blank line

    if (!name) {
      errors.push(`Row ${i + 1}: Missing asset name.`)
      continue
    }

    const generatedCode = code || `AST-${Date.now().toString(36).toUpperCase()}-${i}`
    const category = (catIdx !== -1 ? r[catIdx] : '') || 'General'
    const rawSeg = (segIdx !== -1 ? r[segIdx] : '') || 'Passenger'
    
    // Normalize segment
    let segment = 'Passenger'
    const segLower = rawSeg.toLowerCase()
    if (segLower.includes('comm')) segment = 'Commercial'
    else if (segLower.includes('ev') || segLower.includes('elect')) segment = 'EV'
    else if (segLower.includes('mart') || segLower.includes('x')) segment = 'X-MART'
    else if (segLower.includes('pass')) segment = 'Passenger'

    const quantity = qtyIdx !== -1 ? parseInt(r[qtyIdx], 10) || 0 : 0
    const unit_price = priceIdx !== -1 ? parseFloat(r[priceIdx].replace(/[^0-9.]/g, '')) || 0 : 0
    const gst_percent = gstIdx !== -1 ? parseFloat(r[gstIdx].replace(/[^0-9.]/g, '')) || 18 : 18
    const description = descIdx !== -1 ? r[descIdx] || '' : ''

    results.push({
      name,
      code: generatedCode,
      category,
      segment,
      quantity,
      unit_price,
      gst_percent,
      description,
    })
  }

  return {
    success: results.length > 0,
    rows: results,
    errors,
  }
}
