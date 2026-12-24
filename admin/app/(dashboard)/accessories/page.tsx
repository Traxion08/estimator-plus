'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Accessory, AccessoryVariant, Vehicle } from '@/lib/types'
import { formatRupee } from '@/lib/utils'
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
  Palette,
  Layers,
  Car,
} from 'lucide-react'

const MAHINDRA_COLOR_PRESETS = [
  { name: 'Ebony Black', code: '#1a1a1a', suffix: 'BLK' },
  { name: 'Desert Tan', code: '#c29b38', suffix: 'TAN' },
  { name: 'Saddle Brown', code: '#8b4513', suffix: 'BRN' },
  { name: 'Dual-Tone Red/Black', code: '#8b1e1e', suffix: 'DTR' },
  { name: 'Piano Black', code: '#111111', suffix: 'PBLK' },
  { name: 'Silver / Chrome', code: '#c0c0c0', suffix: 'SLV' },
  { name: 'Everest White', code: '#f8f9fa', suffix: 'WHT' },
  { name: 'Carbon Fiber', code: '#2b2b2b', suffix: 'CF' },
]

export default function AccessoriesPage() {
  const [accessories, setAccessories] = useState<Accessory[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [stockCounts, setStockCounts] = useState<Record<string, number>>({})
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
    price: 2500,
    install_cost: 0,
    gst_percent: 18,
    in_stock: true,
    description: '',
    compatible_vehicles: [] as string[],
    active: true,
    has_variants: false,
    variants: [] as AccessoryVariant[],
  })

  const fetchData = async () => {
    setLoading(true)
    try {
      const [accRes, vehRes, stockRes] = await Promise.all([
        supabase.from('accessories').select('*').order('name'),
        supabase.from('vehicles').select('*').order('model'),
        supabase.from('stock_records').select('accessory_id, quantity'),
      ])

      if (accRes.error) throw accRes.error
      if (vehRes.error) throw vehRes.error

      const counts: Record<string, number> = {}
      for (const row of stockRes.data || []) {
        const key = String((row as any).accessory_id)
        const qty = Number((row as any).quantity) || 0
        counts[key] = (counts[key] || 0) + qty
      }
      setStockCounts(counts)

      const mappedAcc: Accessory[] = (accRes.data || []).map((a: any) => {
        let variants: AccessoryVariant[] = []
        let desc = a.description || ''
        if (Array.isArray(a.variants)) {
          variants = a.variants
        } else if (typeof a.description === 'string' && a.description.startsWith('{')) {
          try {
            const parsed = JSON.parse(a.description)
            if (parsed && Array.isArray(parsed.variants)) {
              variants = parsed.variants
              desc = parsed.summary || ''
            }
          } catch {}
        }
        return {
          ...a,
          description: desc,
          has_variants: variants.length > 0,
          variants,
        }
      })

      setAccessories(mappedAcc)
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
    const baseCode = 'ACC-' + Math.floor(100 + Math.random() * 900)
    setFormData({
      name: '',
      code: baseCode,
      category: 'Interior',
      price: 2500,
      install_cost: 0,
      gst_percent: 18,
      in_stock: true,
      description: '',
      compatible_vehicles: vehicles.map((v) => v.id),
      active: true,
      has_variants: false,
      variants: [],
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
      has_variants: Boolean(acc.variants && acc.variants.length > 0),
      variants: acc.variants ? [...acc.variants] : [],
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

  // Variant Builder Helpers
  const handleAddPresetColor = (preset: (typeof MAHINDRA_COLOR_PRESETS)[0]) => {
    if (formData.variants.some((v) => v.color.toLowerCase() === preset.name.toLowerCase())) {
      return
    }
    const sku = `${formData.code || 'ACC'}-${preset.suffix}`
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: 'var-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          color: preset.name,
          color_code: preset.code,
          sku: sku,
          price: prev.price || 2500,
          in_stock: true,
        },
      ],
    }))
  }

  const handleAddCustomVariant = () => {
    const num = formData.variants.length + 1
    const sku = `${formData.code || 'ACC'}-V${num}`
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: 'var-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          color: `Color Option ${num}`,
          color_code: '#4a5568',
          sku: sku,
          price: prev.price || 2500,
          in_stock: true,
        },
      ],
    }))
  }

  const handleUpdateVariant = (
    index: number,
    field: keyof AccessoryVariant,
    value: string | number | boolean
  ) => {
    setFormData((prev) => {
      const nextVariants = [...prev.variants]
      nextVariants[index] = {
        ...nextVariants[index],
        [field]: value,
      }
      return { ...prev, variants: nextVariants }
    })
  }

  const handleRemoveVariant = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }))
  }

  // Vehicle Compatibility Helpers
  const handleToggleVehicle = (vehId: string) => {
    setFormData((prev) => {
      const current = prev.compatible_vehicles || []
      const exists = current.includes(vehId)
      return {
        ...prev,
        compatible_vehicles: exists
          ? current.filter((id) => id !== vehId)
          : [...current, vehId],
      }
    })
  }

  const handleSelectAllVehicles = () => {
    setFormData((prev) => ({
      ...prev,
      compatible_vehicles: vehicles.map((v) => v.id),
    }))
  }

  const handleClearAllVehicles = () => {
    setFormData((prev) => ({
      ...prev,
      compatible_vehicles: [],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      // Serialize variants into JSON inside description column to guarantee 100% schema compatibility
      let descToSave = formData.description.trim() || null
      if (formData.has_variants && formData.variants.length > 0) {
        descToSave = JSON.stringify({
          summary: formData.description.trim(),
          variants: formData.variants,
          has_variants: true,
        })
      }

      // Base price defaults to lowest variant price if variants configured
      const lowestVariantPrice =
        formData.has_variants && formData.variants.length > 0
          ? Math.min(...formData.variants.map((v) => Number(v.price) || 0))
          : Number(formData.price) || 0

      const payload = {
        name: formData.name.trim(),
        code: formData.code.trim(),
        category: formData.category,
        price: lowestVariantPrice,
        install_cost: Number(formData.install_cost) || 0,
        gst_percent: Number(formData.gst_percent) || 18,
        in_stock: formData.in_stock,
        description: descToSave,
        compatible_vehicles: formData.compatible_vehicles,
        active: formData.active,
      }

      if (editingAccessory) {
        const { error } = await supabase
          .from('accessories')
          .update(payload)
          .eq('id', editingAccessory.id)

        if (error) throw error
        setFeedback({ text: 'Accessory updated successfully.', type: 'success' })
      } else {
        const newId = 'acc-' + Date.now().toString(36)
        const { error } = await supabase.from('accessories').insert({
          id: newId,
          ...payload,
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
    const q = searchTerm.toLowerCase().trim()
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.code.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      (a.variants && a.variants.some((v) => v.color.toLowerCase().includes(q)))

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
            Genuine Mahindra accessories, color variants, pricing slabs, fitment labor, and model compatibility.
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
            placeholder="Search by accessory name, part code, color..."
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
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Compatible Models</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">MRP Price (₹)</th>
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
                  <td colSpan={10} className="text-center py-10 text-gray-500">
                    Loading accessory catalog...
                  </td>
                </tr>
              ) : filteredAccessories.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-10 text-gray-500">
                    No matching accessories found.
                  </td>
                </tr>
              ) : (
                filteredAccessories.map((acc) => {
                  const hasColorVariants = Boolean(acc.variants && acc.variants.length > 0)
                  const minPrice = hasColorVariants
                    ? Math.min(...(acc.variants || []).map((v) => v.price))
                    : acc.price
                  const maxPrice = hasColorVariants
                    ? Math.max(...(acc.variants || []).map((v) => v.price))
                    : acc.price

                  return (
                    <tr key={acc.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5 max-w-xs">
                        <div className="font-semibold text-white truncate">{acc.name}</div>
                        {acc.description && (
                          <div className="text-[11px] text-gray-400 truncate">{acc.description}</div>
                        )}
                        {hasColorVariants && (
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <div className="flex -space-x-1">
                              {acc.variants!.slice(0, 5).map((v, idx) => (
                                <span
                                  key={idx}
                                  className="w-3.5 h-3.5 rounded-full border border-gray-900 shadow-sm inline-block shrink-0"
                                  style={{ backgroundColor: v.color_code || '#444' }}
                                  title={`${v.color}: ${formatRupee(v.price)}`}
                                />
                              ))}
                            </div>
                            <span className="text-[10px] text-amber-400 font-medium">
                              {acc.variants!.length} color {acc.variants!.length === 1 ? 'option' : 'options'}
                            </span>
                          </div>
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
                      <td className="px-5 py-3.5 max-w-[170px]">
                        <div className="flex flex-wrap gap-1">
                          {acc.compatible_vehicles && acc.compatible_vehicles.length > 0 ? (
                            acc.compatible_vehicles.length >= vehicles.length && vehicles.length > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px]">
                                All Mahindra Models
                              </span>
                            ) : (
                              acc.compatible_vehicles.slice(0, 2).map((vid) => {
                                const veh = vehicles.find((v) => String(v.id) === String(vid))
                                return (
                                  <span
                                    key={vid}
                                    className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700 text-[10px] truncate max-w-[90px]"
                                    title={veh ? `${veh.model} ${veh.variant}` : vid}
                                  >
                                    {veh ? veh.model : vid}
                                  </span>
                                )
                              })
                            )
                          ) : (
                            <span className="text-gray-500 text-[11px]">—</span>
                          )}
                          {acc.compatible_vehicles &&
                            acc.compatible_vehicles.length > 2 &&
                            acc.compatible_vehicles.length < vehicles.length && (
                              <span className="px-1 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px]">
                                +{acc.compatible_vehicles.length - 2}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-white whitespace-nowrap">
                        {hasColorVariants && minPrice !== maxPrice ? (
                          <span>
                            {formatRupee(minPrice)} <span className="text-gray-500 font-normal">to</span> {formatRupee(maxPrice)}
                          </span>
                        ) : (
                          formatRupee(minPrice)
                        )}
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
                          {acc.in_stock && (stockCounts[String(acc.id)] ?? 0) > 0
                            ? `${stockCounts[String(acc.id)]} in stock`
                            : `${stockCounts[String(acc.id)] ?? 0} • Out`}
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
                            title="Edit Accessory & Color Variants"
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
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Accessory Modal with Variant Builder */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-3xl p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Palette className="w-4 h-4 text-red-500" />
                  {editingAccessory ? 'Edit Accessory & Color Variants' : 'Add New Mahindra Accessory'}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Configure part code, category, color variants with individual pricing, and vehicle compatibility.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Basic Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Accessory Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. 7D Luxury Seat Covers / Front Armor Grille"
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1">
                      Part Code / Base SKU <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      placeholder="AW-SC-01"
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
              </div>

              {/* Pricing & GST */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    {formData.has_variants && formData.variants.length > 0
                      ? 'Base / Default Price (₹)'
                      : 'MRP Price (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required={!formData.has_variants || formData.variants.length === 0}
                    value={formData.price}
                    onChange={(e) =>
                      setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                  {formData.has_variants && formData.variants.length > 0 && (
                    <span className="text-[10px] text-gray-500 mt-1 block">
                      Individual color prices will override below
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Fitment Labor (₹)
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
                    GST Slab (%)
                  </label>
                  <select
                    value={formData.gst_percent}
                    onChange={(e) =>
                      setFormData({ ...formData, gst_percent: parseFloat(e.target.value) || 18 })
                    }
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value={18}>18% GST (Standard)</option>
                    <option value={28}>28% GST (Luxury / High Slab)</option>
                    <option value={12}>12% GST</option>
                    <option value={5}>5% GST</option>
                    <option value={0}>0% (Tax Exempt)</option>
                  </select>
                </div>
              </div>

              {/* Mahindra Vehicle Compatibility Selector */}
              <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-200">
                    <Car className="w-3.5 h-3.5 text-red-500" />
                    <span>Compatible Mahindra Vehicle Models</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllVehicles}
                      className="text-[11px] text-blue-400 hover:text-blue-300 font-medium"
                    >
                      Select All
                    </button>
                    <span className="text-gray-700">|</span>
                    <button
                      type="button"
                      onClick={handleClearAllVehicles}
                      className="text-[11px] text-gray-400 hover:text-gray-300 font-medium"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {vehicles.length === 0 ? (
                  <div className="p-3 bg-gray-900/60 rounded-lg text-center text-xs text-gray-400">
                    No vehicles registered yet in catalog. When you add vehicles in the Vehicles tab, they will appear here for 1-click model compatibility.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-1 max-h-32 overflow-y-auto">
                    {vehicles.map((v) => {
                      const isSelected = formData.compatible_vehicles.includes(v.id)
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleToggleVehicle(v.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                            isSelected
                              ? 'bg-red-600/20 text-red-300 border-red-500/40 shadow-sm'
                              : 'bg-gray-900 text-gray-400 border-gray-800 hover:border-gray-700 hover:text-gray-200'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 text-red-400" />}
                          <span>{v.model}</span>
                          <span className="text-[10px] opacity-70">({v.variant})</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* COLOR & PRICE VARIANT BUILDER */}
              <div className="bg-gray-950/80 border border-gray-800 rounded-xl p-4 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-gray-800">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-amber-400" />
                    <div>
                      <span className="text-xs font-bold text-white">Color Options & Variant Pricing</span>
                      <p className="text-[11px] text-gray-400">
                        Map different accessory colors (e.g. Ebony Black vs. Desert Tan) with distinct prices and SKUs.
                      </p>
                    </div>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.has_variants}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setFormData((prev) => ({
                          ...prev,
                          has_variants: checked,
                          variants:
                            checked && prev.variants.length === 0
                              ? [
                                  {
                                    id: 'var-1',
                                    color: 'Ebony Black',
                                    color_code: '#1a1a1a',
                                    sku: `${prev.code || 'ACC'}-BLK`,
                                    price: prev.price || 2500,
                                    in_stock: true,
                                  },
                                ]
                              : prev.variants,
                        }))
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600"></div>
                  </label>
                </div>

                {formData.has_variants && (
                  <div className="space-y-3 pt-1">
                    {/* Quick Mahindra Color Presets */}
                    <div>
                      <div className="text-[11px] font-medium text-gray-400 mb-1.5 flex items-center gap-1">
                        <Tag className="w-3 h-3 text-amber-400" />
                        <span>Quick Add Popular Mahindra Shades:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {MAHINDRA_COLOR_PRESETS.map((p) => {
                          const alreadyAdded = formData.variants.some(
                            (v) => v.color.toLowerCase() === p.name.toLowerCase()
                          )
                          return (
                            <button
                              key={p.name}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => handleAddPresetColor(p)}
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] border transition-all ${
                                alreadyAdded
                                  ? 'bg-gray-900/40 text-gray-600 border-gray-800 opacity-50 cursor-not-allowed'
                                  : 'bg-gray-900 text-gray-300 border-gray-700 hover:border-gray-500 hover:text-white'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-gray-700 shrink-0"
                                style={{ backgroundColor: p.code }}
                              />
                              <span>{p.name}</span>
                              {!alreadyAdded && <Plus className="w-2.5 h-2.5 opacity-60" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Configured Variants Table */}
                    <div className="space-y-2 pt-1">
                      {formData.variants.map((variant, idx) => (
                        <div
                          key={variant.id || idx}
                          className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2 rounded-lg bg-gray-900 border border-gray-800"
                        >
                          {/* Color preview & picker */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <label className="relative cursor-pointer">
                              <span
                                className="w-6 h-6 rounded-lg border border-gray-700 block shadow-inner"
                                style={{ backgroundColor: variant.color_code || '#333' }}
                              />
                              <input
                                type="color"
                                value={variant.color_code || '#333333'}
                                onChange={(e) =>
                                  handleUpdateVariant(idx, 'color_code', e.target.value)
                                }
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                title="Pick exact color shade"
                              />
                            </label>
                          </div>

                          {/* Color Name */}
                          <div className="flex-1 min-w-[130px]">
                            <input
                              type="text"
                              value={variant.color}
                              onChange={(e) =>
                                handleUpdateVariant(idx, 'color', e.target.value)
                              }
                              placeholder="Color name (e.g. Ebony Black)"
                              className="w-full px-2.5 py-1.5 bg-gray-950 border border-gray-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-600"
                            />
                          </div>

                          {/* Variant SKU */}
                          <div className="w-28 shrink-0">
                            <input
                              type="text"
                              value={variant.sku}
                              onChange={(e) =>
                                handleUpdateVariant(idx, 'sku', e.target.value)
                              }
                              placeholder="SKU"
                              className="w-full px-2 py-1.5 bg-gray-950 border border-gray-800 rounded-lg text-xs font-mono text-gray-300 focus:outline-none focus:ring-1 focus:ring-red-600"
                            />
                          </div>

                          {/* Specific Variant Price */}
                          <div className="w-28 shrink-0">
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-xs">
                                ₹
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={variant.price}
                                onChange={(e) =>
                                  handleUpdateVariant(
                                    idx,
                                    'price',
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                placeholder="Price"
                                className="w-full pl-5 pr-2 py-1.5 bg-gray-950 border border-gray-800 rounded-lg text-xs font-semibold text-white focus:outline-none focus:ring-1 focus:ring-red-600"
                              />
                            </div>
                          </div>

                          {/* In Stock Toggle */}
                          <label className="flex items-center gap-1.5 text-[11px] text-gray-300 cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={variant.in_stock !== false}
                              onChange={(e) =>
                                handleUpdateVariant(idx, 'in_stock', e.target.checked)
                              }
                              className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                            />
                            <span>Stock</span>
                          </label>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveVariant(idx)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                            title="Remove variant"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {/* Add Custom Button & Price Summary */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={handleAddCustomVariant}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-700 text-xs font-medium text-gray-200 hover:text-white transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-red-500" />
                          <span>Add Custom Color Option</span>
                        </button>

                        {formData.variants.length > 0 && (
                          <div className="text-xs text-amber-400 font-medium">
                            {formData.variants.length} colors configured • Price span:{' '}
                            <span className="font-bold text-white">
                              {formatRupee(Math.min(...formData.variants.map((v) => Number(v.price) || 0)))} – {formatRupee(Math.max(...formData.variants.map((v) => Number(v.price) || 0)))}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Product Description / Specifications
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Genuine Mahindra accessories fitment details, warranty, material specs..."
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              {/* Status Toggles */}
              <div className="pt-1 flex items-center gap-6">
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.in_stock}
                    onChange={(e) => setFormData({ ...formData, in_stock: e.target.checked })}
                    className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                  />
                  <span>Mark Master Item In Stock</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    className="rounded bg-gray-950 border-gray-700 text-red-600 focus:ring-red-600"
                  />
                  <span>Active in Quotation Estimator</span>
                </label>
              </div>

              {/* Form Buttons */}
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
