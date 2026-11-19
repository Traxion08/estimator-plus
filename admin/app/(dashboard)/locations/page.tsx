'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Location, Branch } from '@/lib/types'
import { getSession } from '@/lib/auth'
import { STOCK_MANAGEMENT_SQL } from '@/lib/stockSchemaSql'
import {
  Warehouse,
  Plus,
  RefreshCw,
  Search,
  CheckCircle,
  XCircle,
  X,
  Pencil,
  Trash2,
  MapPin,
  Database,
  Copy,
} from 'lucide-react'

const SAMPLE_LOCATIONS: Location[] = [
  { id: 'loc1', name: 'Main Dealership Hub (Kochi)', branch_id: 'b1', address: 'Nippon Toyota Q1 Mall, Kochi' },
  { id: 'loc2', name: 'Regional Showroom Warehouse (Kottayam)', branch_id: 'b2', address: 'MC Road, Kottayam' },
  { id: 'loc3', name: 'Commercial Vehicle Spares Depot', branch_id: 'b3', address: 'Kalamassery Highway, Kochi' },
]

const DEFAULT_BRANCHES: Branch[] = [
  { id: 'b1', name: 'Autobahn Q1', city: 'Kochi' },
  { id: 'b2', name: 'Autobahn Mahindra Kottayam', city: 'Kottayam' },
  { id: 'b3', name: 'Autobahn Mahindra CV Ambattkavu', city: 'Kochi' },
]

export default function LocationsPage() {
  const [locations, setLocations] = useState<Location[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingLocation, setEditingLocation] = useState<Location | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [needsSchemaSetup, setNeedsSchemaSetup] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    branch_id: '',
    address: '',
  })

  useEffect(() => {
    const session = getSession()
    if (session) {
      setCanManage(session.role === 'super_admin' || session.role === 'admin' || session.can_manage_stock === true)
    }
  }, [])

  const fetchData = async () => {
    setLoading(true)
    let loadedLocations: Location[] = []
    let loadedBranches: Branch[] = []

    try {
      const [locRes, branchRes] = await Promise.all([
        supabase.from('locations').select('*').order('name'),
        supabase.from('branches').select('*').order('name'),
      ])

      if (locRes.error || !Array.isArray(locRes.data)) {
        setNeedsSchemaSetup(true)
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('autobahn-locations-cache')
          loadedLocations = cached ? JSON.parse(cached) : SAMPLE_LOCATIONS
        } else {
          loadedLocations = SAMPLE_LOCATIONS
        }
      } else {
        setNeedsSchemaSetup(false)
        loadedLocations = locRes.data
        if (typeof window !== 'undefined') {
          localStorage.setItem('autobahn-locations-cache', JSON.stringify(loadedLocations))
        }
      }

      if (branchRes.error || !Array.isArray(branchRes.data)) {
        loadedBranches = DEFAULT_BRANCHES
      } else {
        loadedBranches = branchRes.data
      }

      setLocations(loadedLocations)
      setBranches(loadedBranches)
    } catch {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('autobahn-locations-cache')
        loadedLocations = cached ? JSON.parse(cached) : SAMPLE_LOCATIONS
      }
      setLocations(loadedLocations)
      setBranches(DEFAULT_BRANCHES)
      setNeedsSchemaSetup(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleCopySql = () => {
    navigator.clipboard.writeText(STOCK_MANAGEMENT_SQL)
    setCopiedSql(true)
    setTimeout(() => setCopiedSql(false), 3000)
  }

  const handleOpenAdd = () => {
    setEditingLocation(null)
    setFormData({ name: '', branch_id: branches[0]?.id || 'b1', address: '' })
    setModalOpen(true)
  }

  const handleOpenEdit = (loc: Location) => {
    setEditingLocation(loc)
    setFormData({
      name: loc.name,
      branch_id: loc.branch_id,
      address: loc.address || '',
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this location permanently?')) return
    try {
      await supabase.from('locations').delete().eq('id', id)
    } catch {}

    const updated = locations.filter((l) => l.id !== id)
    setLocations(updated)
    if (typeof window !== 'undefined') {
      localStorage.setItem('autobahn-locations-cache', JSON.stringify(updated))
    }
    setFeedback({ text: 'Location deleted.', type: 'success' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      const id = editingLocation ? editingLocation.id : 'loc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
      const newLoc: Location = {
        id,
        name: formData.name.trim(),
        branch_id: formData.branch_id,
        address: formData.address.trim() || null,
      }

      try {
        await supabase.from('locations').upsert(newLoc)
      } catch {}

      const updated = editingLocation
        ? locations.map((l) => (l.id === id ? newLoc : l))
        : [newLoc, ...locations]

      setLocations(updated)
      if (typeof window !== 'undefined') {
        localStorage.setItem('autobahn-locations-cache', JSON.stringify(updated))
      }

      setFeedback({ text: editingLocation ? 'Location updated.' : 'Location created.', type: 'success' })
      setModalOpen(false)
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error saving location.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  const branchMap = new Map(branches.map((b) => [b.id, b.name]))

  const filtered = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.address || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (branchMap.get(l.branch_id) || '').toLowerCase().includes(searchTerm.toLowerCase())
  )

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
                Locations operating on local cache. Copy the 1-click SQL script into your Supabase SQL Editor to enable cloud sync.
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
          <h1 className="text-2xl font-bold tracking-tight text-white">Warehouses & Storage Locations</h1>
          <p className="text-xs text-gray-400 mt-1">
            Manage physical hubs, stock storage bins, and branch distribution points.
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
          {canManage && (
            <button
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Location</span>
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

      {/* Search */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, address, branch..."
            className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
          />
        </div>
        <div className="text-xs text-gray-400 font-medium hidden sm:block">
          Total Locations: <span className="text-white font-bold">{locations.length}</span>
        </div>
      </div>

      {/* Locations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full text-center py-10 text-gray-500 text-sm">
            Loading storage locations...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full text-center py-10 text-gray-500 text-sm">
            No locations found.
          </div>
        ) : (
          filtered.map((loc) => (
            <div
              key={loc.id}
              className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm hover:border-gray-700 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/15 flex items-center justify-center">
                    <Warehouse className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{loc.name}</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {branchMap.get(loc.branch_id) || 'Regional Hub'}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(loc)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(loc.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              {loc.address && (
                <p className="text-[11px] text-gray-400 mt-3 pl-[52px]">{loc.address}</p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">{editingLocation ? 'Edit Location' : 'Add New Location'}</h2>
                <p className="text-xs text-gray-400 mt-0.5">Define a warehouse or storage point.</p>
              </div>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Location Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Main Warehouse"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Branch</label>
                <select
                  required
                  value={formData.branch_id}
                  onChange={(e) => setFormData({ ...formData, branch_id: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} — {b.city}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Address</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Full address (optional)"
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
                  {actionLoading ? 'Saving...' : editingLocation ? 'Update Location' : 'Create Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
