'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Branch } from '@/lib/types'
import {
  MapPin,
  Plus,
  Phone,
  Building2,
  Users,
  Edit2,
  Trash2,
  X,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Navigation,
} from 'lucide-react'

export default function BranchesPage() {
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    city: '',
    phone: '',
    address: '',
  })

  const fetchBranches = async () => {
    setLoading(true)
    try {
      const [branchesRes, usersRes] = await Promise.all([
        supabase.from('branches').select('*').order('name'),
        supabase.from('app_users').select('id, branch_id'),
      ])

      if (branchesRes.error) throw branchesRes.error

      const users = usersRes.data || []
      const branchList: Branch[] = (branchesRes.data || []).map((b) => {
        const staffCount = users.filter((u) => u.branch_id === b.id).length
        return {
          ...b,
          staff_count: staffCount,
        }
      })

      setBranches(branchList)
    } catch (err: any) {
      console.error('Error fetching branches:', err)
      setFeedback({ text: 'Failed to load branch records.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBranches()
  }, [])

  const handleOpenAdd = () => {
    setEditingBranch(null)
    setFormData({
      name: '',
      city: '',
      phone: '',
      address: '',
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (branch: Branch) => {
    setEditingBranch(branch)
    setFormData({
      name: branch.name,
      city: branch.city,
      phone: branch.phone || '',
      address: branch.address || '',
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete branch "${name}"?`)) return
    try {
      const { error } = await supabase.from('branches').delete().eq('id', id)
      if (error) throw error

      setBranches((prev) => prev.filter((b) => b.id !== id))
      setFeedback({ text: `Branch "${name}" deleted successfully.`, type: 'success' })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to delete branch.', type: 'error' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      if (editingBranch) {
        const { error } = await supabase
          .from('branches')
          .update({
            name: formData.name.trim(),
            city: formData.city.trim(),
            phone: formData.phone.trim() || null,
            address: formData.address.trim() || null,
          })
          .eq('id', editingBranch.id)

        if (error) throw error
        setFeedback({ text: 'Branch updated successfully.', type: 'success' })
      } else {
        const newId = 'b-' + Date.now().toString(36)
        const { error } = await supabase.from('branches').insert({
          id: newId,
          name: formData.name.trim(),
          city: formData.city.trim(),
          phone: formData.phone.trim() || null,
          address: formData.address.trim() || null,
        })

        if (error) throw error
        setFeedback({ text: 'New branch created successfully.', type: 'success' })
      }

      setModalOpen(false)
      fetchBranches()
    } catch (err: any) {
      console.error('Error saving branch:', err)
      setFeedback({ text: err.message || 'Failed to save branch.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Branch Management</h1>
          <p className="text-xs text-gray-400 mt-1">
            Official Autobahn Mahindra dealership showrooms, regional inventory depots, and service hubs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchBranches}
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
            <span>Add Branch</span>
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
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Branch Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">
          Loading dealership branches...
        </div>
      ) : branches.length === 0 ? (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-12 text-center text-xs text-gray-400">
          No branches configured yet. Click &quot;Add Branch&quot; to create your first dealership hub.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {branches.map((branch) => (
            <div
              key={branch.id}
              className="bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between group"
            >
              <div>
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 group-hover:bg-red-600 group-hover:text-white transition-all">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm group-hover:text-red-400 transition-colors">
                        {branch.name}
                      </h3>
                      <div className="flex items-center gap-1 text-[11px] text-gray-400 font-medium">
                        <MapPin className="w-3 h-3 text-red-500" />
                        <span>{branch.city}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleOpenEdit(branch)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                      title="Edit Branch"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(branch.id, branch.name)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Delete Branch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Details */}
                <div className="space-y-2 mt-4 text-xs text-gray-300 bg-gray-950/60 p-3 rounded-xl border border-gray-800/80">
                  <div className="flex items-start gap-2">
                    <Navigation className="w-3.5 h-3.5 text-gray-500 mt-0.5 shrink-0" />
                    <span className="text-gray-400 leading-snug">
                      {branch.address || 'Address details pending update'}
                    </span>
                  </div>
                  {branch.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      <a href={`tel:${branch.phone}`} className="text-gray-300 hover:text-white">
                        {branch.phone}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom stats / staff count */}
              <div className="mt-5 pt-3 border-t border-gray-800/80 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-gray-400">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>
                    <strong className="text-white font-semibold">{branch.staff_count || 0}</strong> assigned staff
                  </span>
                </div>
                <span className="text-[10px] font-semibold tracking-wider text-red-500 uppercase">
                  Active Hub
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Branch Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingBranch ? 'Edit Branch' : 'Add Dealership Branch'}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Set location details and contact numbers.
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
                  Branch Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Autobahn Central Flagship"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Mumbai, Pune, Thane"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98200 11223"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Physical Address
                </label>
                <textarea
                  rows={3}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Plot No, Landmark, Highway / Link Road..."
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
                  {actionLoading ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
