'use client'

import React, { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { StockRecord, Accessory } from '@/lib/types'
import { formatRupee, formatDate, exportCSV } from '@/lib/utils'
import {
  Package,
  Plus,
  RefreshCw,
  Search,
  Download,
  AlertTriangle,
  CheckCircle,
  XCircle,
  X,
  TrendingDown,
  Layers,
  Calendar,
  Building,
  Tag,
  FileSpreadsheet,
  Upload,
} from 'lucide-react'
import {
  downloadInventoryExcelTemplate,
  parseInventoryExcelData,
  executeInventoryExcelImport,
  ExcelParseSummary,
} from '@/lib/excelInventory'

export default function InventoryPage() {
  const [stockRecords, setStockRecords] = useState<StockRecord[]>([])
  const [accessories, setAccessories] = useState<Accessory[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Single Inward Form State
  const [formData, setFormData] = useState({
    accessory_id: '',
    quantity: 1,
    supplier: '',
    reference: '',
    notes: '',
    inward_date: new Date().toISOString().split('T')[0],
  })

  // Excel Import State
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [excelImportOpen, setExcelImportOpen] = useState(false)
  const [isParsingExcel, setIsParsingExcel] = useState(false)
  const [importSummary, setImportSummary] = useState<ExcelParseSummary | null>(null)
  const [upsertCatalogChecked, setUpsertCatalogChecked] = useState(true)
  const [recordStockChecked, setRecordStockChecked] = useState(true)
  const [importLoading, setImportLoading] = useState(false)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [stockRes, accRes] = await Promise.all([
        supabase.from('stock_records').select('*').order('inward_date', { ascending: false }),
        supabase.from('accessories').select('*').order('name'),
      ])

      if (stockRes.error) throw stockRes.error
      if (accRes.error) throw accRes.error

      setStockRecords(stockRes.data || [])
      setAccessories(accRes.data || [])
    } catch (err: any) {
      console.error('Error fetching inventory:', err)
      setFeedback({ text: 'Failed to load inventory records.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()

    const channel = supabase
      .channel('admin-inventory-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stock_records' }, () => {
        fetchData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleOpenAdd = () => {
    setFormData({
      accessory_id: accessories[0]?.id || '',
      quantity: 1,
      supplier: 'Mahindra OEM Spares Hub',
      reference: 'PO-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900),
      notes: '',
      inward_date: new Date().toISOString().split('T')[0],
    })
    setModalOpen(true)
  }

  const handleExport = () => {
    const rows = stockRecords.map((s) => ({
      id: s.id,
      accessory_id: s.accessory_id,
      accessory_name: s.accessory_name,
      quantity: s.quantity,
      supplier: s.supplier,
      reference: s.reference || '',
      notes: s.notes || '',
      inward_date: s.inward_date,
    }))
    exportCSV(`inventory_stock_${new Date().toISOString().split('T')[0]}`, rows)
  }

  // Handle Excel File Selection
  const handleTriggerExcelUpload = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setIsParsingExcel(true)
      const buffer = await file.arrayBuffer()
      const summary = await parseInventoryExcelData(buffer, file.name)
      setImportSummary(summary)
      setExcelImportOpen(true)
    } catch (err: any) {
      setFeedback({ text: err.message || 'Failed to parse Excel file.', type: 'error' })
    } finally {
      setIsParsingExcel(false)
      if (e.target) e.target.value = ''
    }
  }

  const handleConfirmExcelImport = async () => {
    if (!importSummary || importSummary.validRows === 0) return
    setImportLoading(true)
    try {
      const res = await executeInventoryExcelImport(importSummary.rows, {
        upsertAccessories: upsertCatalogChecked,
        recordStockInward: recordStockChecked,
      })
      setFeedback({
        text: `Excel import complete! Processed ${importSummary.validRows} items (${res.accessoriesUpdated} catalog updates, ${res.stockRecordsCreated} stock batches logged).`,
        type: 'success',
      })
      setExcelImportOpen(false)
      setImportSummary(null)
      fetchData()
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error executing Excel import.', type: 'error' })
    } finally {
      setImportLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      const selectedAcc = accessories.find((a) => a.id === formData.accessory_id)
      const accName = selectedAcc ? selectedAcc.name : 'Unknown Accessory'

      const newId = 's-' + Date.now().toString(36)
      const payload = {
        id: newId,
        accessory_id: formData.accessory_id,
        accessory_name: accName,
        quantity: Number(formData.quantity) || 1,
        supplier: formData.supplier.trim(),
        reference: formData.reference.trim() || null,
        notes: formData.notes.trim() || null,
        inward_date: formData.inward_date || new Date().toISOString(),
      }

      const { error } = await supabase.from('stock_records').insert(payload)
      if (error) throw error

      setFeedback({ text: 'Stock entry successfully recorded.', type: 'success' })
      setModalOpen(false)
      fetchData()
    } catch (err: any) {
      console.error('Error saving stock:', err)
      setFeedback({ text: err.message || 'Error recording stock entry.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  // Calculate aggregates
  const accessoryPriceMap = new Map<string, number>(
    accessories.map((a) => [a.id, Number(a.price) || 0])
  )

  const totalStockQuantity = stockRecords.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0)
  const totalStockValue = stockRecords.reduce((sum, s) => {
    const price = accessoryPriceMap.get(s.accessory_id) || 0
    return sum + (Number(s.quantity) || 0) * price
  }, 0)
  const lowStockCount = stockRecords.filter((s) => Number(s.quantity) <= 3).length

  // Filtered rows
  const filteredRecords = stockRecords.filter(
    (s) =>
      s.accessory_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.reference && s.reference.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const getQuantityBadge = (qty: number) => {
    if (qty <= 3) {
      return {
        label: `${qty} (Critical)`,
        className: 'bg-red-500/15 text-red-400 border border-red-500/30',
        dot: 'bg-red-500',
      }
    }
    if (qty <= 10) {
      return {
        label: `${qty} (Low)`,
        className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
        dot: 'bg-amber-400',
      }
    }
    return {
      label: `${qty} (In Stock)`,
      className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
      dot: 'bg-emerald-400',
    }
  }

  return (
    <div className="space-y-6">
      {/* Hidden file input for Excel upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Stock & Inventory</h1>
          <p className="text-xs text-gray-400 mt-1">
            Warehouse inward stock log, supplier tracking, and total accessories inventory value.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-red-500' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* Download Excel Template */}
          <button
            onClick={downloadInventoryExcelTemplate}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
            title="Download blank sample Excel template with guidelines"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
            <span>Sample Excel</span>
          </button>

          {/* Import Excel */}
          <button
            onClick={handleTriggerExcelUpload}
            disabled={isParsingExcel}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md shadow-emerald-700/30 transition-all disabled:opacity-50"
          >
            <Upload className={`w-3.5 h-3.5 ${isParsingExcel ? 'animate-bounce' : ''}`} />
            <span>{isParsingExcel ? 'Parsing...' : 'Import Excel'}</span>
          </button>

          <button
            onClick={handleExport}
            disabled={stockRecords.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Record Stock Entry</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              Total Stock Units
            </p>
            <h3 className="text-2xl font-bold text-white mt-1">
              {totalStockQuantity.toLocaleString()}
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Across all registered accessories</p>
          </div>
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500">
            <Package className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              Stock Valuation
            </p>
            <h3 className="text-2xl font-bold text-emerald-400 mt-1">
              {formatRupee(totalStockValue)}
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Estimated gross showroom cost</p>
          </div>
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              Critical Low Stock
            </p>
            <h3 className="text-2xl font-bold text-amber-400 mt-1">{lowStockCount}</h3>
            <p className="text-[11px] text-gray-500 mt-0.5">Batches with ≤ 3 units remaining</p>
          </div>
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
            <TrendingDown className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Stock Table */}
      <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by accessory name, supplier, or PO..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <span className="text-xs text-gray-400">
            Showing <strong className="text-white">{filteredRecords.length}</strong> batch records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-950/40 text-gray-400 font-medium">
                <th className="py-3 px-4">Accessory Name</th>
                <th className="py-3 px-4">Units In Stock</th>
                <th className="py-3 px-4">Supplier / Source</th>
                <th className="py-3 px-4">PO / Reference</th>
                <th className="py-3 px-4">Inward Date</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 text-gray-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    Loading stock records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    No stock inventory records found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => {
                  const badge = getQuantityBadge(Number(item.quantity) || 0)
                  return (
                    <tr key={item.id} className="hover:bg-gray-800/30 transition-colors">
                      <td className="py-3 px-4 font-semibold text-white">
                        {item.accessory_name}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${badge.className}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-300">{item.supplier}</td>
                      <td className="py-3 px-4 text-gray-400 font-mono">
                        {item.reference || '-'}
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {item.inward_date ? formatDate(item.inward_date) : '-'}
                      </td>
                      <td className="py-3 px-4 text-gray-400 max-w-xs truncate">
                        {item.notes || '-'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Excel Import Preview Modal */}
      {excelImportOpen && importSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  <span>Import Excel Inventory</span>
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  File: <strong className="text-white">{importSummary.fileName}</strong> • {importSummary.validRows} valid rows found
                </p>
              </div>
              <button
                onClick={() => setExcelImportOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Metrics */}
            <div className="p-5 grid grid-cols-3 gap-3 border-b border-gray-800/80 bg-gray-950/30">
              <div className="p-3 bg-gray-900 border border-gray-800 rounded-xl text-center">
                <p className="text-base font-bold text-emerald-400">{importSummary.validRows}</p>
                <p className="text-[10px] text-gray-400 font-medium uppercase mt-0.5">Ready Items</p>
              </div>
              <div className="p-3 bg-gray-900 border border-gray-800 rounded-xl text-center">
                <p className="text-base font-bold text-blue-400">+{importSummary.totalStockUnits}</p>
                <p className="text-[10px] text-gray-400 font-medium uppercase mt-0.5">Inward Stock Units</p>
              </div>
              <div className="p-3 bg-gray-900 border border-gray-800 rounded-xl text-center">
                <p className="text-base font-bold text-white">{formatRupee(importSummary.totalInventoryValue)}</p>
                <p className="text-[10px] text-gray-400 font-medium uppercase mt-0.5">Stock Valuation</p>
              </div>
            </div>

            {/* Segment pills */}
            <div className="px-5 py-3 border-b border-gray-800/60 flex items-center gap-2 text-xs flex-wrap">
              <span className="text-gray-400 font-medium text-[11px]">Dealership Segments:</span>
              <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-400 font-medium text-[11px]">
                🚗 Passenger: {importSummary.segmentCounts.passenger}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 font-medium text-[11px]">
                🚚 Commercial: {importSummary.segmentCounts.commercial}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 font-medium text-[11px]">
                ⚡ EV: {importSummary.segmentCounts.ev}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-400 font-medium text-[11px]">
                🔁 X-MART: {importSummary.segmentCounts.xmart}
              </span>
            </div>

            {/* Options */}
            <div className="px-5 py-3 border-b border-gray-800/60 flex items-center gap-5 text-xs text-gray-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={upsertCatalogChecked}
                  onChange={(e) => setUpsertCatalogChecked(e.target.checked)}
                  className="rounded bg-gray-800 border-gray-700 text-red-600 focus:ring-0"
                />
                <span>Upsert Accessories into Catalog</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordStockChecked}
                  onChange={(e) => setRecordStockChecked(e.target.checked)}
                  className="rounded bg-gray-800 border-gray-700 text-red-600 focus:ring-0"
                />
                <span>Record Inward Stock Batches</span>
              </label>
            </div>

            {/* Table Preview */}
            <div className="flex-1 overflow-y-auto p-5 divide-y divide-gray-800/60 text-xs">
              {importSummary.rows.map((row, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-red-400">{row.code}</span>
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-800 text-gray-300">
                        {row.segment}
                      </span>
                      <span className="text-[10px] text-gray-500">{row.category}</span>
                    </div>
                    <p className="text-white font-medium truncate mt-0.5">{row.name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-white">+{row.stockQuantity} Units</p>
                    <p className="text-gray-400 text-[11px]">{formatRupee(row.price)}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-gray-800 bg-gray-950/40 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setExcelImportOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importLoading || importSummary.validRows === 0}
                onClick={handleConfirmExcelImport}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-700/30 transition-all disabled:opacity-50 inline-flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importLoading ? 'Importing Data...' : `Confirm & Import (${importSummary.validRows} Items)`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Single Entry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-red-500" />
                <span>Receive Warehouse Stock</span>
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Accessory Item *
                </label>
                <select
                  required
                  value={formData.accessory_id}
                  onChange={(e) => setFormData({ ...formData, accessory_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  {accessories.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Quantity Received *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData({ ...formData, quantity: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Inward Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.inward_date}
                    onChange={(e) => setFormData({ ...formData, inward_date: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Supplier Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                  placeholder="e.g. Mahindra OEM Spares Hub"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Purchase Order / Invoice Ref
                </label>
                <input
                  type="text"
                  value={formData.reference}
                  onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                  placeholder="e.g. PO-2026-099"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Shipment Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Received in 2 crates, inspected for defects"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 shadow-lg shadow-red-700/30 transition-all disabled:opacity-50"
                >
                  {actionLoading ? 'Recording...' : 'Submit Inward Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
