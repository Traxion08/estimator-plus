'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Vehicle } from '@/lib/types'
import {
  Car,
  Plus,
  RefreshCw,
  Search,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  XCircle,
  Fuel,
  Gauge,
  SlidersHorizontal,
} from 'lucide-react'

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    model: '',
    variant: '',
    year: 2026,
    fuel: 'Diesel',
    transmission: 'Automatic',
    category: 'SUV',
    active: true,
  })

  const fetchVehicles = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('model')

      if (error) throw error
      setVehicles(data || [])
    } catch (err: any) {
      console.error('Error fetching vehicles:', err)
      setFeedback({ text: 'Failed to load vehicle catalog.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchVehicles()

    const channel = supabase
      .channel('admin-vehicles-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => {
        fetchVehicles()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleOpenAdd = () => {
    setEditingVehicle(null)
    setFormData({
      model: '',
      variant: '',
      year: 2026,
      fuel: 'Diesel',
      transmission: 'Automatic',
      category: 'SUV',
      active: true,
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle)
    setFormData({
      model: vehicle.model,
      variant: vehicle.variant,
      year: vehicle.year,
      fuel: vehicle.fuel,
      transmission: vehicle.transmission,
      category: vehicle.category,
      active: vehicle.active,
    })
    setModalOpen(true)
  }

  const handleToggleActive = async (vehicle: Vehicle) => {
    try {
      const newStatus = !vehicle.active
      const { error } = await supabase
        .from('vehicles')
        .update({ active: newStatus })
        .eq('id', vehicle.id)

      if (error) throw error

      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicle.id ? { ...v, active: newStatus } : v))
      )
      setFeedback({
        text: `${vehicle.model} ${vehicle.variant} is now ${newStatus ? 'Active' : 'Inactive'}.`,
        type: 'success',
      })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to update vehicle status.', type: 'error' })
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete vehicle: "${name}"?`)) return
    try {
      const { error } = await supabase.from('vehicles').delete().eq('id', id)
      if (error) throw error

      setVehicles((prev) => prev.filter((v) => v.id !== id))
      setFeedback({ text: `Vehicle "${name}" deleted.`, type: 'success' })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to delete vehicle.', type: 'error' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      if (editingVehicle) {
        const { error } = await supabase
          .from('vehicles')
          .update({
            model: formData.model.trim(),
            variant: formData.variant.trim(),
            year: Number(formData.year) || 2026,
            fuel: formData.fuel,
            transmission: formData.transmission,
            category: formData.category,
            active: formData.active,
          })
          .eq('id', editingVehicle.id)

        if (error) throw error
        setFeedback({ text: 'Vehicle updated successfully.', type: 'success' })
      } else {
        const newId = 'v-' + Date.now().toString(36)
        const { error } = await supabase.from('vehicles').insert({
          id: newId,
          model: formData.model.trim(),
          variant: formData.variant.trim(),
          year: Number(formData.year) || 2026,
          fuel: formData.fuel,
          transmission: formData.transmission,
          category: formData.category,
          active: formData.active,
        })

        if (error) throw error
        setFeedback({ text: 'New vehicle created successfully.', type: 'success' })
      }

      setModalOpen(false)
      fetchVehicles()
    } catch (err: any) {
      console.error('Error saving vehicle:', err)
      setFeedback({ text: err.message || 'Failed to save vehicle.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  const categories = Array.from(new Set(vehicles.map((v) => v.category).filter(Boolean)))

  const filteredVehicles = vehicles.filter((v) => {
    const matchesSearch =
      v.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.variant.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.category.toLowerCase().includes(searchTerm.toLowerCase())

    if (!matchesSearch) return false
    if (categoryFilter !== 'all' && v.category !== categoryFilter) return false
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Vehicles Catalog</h1>
          <p className="text-xs text-gray-400 mt-1">
            Mahindra model lineup, powertrain specs, and showroom variants available for accessories fitment.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchVehicles}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-red-500' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Vehicle</span>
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

      {/* Filters and Search Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by model, variant, category..."
            className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-gray-400">Category:</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="all">All Categories ({vehicles.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Vehicles Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Model & Variant</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Year</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Fuel</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Transmission</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Category</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    Loading vehicle models...
                  </td>
                </tr>
              ) : filteredVehicles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    No matching vehicles in catalog.
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((vehicle) => (
                  <tr key={vehicle.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-white text-sm">{vehicle.model}</div>
                      <div className="text-[11px] text-gray-400">{vehicle.variant}</div>
                    </td>
                    <td className="px-5 py-3.5 text-gray-300 font-mono">
                      {vehicle.year}
                    </td>
                    <td className="px-5 py-3.5 text-gray-300">
                      <span className="inline-flex items-center gap-1">
                        <Fuel className="w-3.5 h-3.5 text-amber-500" />
                        {vehicle.fuel}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-gray-300">
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="w-3.5 h-3.5 text-blue-400" />
                        {vehicle.transmission}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded-md bg-gray-800 border border-gray-700 text-gray-300 text-[11px]">
                        {vehicle.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleToggleActive(vehicle)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                          vehicle.active
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            vehicle.active ? 'bg-emerald-400' : 'bg-red-400'
                          }`}
                        />
                        {vehicle.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEdit(vehicle)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                          title="Edit Vehicle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(vehicle.id, `${vehicle.model} ${vehicle.variant}`)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Delete Vehicle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Vehicle Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingVehicle ? 'Edit Vehicle Model' : 'Add Vehicle to Catalog'}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Set Mahindra model name, trim variant, and mechanical specs.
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
                  Model Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g. Scorpio N, XUV 3XO, Thar Roxx"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Variant Trim
                </label>
                <input
                  type="text"
                  required
                  value={formData.variant}
                  onChange={(e) => setFormData({ ...formData, variant: e.target.value })}
                  placeholder="e.g. AX7L Diesel 4x4 AT"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Model Year
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.year}
                    onChange={(e) =>
                      setFormData({ ...formData, year: parseInt(e.target.value, 10) || 2026 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="e.g. Compact SUV, SUV, Off-Road"
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Fuel Type
                  </label>
                  <select
                    value={formData.fuel}
                    onChange={(e) => setFormData({ ...formData, fuel: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="Diesel">Diesel</option>
                    <option value="Petrol">Petrol</option>
                    <option value="Electric">Electric</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Transmission
                  </label>
                  <select
                    value={formData.transmission}
                    onChange={(e) => setFormData({ ...formData, transmission: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="Automatic">Automatic</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                  />
                  <span>Active in Estimator selector</span>
                </label>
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
                  {actionLoading ? 'Saving...' : editingVehicle ? 'Save Changes' : 'Create Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
