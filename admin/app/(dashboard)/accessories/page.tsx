'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Accessory, Vehicle } from '@/lib/types'
import { formatRupee, formatDate } from '@/lib/utils'
import {
  Wrench,
  Plus,
  RefreshCw,
  Search,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  XCircle,
  Check,
  Tag,
  DollarSign,
  Package,
} from 'lucide-react'

export default function AccessoriesPage() {
  const [accessories, setAccessories] = useState<Accessory[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAccessory, setEditingAccessory] = useState<Accessory | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: 'Interior',
    price: 0,
    install_cost: 0,
    gst_percent: 18,
    in_stock: true,
    description: '',
    compatible_vehicles: [] as string[],
    active: true,
  })

  const fetchData = async () => {
    setLoading(true)
    try {
      const [accRes, vehRes] = await Promise.all([
        supabase.from('accessories').select('*').order('name'),
        supabase.from('vehicles').select('*').order('model'),
      ])

      if (accRes.error) throw accRes.error
      if (vehRes.error) throw vehRes.error

      setAccessories(accRes.data || [])
      setVehicles(vehRes.data || [])
    } catch (err: any) {
      console.error('Error fetching accessories:', err)
      setFeedback({ text: 'Failed to load accessories catalog.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()

    const channel = supabase
      .channel('admin-accessories-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'accessories' }, () => {
        fetchData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleOpenAdd = () => {
    setEditingAccessory(null)
    setFormData({
      name: '',
      code: 'ACC-' + Math.floor(100 + Math.random() * 900),
      category: 'Interior',
      price: 2500,
      install_cost: 0,
      gst_percent: 18,
      in_stock: true,
      description: '',
      compatible_vehicles: vehicles.map((v) => v.id),
      active: true,
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (acc: Accessory) => {
    setEditingAccessory(acc)
    setFormData({
      name: acc.name,
      code: acc.code,
      category: acc.category,
      price: acc.price,
      install_cost: acc.install_cost || 0,
      gst_percent: acc.gst_percent || 18,
      in_stock: acc.in_stock,
      description: acc.description || '',
      compatible_vehicles: acc.compatible_vehicles || [],
      active: acc.active,
    })
    setModalOpen(true)
  }

  const handleToggleStock = async (acc: Accessory) => {
    try {
      const newStock = !acc.in_stock
      const { error } = await supabase
        .from('accessories')
        .update({ in_stock: newStock })
        .eq('id', acc.id)

      if (error) throw error

      setAccessories((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, in_stock: newStock } : a))
      )
      setFeedback({
        text: `${acc.name} stock status updated to ${newStock ? 'In Stock' : 'Out of Stock'}.`,
        type: 'success',
      })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to update stock state.', type: 'error' })
    }
  }

  const handleToggleActive = async (acc: Accessory) => {
    try {
      const newActive = !acc.active
      const { error } = await supabase
        .from('accessories')
        .update({ active: newActive })
        .eq('id', acc.id)

      if (error) throw error

      setAccessories((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, active: newActive } : a))
      )
      setFeedback({
        text: `${acc.name} is now ${newActive ? 'Active' : 'Inactive'}.`,
        type: 'success',
      })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to update active state.', type: 'error' })
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete accessory: "${name}"?`)) return
    try {
      const { error } = await supabase.from('accessories').delete().eq('id', id)
      if (error) throw error

      setAccessories((prev) => prev.filter((a) => a.id !== id))
      setFeedback({ text: `Accessory "${name}" removed.`, type: 'success' })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to delete accessory.', type: 'error' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      if (editingAccessory) {
        const { error } = await supabase
          .from('accessories')
          .update({
            name: formData.name.trim(),
            code: formData.code.trim(),
            category: formData.category,
            price: Number(formData.price) || 0,
            install_cost: Number(formData.install_cost) || 0,
            gst_percent: Number(formData.gst_percent) || 18,
            in_stock: formData.in_stock,
            description: formData.description.trim() || null,
            compatible_vehicles: formData.compatible_vehicles,
            active: formData.active,
          })
          .eq('id', editingAccessory.id)

        if (error) throw error
        setFeedback({ text: 'Accessory updated successfully.', type: 'success' })
      } else {
        const newId = 'acc-' + Date.now().toString(36)
        const { error } = await supabase.from('accessories').insert({
          id: newId,
          name: formData.name.trim(),
          code: formData.code.trim(),
          category: formData.category,
          price: Number(formData.price) || 0,
          install_cost: Number(formData.install_cost) || 0,
          gst_percent: Number(formData.gst_percent) || 18,
          in_stock: formData.in_stock,
          description: formData.description.trim() || null,
          compatible_vehicles: formData.compatible_vehicles,
          active: formData.active,
        })

        if (error) throw error
        setFeedback({ text: 'New accessory added to catalog.', type: 'success' })
      }

      setModalOpen(false)
      fetchData()
    } catch (err: any) {
      console.error('Error saving accessory:', err)
      setFeedback({ text: err.message || 'Failed to save accessory item.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  const categories = Array.from(new Set(accessories.map((a) => a.category).filter(Boolean)))

  const filteredAccessories = accessories.filter((a) => {
    const matchesSearch =
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.category.toLowerCase().includes(searchTerm.toLowerCase())

    if (!matchesSearch) return false
    if (categoryFilter !== 'all' && a.category !== categoryFilter) return false
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Accessories Catalog</h1>
          <p className="text-xs text-gray-400 mt-1">
            Genuine Mahindra accessories pricing, fitment labor charges, GST slabs, and showroom availability.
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
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Accessory</span>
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

      {/* Filter and Search Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by accessory name, part code..."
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
            <option value="all">All Categories ({accessories.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Accessories Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Accessory Name</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Code</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Category</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Price (₹)</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Fitting (₹)</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">GST</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Stock</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Active</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-gray-500">
                    Loading accessory catalog...
                  </td>
                </tr>
              ) : filteredAccessories.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-gray-500">
                    No matching accessories found.
                  </td>
                </tr>
              ) : (
                filteredAccessories.map((acc) => (
                  <tr key={acc.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-3.5 max-w-xs">
                      <div className="font-semibold text-white truncate">{acc.name}</div>
                      {acc.description && (
                        <div className="text-[11px] text-gray-400 truncate">{acc.description}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-gray-300">
                      {acc.code}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded-md bg-gray-800 border border-gray-700 text-gray-300 text-[11px]">
                        {acc.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-white">
                      {formatRupee(acc.price)}
                    </td>
                    <td className="px-5 py-3.5 text-gray-300">
                      {formatRupee(acc.install_cost)}
                    </td>
                    <td className="px-5 py-3.5 text-gray-400 font-mono">
                      {acc.gst_percent || 18}%
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleToggleStock(acc)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                          acc.in_stock
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            acc.in_stock ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                        {acc.in_stock ? 'In Stock' : 'Out of Stock'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleToggleActive(acc)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                          acc.active
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : 'bg-red-500/15 text-red-400 border border-red-500/30'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            acc.active ? 'bg-blue-400' : 'bg-red-400'
                          }`}
                        />
                        {acc.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEdit(acc)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                          title="Edit Accessory"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(acc.id, acc.name)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Delete Accessory"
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

      {/* Add / Edit Accessory Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingAccessory ? 'Edit Accessory' : 'Add New Accessory'}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Set part code, category, MRP, and installation fee.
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
                  Accessory Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. 7D All-Weather Floor Mats"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Part Code / SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="MAT-7D-01"
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="Interior">Interior</option>
                    <option value="Exterior">Exterior</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Protection">Protection</option>
                    <option value="Styling">Styling</option>
                    <option value="Car Care">Car Care</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    MRP Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formData.price}
                    onChange={(e) =>
                      setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Install Cost (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.install_cost}
                    onChange={(e) =>
                      setFormData({ ...formData, install_cost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    GST %
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.gst_percent}
                    onChange={(e) =>
                      setFormData({ ...formData, gst_percent: parseFloat(e.target.value) || 18 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Product Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Precision OEM fitment details, warranty, etc."
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="pt-2 flex items-center gap-6">
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.in_stock}
                    onChange={(e) => setFormData({ ...formData, in_stock: e.target.checked })}
                    className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                  />
                  <span>Mark as In Stock</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                  />
                  <span>Active in Estimator</span>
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
                  {actionLoading ? 'Saving...' : editingAccessory ? 'Save Changes' : 'Create Accessory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
