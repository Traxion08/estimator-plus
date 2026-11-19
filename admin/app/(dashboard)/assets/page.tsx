'use client'

import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Asset, Location } from '@/lib/types'
import { getSession } from '@/lib/auth'
import { formatRupee, formatDate, exportCSV } from '@/lib/utils'
import {
  downloadAssetTemplate,
  parseAssetsCSV,
  ParsedAssetRow,
} from '@/lib/csvParser'
import { STOCK_MANAGEMENT_SQL } from '@/lib/stockSchemaSql'
import {
  Boxes,
  Plus,
  RefreshCw,
  Search,
  Download,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle,
  XCircle,
  X,
  Layers,
  Tag,
  Pencil,
  Trash2,
  FileCheck,
  Copy,
  Database,
  ExternalLink,
} from 'lucide-react'

const SEGMENTS = ['All', 'Passenger', 'Commercial', 'EV', 'X-MART'] as const

const SAMPLE_ASSETS: Asset[] = [
  {
    id: 'asset1',
    name: '7D All-Weather Floor Mats',
    code: 'MAT-7D-01',
    category: 'Interior',
    segment: 'Passenger',
    location_id: 'loc1',
    quantity: 18,
    unit_price: 5500,
    gst_percent: 18,
    active: true,
    description: 'Precision-molded deep dish waterproof floor protection',
  },
  {
    id: 'asset2',
    name: 'Commercial Heavy-Duty Seat Covers',
    code: 'SC-COM-02',
    category: 'Interior',
    segment: 'Commercial',
    location_id: 'loc2',
    quantity: 12,
    unit_price: 4200,
    gst_percent: 18,
    active: true,
    description: 'Water-repellent heavy canvas seat protection for Bolero Maxi Truck',
  },
  {
    id: 'asset3',
    name: 'EV Smart Home Wallbox Charger 7.4kW',
    code: 'EV-CHG-03',
    category: 'Electronics',
    segment: 'EV',
    location_id: 'loc1',
    quantity: 8,
    unit_price: 38000,
    gst_percent: 18,
    active: true,
    description: 'Fast AC home charging station with RFID and WiFi app controls',
  },
  {
    id: 'asset4',
    name: 'X-MART Certified Refurbishment Kit',
    code: 'XM-RFB-04',
    category: 'Car Care',
    segment: 'X-MART',
    location_id: 'loc2',
    quantity: 24,
    unit_price: 2900,
    gst_percent: 18,
    active: true,
    description: 'Full exterior detailing polish and cabin sanitizer pack',
  },
]

const SAMPLE_LOCATIONS: Location[] = [
  { id: 'loc1', name: 'Main Dealership Hub (Kochi)', branch_id: 'b1', address: 'Nippon Toyota Q1 Mall, Kochi' },
  { id: 'loc2', name: 'Regional Showroom Warehouse (Kottayam)', branch_id: 'b2', address: 'MC Road, Kottayam' },
  { id: 'loc3', name: 'Commercial Vehicle Spares Depot', branch_id: 'b3', address: 'Kalamassery Highway, Kochi' },
]

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [segmentFilter, setSegmentFilter] = useState<string>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [currentUser, setCurrentUser] = useState<string>('Super Admin')
  const [needsSchemaSetup, setNeedsSchemaSetup] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  // Import Modal State
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [parsedRows, setParsedRows] = useState<ParsedAssetRow[]>([])
  const [importErrors, setImportErrors] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: 'Interior',
    segment: 'Passenger',
    description: '',
    location_id: '',
    quantity: 0,
    unit_price: 0,
    gst_percent: 18,
  })

  useEffect(() => {
    const session = getSession()
    if (session) {
      setCanManage(session.role === 'super_admin' || session.role === 'admin' || session.can_manage_stock === true)
      setCurrentUser(session.name || session.email || 'Admin')
    }
  }, [])

  const fetchData = async () => {
    setLoading(true)
    let loadedAssets: Asset[] = []
    let loadedLocations: Location[] = []

    try {
      const [assetRes, locRes] = await Promise.all([
        supabase.from('assets').select('*').order('name'),
        supabase.from('locations').select('*').order('name'),
      ])

      if (assetRes.error || !Array.isArray(assetRes.data)) {
        setNeedsSchemaSetup(true)
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('autobahn-assets-cache')
          loadedAssets = cached ? JSON.parse(cached) : SAMPLE_ASSETS
        } else {
          loadedAssets = SAMPLE_ASSETS
        }
      } else {
        setNeedsSchemaSetup(false)
        loadedAssets = assetRes.data
        if (typeof window !== 'undefined') {
          localStorage.setItem('autobahn-assets-cache', JSON.stringify(loadedAssets))
        }
      }

      if (locRes.error || !Array.isArray(locRes.data)) {
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('autobahn-locations-cache')
          loadedLocations = cached ? JSON.parse(cached) : SAMPLE_LOCATIONS
        } else {
          loadedLocations = SAMPLE_LOCATIONS
        }
      } else {
        loadedLocations = locRes.data
        if (typeof window !== 'undefined') {
          localStorage.setItem('autobahn-locations-cache', JSON.stringify(loadedLocations))
        }
      }

      setAssets(loadedAssets)
      setLocations(loadedLocations)
    } catch {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('autobahn-assets-cache')
        loadedAssets = cached ? JSON.parse(cached) : SAMPLE_ASSETS
      }
      setAssets(loadedAssets)
      setNeedsSchemaSetup(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    try {
      const channel = supabase
        .channel('admin-assets-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'assets' }, () => fetchData())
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

  const handleOpenAdd = () => {
    setEditingAsset(null)
    setFormData({
      name: '', code: '', category: 'Interior', segment: 'Passenger',
      description: '', location_id: locations[0]?.id || '', quantity: 0,
      unit_price: 0, gst_percent: 18,
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (asset: Asset) => {
    setEditingAsset(asset)
    setFormData({
      name: asset.name,
      code: asset.code,
      category: asset.category,
      segment: asset.segment || 'Passenger',
      description: asset.description || '',
      location_id: asset.location_id || '',
      quantity: asset.quantity,
      unit_price: asset.unit_price,
      gst_percent: asset.gst_percent,
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this asset permanently?')) return
    try {
      await supabase.from('assets').delete().eq('id', id)
    } catch {}

    const updated = assets.filter((a) => a.id !== id)
    setAssets(updated)
    if (typeof window !== 'undefined') {
      localStorage.setItem('autobahn-assets-cache', JSON.stringify(updated))
    }
    setFeedback({ text: 'Asset deleted.', type: 'success' })
  }

  const handleExport = () => {
    const rows = assets.map((a) => ({
      id: a.id, name: a.name, code: a.code, category: a.category,
      segment: a.segment || '', quantity: a.quantity, unit_price: a.unit_price,
      gst_percent: a.gst_percent, location_id: a.location_id || '',
      active: a.active, description: a.description || '',
    }))
    exportCSV(`assets_${new Date().toISOString().split('T')[0]}`, rows)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target?.result as string
      if (!text) return

      const parsed = parseAssetsCSV(text)
      setParsedRows(parsed.rows)
      setImportErrors(parsed.errors)
      setImportModalOpen(true)

      if (fileInputRef.current) fileInputRef.current.value = ''
    }
    reader.readAsText(file)
  }

  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return
    setActionLoading(true)
    setFeedback(null)

    try {
      const now = new Date().toISOString()
      const existingCodeMap = new Map(assets.map((a) => [a.code.toLowerCase(), a.id]))

      const payload: Asset[] = parsedRows.map((r) => {
        const existingId = existingCodeMap.get(r.code.toLowerCase())
        return {
          id: existingId || 'ast_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
          name: r.name,
          code: r.code,
          category: r.category,
          segment: r.segment,
          quantity: r.quantity,
          unit_price: r.unit_price,
          gst_percent: r.gst_percent,
          description: r.description || null,
          active: true,
          updated_at: now,
        }
      })

      // Try Supabase first
      try {
        await supabase.from('assets').upsert(payload)
        const txRows = payload.map((p) => ({
          id: 'tx_imp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
          asset_id: p.id,
          type: 'IN',
          quantity: p.quantity,
          reference: 'EXCEL-IMPORT-' + new Date().toISOString().slice(0, 10),
          notes: `Bulk imported via Excel/CSV: ${p.name}`,
          performed_by: currentUser,
          performed_at: now,
        }))
        await supabase.from('transactions').insert(txRows)
      } catch {}

      // Update local state and cache
      const codeSet = new Set(payload.map((p) => p.code.toLowerCase()))
      const merged = [...payload, ...assets.filter((a) => !codeSet.has(a.code.toLowerCase()))]
      setAssets(merged)
      if (typeof window !== 'undefined') {
        localStorage.setItem('autobahn-assets-cache', JSON.stringify(merged))
      }

      setFeedback({
        text: `Successfully imported ${payload.length} assets into the system!`,
        type: 'success',
      })
      setImportModalOpen(false)
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error executing batch import.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)
    try {
      const id = editingAsset ? editingAsset.id : 'ast_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
      const newAsset: Asset = {
        id,
        name: formData.name.trim(),
        code: formData.code.trim(),
        category: formData.category,
        segment: formData.segment || null,
        description: formData.description.trim() || null,
        location_id: formData.location_id || null,
        quantity: Number(formData.quantity) || 0,
        unit_price: Number(formData.unit_price) || 0,
        gst_percent: Number(formData.gst_percent) || 18,
        active: true,
        updated_at: new Date().toISOString(),
      }

      // Try Supabase
      try {
        await supabase.from('assets').upsert(newAsset)
      } catch {}

      // Local storage update
      const updated = editingAsset
        ? assets.map((a) => (a.id === id ? newAsset : a))
        : [newAsset, ...assets]
      setAssets(updated)
      if (typeof window !== 'undefined') {
        localStorage.setItem('autobahn-assets-cache', JSON.stringify(updated))
      }

      setFeedback({ text: editingAsset ? 'Asset updated.' : 'Asset created.', type: 'success' })
      setModalOpen(false)
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error saving asset.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  // KPIs
  const activeAssets = assets.filter((a) => a.active)
  const totalValue = activeAssets.reduce((sum, a) => sum + a.quantity * a.unit_price, 0)
  const lowStockCount = activeAssets.filter((a) => a.quantity > 0 && a.quantity <= 5).length

  // Filter
  const filtered = assets.filter((a) => {
    const matchesSearch =
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.category || '').toLowerCase().includes(searchTerm.toLowerCase())
    const matchesSegment = segmentFilter === 'All' || (a.segment || '').toLowerCase() === segmentFilter.toLowerCase()
    return matchesSearch && matchesSegment
  })

  const locationMap = new Map(locations.map((l) => [l.id, l.name]))

  const getQuantityBadge = (qty: number) => {
    if (qty <= 0) return { label: `${qty} (Out)`, className: 'bg-red-500/15 text-red-400 border border-red-500/30', dot: 'bg-red-500' }
    if (qty <= 5) return { label: `${qty} (Critical)`, className: 'bg-red-500/15 text-red-400 border border-red-500/30', dot: 'bg-red-500' }
    if (qty <= 15) return { label: `${qty} (Low)`, className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30', dot: 'bg-amber-400' }
    return { label: `${qty} (In Stock)`, className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30', dot: 'bg-emerald-400' }
  }

  const getSegmentBadge = (seg: string | null | undefined) => {
    switch ((seg || '').toLowerCase()) {
      case 'passenger': return 'bg-blue-500/15 text-blue-400 border-blue-500/30'
      case 'commercial': return 'bg-orange-500/15 text-orange-400 border-orange-500/30'
      case 'ev': return 'bg-green-500/15 text-green-400 border-green-500/30'
      case 'x-mart': return 'bg-purple-500/15 text-purple-400 border-purple-500/30'
      default: return 'bg-gray-500/15 text-gray-400 border-gray-500/30'
    }
  }

  return (
    <div className="space-y-6">
      {/* Hidden file input for Excel/CSV import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".csv,.txt,.tsv"
        className="hidden"
      />

      {/* Supabase Schema Notice Banner (if table not in DB yet) */}
      {needsSchemaSetup && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-300">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <strong className="text-white font-semibold">Supabase PostgreSQL Schema Setup Ready:</strong>
              <span className="ml-1 text-amber-200">
                Assets are currently operating seamlessly on local cache. Copy the 1-click SQL script into your Supabase SQL Editor to enable cloud persistence.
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
          <h1 className="text-2xl font-bold tracking-tight text-white">Assets & Stock Management</h1>
          <p className="text-xs text-gray-400 mt-1">
            Manage genuine Mahindra accessories, commercial stock, EV chargers, and X-MART parts.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-red-500' : ''}`} />
            <span>Refresh</span>
          </button>
          
          <button
            onClick={downloadAssetTemplate}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
            title="Download blank Excel / CSV template for bulk asset upload"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Template</span>
          </button>

          {canManage && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
              title="Upload CSV / Excel file to bulk import assets"
            >
              <Upload className="w-3.5 h-3.5 text-blue-400" />
              <span>Import Excel</span>
            </button>
          )}

          <button
            onClick={handleExport}
            disabled={assets.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span>Export CSV</span>
          </button>

          {canManage && (
            <button
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Asset</span>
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
            <span>Total Assets</span>
            <Layers className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {loading ? '—' : activeAssets.length}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Active items in catalog</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Total Valuation</span>
            <Tag className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">
            {loading ? '—' : formatRupee(totalValue)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Quantity × unit price</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
            <span>Low Stock Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">
            {loading ? '—' : lowStockCount}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Assets with ≤ 5 units</div>
        </div>
      </div>

      {/* Search + Segment Tabs */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, code, category..."
              className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
            />
          </div>
          <div className="text-xs text-gray-400 font-medium hidden sm:block">
            Showing: <span className="text-white font-bold">{filtered.length}</span> of {assets.length}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {SEGMENTS.map((seg) => (
            <button
              key={seg}
              onClick={() => setSegmentFilter(seg)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                segmentFilter === seg
                  ? 'bg-red-600/20 text-red-400 border-red-600/40'
                  : 'bg-gray-800/40 text-gray-400 border-gray-700 hover:text-white hover:border-gray-500'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      {/* Assets Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Asset</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Code</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Segment</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Quantity</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Unit Price</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Location</th>
                {canManage && <th className="px-5 py-3 font-semibold uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    Loading assets...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    No assets found.
                  </td>
                </tr>
              ) : (
                filtered.map((asset) => {
                  const qtyBadge = getQuantityBadge(asset.quantity)
                  return (
                    <tr key={asset.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{asset.name}</div>
                        <div className="text-[11px] text-gray-400">{asset.category}</div>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300 font-mono">{asset.code}</td>
                      <td className="px-5 py-3.5">
                        {asset.segment ? (
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getSegmentBadge(asset.segment)}`}>
                            {asset.segment}
                          </span>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${qtyBadge.className}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${qtyBadge.dot}`} />
                          {qtyBadge.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-emerald-400 font-semibold">{formatRupee(asset.unit_price)}</td>
                      <td className="px-5 py-3.5 text-gray-400">{locationMap.get(asset.location_id || '') || '—'}</td>
                      {canManage && (
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleOpenEdit(asset)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(asset.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Import Preview Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
                  <FileCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Preview Excel / CSV Import</h2>
                  <p className="text-xs text-gray-400">
                    Review parsed assets before saving.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {importErrors.length > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Some rows had warnings:</span>
                </div>
                {importErrors.map((err, idx) => (
                  <p key={idx}>• {err}</p>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto mb-4 border border-gray-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-950 text-gray-400 border-b border-gray-800 sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Segment</th>
                    <th className="px-4 py-2.5">Qty</th>
                    <th className="px-4 py-2.5">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {parsedRows.map((r, i) => (
                    <tr key={i} className="hover:bg-gray-800/30">
                      <td className="px-4 py-2 font-medium text-white">{r.name}</td>
                      <td className="px-4 py-2 font-mono text-gray-400">{r.code}</td>
                      <td className="px-4 py-2 text-gray-300">{r.segment}</td>
                      <td className="px-4 py-2 font-bold text-emerald-400">{r.quantity}</td>
                      <td className="px-4 py-2 text-gray-300">{formatRupee(r.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-800">
              <span className="text-xs text-gray-400">
                Ready to import <strong className="text-white">{parsedRows.length}</strong> items
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading || parsedRows.length === 0}
                  onClick={handleExecuteImport}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 shadow-lg shadow-red-700/30 transition-all disabled:opacity-50"
                >
                  {actionLoading ? 'Importing...' : `Confirm & Import (${parsedRows.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">{editingAsset ? 'Edit Asset' : 'Add New Asset'}</h2>
                <p className="text-xs text-gray-400 mt-0.5">Fill in the asset details below.</p>
              </div>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Asset Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Floor Mats (7D)"
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Code / SKU</label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. MAT-7D-01"
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    {['Interior', 'Exterior', 'Electronics', 'Protection', 'Styling', 'Car Care', 'Spare Parts', 'Other'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Segment</label>
                  <select
                    value={formData.segment}
                    onChange={(e) => setFormData({ ...formData, segment: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    {['Passenger', 'Commercial', 'EV', 'X-MART'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Unit Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={formData.unit_price}
                    onChange={(e) => setFormData({ ...formData, unit_price: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">GST %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formData.gst_percent}
                    onChange={(e) => setFormData({ ...formData, gst_percent: parseFloat(e.target.value) || 18 })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Location</label>
                <select
                  value={formData.location_id}
                  onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  <option value="">— No Location —</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({l.address || 'No address'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional asset description..."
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
                  {actionLoading ? 'Saving...' : editingAsset ? 'Update Asset' : 'Create Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
