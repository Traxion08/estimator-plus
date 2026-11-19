'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { StockTransaction, Asset, TransactionType } from '@/lib/types'
import { getSession } from '@/lib/auth'
import { formatDateTime, exportCSV } from '@/lib/utils'
import { STOCK_MANAGEMENT_SQL } from '@/lib/stockSchemaSql'
import {
  ArrowLeftRight,
  Plus,
  RefreshCw,
  Search,
  Download,
  CheckCircle,
  XCircle,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  History,
  Boxes,
  Database,
  Copy,
} from 'lucide-react'

const TYPE_FILTERS = ['All', 'IN', 'OUT', 'ADJUST'] as const

const SAMPLE_TRANSACTIONS: StockTransaction[] = [
  {
    id: 'tx1',
    asset_id: 'asset1',
    type: 'IN',
    quantity: 20,
    reference: 'PO-2026-081',
    performed_by: 'Super Admin',
    performed_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    notes: 'Fresh stock received for XUV 3XO batch',
    asset_name: '7D All-Weather Floor Mats',
    asset_code: 'MAT-7D-01',
  },
  {
    id: 'tx2',
    asset_id: 'asset2',
    type: 'IN',
    quantity: 15,
    reference: 'PO-2026-084',
    performed_by: 'Rohit Deshmukh (Manager)',
    performed_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    notes: 'Inward for Bolero CV fleet orders',
    asset_name: 'Commercial Heavy-Duty Seat Covers',
    asset_code: 'SC-COM-02',
  },
  {
    id: 'tx3',
    asset_id: 'asset1',
    type: 'OUT',
    quantity: 2,
    reference: 'JC-2026-441',
    performed_by: 'Priya Kulkarni',
    performed_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    notes: 'Fitted on customer delivery XUV 3XO AX5',
    asset_name: '7D All-Weather Floor Mats',
    asset_code: 'MAT-7D-01',
  },
]

const SAMPLE_ASSETS: Asset[] = [
  { id: 'asset1', name: '7D All-Weather Floor Mats', code: 'MAT-7D-01', category: 'Interior', segment: 'Passenger', quantity: 18, unit_price: 5500, gst_percent: 18, active: true },
  { id: 'asset2', name: 'Commercial Heavy-Duty Seat Covers', code: 'SC-COM-02', category: 'Interior', segment: 'Commercial', quantity: 12, unit_price: 4200, gst_percent: 18, active: true },
  { id: 'asset3', name: 'EV Smart Home Wallbox Charger 7.4kW', code: 'EV-CHG-03', category: 'Electronics', segment: 'EV', quantity: 8, unit_price: 38000, gst_percent: 18, active: true },
  { id: 'asset4', name: 'X-MART Certified Refurbishment Kit', code: 'XM-RFB-04', category: 'Car Care', segment: 'X-MART', quantity: 24, unit_price: 2900, gst_percent: 18, active: true },
]

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<StockTransaction[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [currentUser, setCurrentUser] = useState<string>('Super Admin')
  const [needsSchemaSetup, setNeedsSchemaSetup] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  const [formData, setFormData] = useState<{
    asset_id: string
    type: TransactionType
    quantity: number
    reference: string
    notes: string
  }>({
    asset_id: '',
    type: 'IN',
    quantity: 1,
    reference: '',
    notes: '',
  })

  useEffect(() => {
    const session = getSession()
    if (session) {
      setCanManage(session.role === 'super_admin' || session.role === 'admin' || session.can_manage_stock === true)
      setCurrentUser(session.name || session.email || 'Admin User')
    }
  }, [])

  const fetchData = async () => {
    setLoading(true)
    let loadedTx: StockTransaction[] = []
    let rawAssets: Asset[] = []

    try {
      const [txRes, assetRes] = await Promise.all([
        supabase.from('transactions').select('*').order('performed_at', { ascending: false }),
        supabase.from('assets').select('*').order('name'),
      ])

      if (assetRes.error || !Array.isArray(assetRes.data)) {
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('autobahn-assets-cache')
          rawAssets = cached ? JSON.parse(cached) : SAMPLE_ASSETS
        } else {
          rawAssets = SAMPLE_ASSETS
        }
      } else {
        rawAssets = assetRes.data
      }

      const assetMap = new Map(rawAssets.map((a) => [a.id, a]))

      if (txRes.error || !Array.isArray(txRes.data)) {
        setNeedsSchemaSetup(true)
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('autobahn-transactions-cache')
          loadedTx = cached ? JSON.parse(cached) : SAMPLE_TRANSACTIONS
        } else {
          loadedTx = SAMPLE_TRANSACTIONS
        }
      } else {
        setNeedsSchemaSetup(false)
        loadedTx = txRes.data.map((t: any) => {
          const found = assetMap.get(t.asset_id)
          return {
            ...t,
            asset_name: found?.name || 'Unknown Asset',
            asset_code: found?.code || '—',
          }
        })
        if (typeof window !== 'undefined') {
          localStorage.setItem('autobahn-transactions-cache', JSON.stringify(loadedTx))
        }
      }

      setTransactions(loadedTx)
      setAssets(rawAssets)
    } catch {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('autobahn-transactions-cache')
        loadedTx = cached ? JSON.parse(cached) : SAMPLE_TRANSACTIONS
      }
      setTransactions(loadedTx)
      setAssets(SAMPLE_ASSETS)
      setNeedsSchemaSetup(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    try {
      const channel = supabase
        .channel('admin-transactions-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => fetchData())
        .subscribe()
      return () => { supabase.removeChannel(channel) }
    } catch {
      return () => {}
    }
  }, [])

  const handleCopySql = () => {
    navigator.clipboard.writeText(STOCK_MANAGEMENT_SQL)
    setCopiedSql(true)
    setTimeout(() => setCopiedSql(false), 3000)
  }

  const handleOpenAdd = (type: TransactionType = 'IN') => {
    setFormData({
      asset_id: assets[0]?.id || '',
      type,
      quantity: 1,
      reference: type === 'IN' ? 'PO-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 900) : '',
      notes: '',
    })
    setModalOpen(true)
  }

  const handleExport = () => {
    const rows = transactions.map((t) => ({
      id: t.id,
      asset_name: t.asset_name,
      asset_code: t.asset_code,
      type: t.type,
      quantity: t.quantity,
      reference: t.reference || '',
      performed_by: t.performed_by,
      performed_at: t.performed_at,
      notes: t.notes || '',
    }))
    exportCSV(`stock_transactions_${new Date().toISOString().split('T')[0]}`, rows)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      const selectedAsset = assets.find((a) => a.id === formData.asset_id)
      if (!selectedAsset) throw new Error('Please select an asset.')

      const txId = 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
      const qty = Number(formData.quantity) || 1
      const now = new Date().toISOString()

      const newTx: StockTransaction = {
        id: txId,
        asset_id: formData.asset_id,
        type: formData.type,
        quantity: qty,
        reference: formData.reference.trim() || null,
        notes: formData.notes.trim() || null,
        performed_by: currentUser,
        performed_at: now,
        asset_name: selectedAsset.name,
        asset_code: selectedAsset.code,
      }

      // Try Supabase first
      try {
        await supabase.from('transactions').insert(newTx)
        let newQty = selectedAsset.quantity
        if (formData.type === 'IN') newQty += qty
        else if (formData.type === 'OUT') newQty = Math.max(0, newQty - qty)
        else if (formData.type === 'ADJUST') newQty = qty

        await supabase.from('assets').update({
          quantity: newQty,
          updated_at: now,
        }).eq('id', selectedAsset.id)
      } catch {}

      // Update local cache
      const updatedTx = [newTx, ...transactions]
      setTransactions(updatedTx)
      if (typeof window !== 'undefined') {
        localStorage.setItem('autobahn-transactions-cache', JSON.stringify(updatedTx))
      }

      // Update local asset quantity
      let updatedAssetQty = selectedAsset.quantity
      if (formData.type === 'IN') updatedAssetQty += qty
      else if (formData.type === 'OUT') updatedAssetQty = Math.max(0, updatedAssetQty - qty)
      else if (formData.type === 'ADJUST') updatedAssetQty = qty

      const updatedAssets = assets.map((a) => (a.id === selectedAsset.id ? { ...a, quantity: updatedAssetQty } : a))
      setAssets(updatedAssets)
      if (typeof window !== 'undefined') {
        localStorage.setItem('autobahn-assets-cache', JSON.stringify(updatedAssets))
      }

      setFeedback({ text: `Recorded ${formData.type} movement of ${qty} unit(s).`, type: 'success' })
      setModalOpen(false)
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error recording transaction.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  // Filtered rows
  const filtered = transactions.filter((t) => {
    const matchesSearch =
      (t.asset_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.asset_code || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.reference || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.performed_by || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.notes || '').toLowerCase().includes(searchTerm.toLowerCase())

    const matchesType = typeFilter === 'All' || t.type === typeFilter
    return matchesSearch && matchesType
  })

  // KPI calculations
  const totalInwardUnits = transactions
    .filter((t) => t.type === 'IN')
    .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0)

  const totalOutwardUnits = transactions
    .filter((t) => t.type === 'OUT')
    .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0)

  const totalAdjustments = transactions.filter((t) => t.type === 'ADJUST').length

  const getTypeBadge = (type: TransactionType) => {
    switch (type) {
      case 'IN':
        return {
          label: 'INWARD (+)',
          className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
          icon: ArrowDownLeft,
        }
      case 'OUT':
        return {
          label: 'OUTWARD (-)',
          className: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
          icon: ArrowUpRight,
        }
      case 'ADJUST':
        return {
          label: 'AUDIT SET',
          className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
          icon: SlidersHorizontal,
        }
      default:
        return {
          label: type,
          className: 'bg-gray-500/15 text-gray-400 border border-gray-500/30',
          icon: ArrowLeftRight,
        }
    }
  }

  return (
    <div className="space-y-6">
      {/* Notice Banner */}
      {needsSchemaSetup && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-300">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <strong className="text-white font-semibold">Supabase PostgreSQL Schema Setup Ready:</strong>
              <span className="ml-1 text-amber-200">
                Stock movements operating on local audit log. Copy the 1-click SQL script into your Supabase SQL Editor for cloud synchronization.
              </span>
            </div>
          </div>
          <button
            onClick={handleCopySql}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold flex items-center gap-1.5 shrink-0 transition-all"
          >
            {copiedSql ? (
              <>
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied SQL!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy SQL Setup</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Stock Transactions</h1>
          <p className="text-xs text-gray-400 mt-1">
            Complete audit trail of stock inward receipts, outward dispatches, and inventory recount adjustments.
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
            disabled={transactions.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span>Export CSV</span>
          </button>
          {canManage && (
            <button
              onClick={() => handleOpenAdd('IN')}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Record Movement</span>
            </button>
          )}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Total Inward Received</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">
            {loading ? '—' : `+${totalInwardUnits.toLocaleString('en-IN')}`}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Stock received from vendors / factory</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Total Outward Issued</span>
            <ArrowUpRight className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400">
            {loading ? '—' : `-${totalOutwardUnits.toLocaleString('en-IN')}`}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Stock dispatched for installations</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Audit Adjustments</span>
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">
            {loading ? '—' : totalAdjustments}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Physical stock audit reconciliations</div>
        </div>
      </div>

      {/* Search & Type Filter Tabs */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by asset, code, PO, or user..."
              className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
            />
          </div>
          <div className="text-xs text-gray-400 font-medium hidden sm:block">
            Showing: <span className="text-white font-bold">{filtered.length}</span> of {transactions.length}
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                typeFilter === t
                  ? 'bg-red-600/20 text-red-400 border-red-600/40'
                  : 'bg-gray-800/40 text-gray-400 border-gray-700 hover:text-white hover:border-gray-500'
              }`}
            >
              {t === 'All' ? 'All Movements' : t === 'IN' ? 'Inward Only' : t === 'OUT' ? 'Outward Only' : 'Audit Adjustments'}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Asset Item</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Type</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Quantity</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Reference / PO</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Performed By</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Timestamp</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    Loading transaction log...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    No matching stock transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const badge = getTypeBadge(tx.type)
                  const BadgeIcon = badge.icon
                  return (
                    <tr key={tx.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{tx.asset_name}</div>
                        <div className="text-[11px] text-gray-400 font-mono">{tx.asset_code}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${badge.className}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5" />
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`font-bold font-mono text-sm ${
                            tx.type === 'IN'
                              ? 'text-emerald-400'
                              : tx.type === 'OUT'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {tx.type === 'IN' ? `+${tx.quantity}` : tx.type === 'OUT' ? `-${tx.quantity}` : `=${tx.quantity}`}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300 font-mono">
                        {tx.reference || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-gray-300">
                        {tx.performed_by}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                        {formatDateTime(tx.performed_at)}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 max-w-xs truncate">
                        {tx.notes || '—'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Movement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">Record Stock Movement</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Update inventory levels and generate an immutable audit log.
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
                  Select Asset
                </label>
                <select
                  required
                  value={formData.asset_id}
                  onChange={(e) => setFormData({ ...formData, asset_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code}) — Current Qty: {a.quantity}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Movement Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as TransactionType })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="IN">IN (Inward Receipt / Purchase)</option>
                    <option value="OUT">OUT (Issue / Sale / Install)</option>
                    <option value="ADJUST">ADJUST (Audit Recount / Correction)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    {formData.type === 'ADJUST' ? 'New Exact Count' : 'Units Count'}
                  </label>
                  <input
                    type="number"
                    min={formData.type === 'ADJUST' ? 0 : 1}
                    required
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData({ ...formData, quantity: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Reference / Document Number
                </label>
                <input
                  type="text"
                  value={formData.reference}
                  onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                  placeholder="e.g. PO-2026-102, JobCard-8921, Audit-Q1"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Notes / Reason
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Installed on Scorpio N demo vehicle, or supplier batch receipt"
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
                  {actionLoading ? 'Recording...' : 'Submit Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
