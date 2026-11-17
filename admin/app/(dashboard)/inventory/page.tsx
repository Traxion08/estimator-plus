'use client'

import React, { useEffect, useState } from 'react'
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
} from 'lucide-react'

export default function InventoryPage() {
  const [stockRecords, setStockRecords] = useState<StockRecord[]>([])
  const [accessories, setAccessories] = useState<Accessory[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Form State
  const [formData, setFormData] = useState({
    accessory_id: '',
    quantity: 1,
    supplier: '',
    reference: '',
    notes: '',
    inward_date: new Date().toISOString().split('T')[0],
  })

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Stock & Inventory</h1>
          <p className="text-xs text-gray-400 mt-1">
            Warehouse inward stock log, supplier tracking, and total accessories inventory value.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-red-500' : ''}`} />
            <span>Refresh</span>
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
            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Aggregate Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Total Stock Units</span>
            <Layers className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {loading ? '—' : totalStockQuantity.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Units logged in warehouse</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Total Valuation (MRP)</span>
            <Tag className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">
            {loading ? '—' : formatRupee(totalStockValue)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Based on accessory catalog prices</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Low Stock Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">
            {loading ? '—' : lowStockCount}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Records with 3 or fewer units</div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by accessory name, supplier, PO reference..."
            className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
          />
        </div>
        <div className="text-xs text-gray-400 font-medium hidden sm:block">
          Total Entries: <span className="text-white font-bold">{stockRecords.length}</span>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Accessory Name</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Quantity</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Supplier</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Reference / PO</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Inward Date</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    Loading stock records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    No matching stock entries found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((stock) => {
                  const qtyBadge = getQuantityBadge(Number(stock.quantity) || 0)
                  return (
                    <tr key={stock.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{stock.accessory_name}</div>
                        <div className="text-[11px] text-gray-400">ID: {stock.accessory_id}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${qtyBadge.className}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${qtyBadge.dot}`} />
                          {qtyBadge.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-200 font-medium">
                        {stock.supplier}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 font-mono">
                        {stock.reference || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                        {formatDate(stock.inward_date)}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 max-w-xs truncate">
                        {stock.notes || '—'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Stock Entry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">Record Warehouse Stock Inward</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Log incoming accessory stock shipments from suppliers.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Select Accessory
                </label>
                <select
                  required
                  value={formData.accessory_id}
                  onChange={(e) => setFormData({ ...formData, accessory_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  {accessories.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code}) — {formatRupee(a.price)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Inward Quantity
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
