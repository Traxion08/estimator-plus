'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { AppUser, Branch } from '@/lib/types'
import { getRoleBadge, formatDate, exportCSV } from '@/lib/utils'
import {
  Users,
  UserPlus,
  Shield,
  CheckCircle,
  XCircle,
  Edit2,
  Trash2,
  Check,
  X,
  RefreshCw,
  Search,
  Eye,
  FileBarChart,
  UserCheck,
  DollarSign,
  Package,
  Download,
} from 'lucide-react'

export default function UsersPage() {
  const [users, setUsers] = useState<AppUser[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AppUser | null>(null)
  const [extraBranchIds, setExtraBranchIds] = useState<string[]>([])
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'user',
    branch_id: '',
    active: true,
    can_view_enquiries: true,
    can_view_reports: false,
    can_view_users: false,
    can_manage_accessory_prices: false,
    can_manage_stock: false,
  })

  const fetchData = async () => {
    setLoading(true)
    try {
      const [usersRes, branchesRes] = await Promise.all([
        supabase.from('app_users').select('*').order('created_at', { ascending: false }),
        supabase.from('branches').select('*').order('name'),
      ])

      if (usersRes.error) throw usersRes.error
      if (branchesRes.error) throw branchesRes.error

      setUsers(usersRes.data || [])
      setBranches(branchesRes.data || [])
    } catch (err: any) {
      console.error('Error fetching users:', err)
      setFeedback({ text: 'Failed to load users from Supabase.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()

    const channel = supabase
      .channel('admin-users-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_users' }, () => {
        fetchData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleOpenAdd = () => {
    setEditingUser(null)
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'user',
      branch_id: branches[0]?.id || '',
      active: true,
      can_view_enquiries: true,
      can_view_reports: false,
      can_view_users: false,
      can_manage_accessory_prices: false,
      can_manage_stock: false,
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (user: AppUser) => {
    setEditingUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      password: user.password || '',
      role: user.role,
      branch_id: user.branch_id || branches[0]?.id || '',
      active: user.active,
      can_view_enquiries: user.can_view_enquiries,
      can_view_reports: user.can_view_reports,
      can_view_users: user.can_view_users,
      can_manage_accessory_prices: user.can_manage_accessory_prices,
      can_manage_stock: user.can_manage_stock,
    })
    setModalOpen(true)
  }

  const handleToggleActive = async (user: AppUser) => {
    try {
      const newStatus = !user.active
      const { error } = await supabase
        .from('app_users')
        .update({ active: newStatus })
        .eq('id', user.id)

      if (error) throw error

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, active: newStatus } : u))
      )
      setFeedback({
        text: `User ${user.name} is now ${newStatus ? 'Active' : 'Inactive'}.`,
        type: 'success',
      })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to update user status.', type: 'error' })
    }
  }

  const handleDeleteUser = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete staff account: "${name}"?`)) return
    try {
      const { error } = await supabase.from('app_users').delete().eq('id', id)
      if (error) throw error

      setUsers((prev) => prev.filter((u) => u.id !== id))
      setFeedback({ text: `Staff ${name} deleted successfully.`, type: 'success' })
      setTimeout(() => setFeedback(null), 3000)
    } catch (err: any) {
      setFeedback({ text: 'Failed to delete user.', type: 'error' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionLoading(true)
    setFeedback(null)

    try {
      if (editingUser) {
        // Update user
        const updatePayload: any = {
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          role: formData.role,
          branch_id: formData.branch_id || null,
          active: formData.active,
          can_view_enquiries: formData.can_view_enquiries,
          can_view_reports: formData.can_view_reports,
          can_view_users: formData.can_view_users,
          can_manage_accessory_prices: formData.can_manage_accessory_prices,
          can_manage_stock: formData.can_manage_stock,
        }
        if (formData.password.trim()) {
          updatePayload.password = formData.password.trim()
        }

        const { error } = await supabase
          .from('app_users')
          .update(updatePayload)
          .eq('id', editingUser.id)

        if (error) throw error

        setFeedback({ text: 'Staff account updated successfully.', type: 'success' })
      } else {
        // Create new user
        const newId = 'user-' + Date.now().toString(36)
        const insertPayload = {
          id: newId,
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password.trim() || 'autobahn123',
          role: formData.role,
          branch_id: formData.branch_id || null,
          active: formData.active,
          can_view_enquiries: formData.can_view_enquiries,
          can_view_reports: formData.can_view_reports,
          can_view_users: formData.can_view_users,
          can_manage_accessory_prices: formData.can_manage_accessory_prices,
          can_manage_stock: formData.can_manage_stock,
        }

        const { error } = await supabase.from('app_users').insert(insertPayload)
        if (error) throw error

        setFeedback({ text: 'New staff account created successfully.', type: 'success' })
      }

      setModalOpen(false)
      fetchData()
    } catch (err: any) {
      console.error('Error saving user:', err)
      setFeedback({ text: err.message || 'Error saving user record.', type: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  const branchMap = new Map(branches.map((b) => [b.id, b.name]))

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (branchMap.get(u.branch_id || '') || '').toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleExport = () => {
    const rows = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      branch_id: u.branch_id || '',
      branch_name: branchMap.get(u.branch_id || '') || 'Global',
      active: u.active ? 'Yes' : 'No',
      can_view_enquiries: u.can_view_enquiries ? 'Yes' : 'No',
      can_view_reports: u.can_view_reports ? 'Yes' : 'No',
      can_view_users: u.can_view_users ? 'Yes' : 'No',
      can_manage_accessory_prices: u.can_manage_accessory_prices ? 'Yes' : 'No',
      can_manage_stock: u.can_manage_stock ? 'Yes' : 'No',
      created_at: u.created_at || '',
    }))
    exportCSV(`users_${new Date().toISOString().split('T')[0]}`, rows)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Staff Management</h1>
          <p className="text-xs text-gray-400 mt-1">
            Manage sales consultants, store managers, and branch super admins.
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
            disabled={users.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff Member</span>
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

      {/* Search Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search staff by name, email, branch..."
            className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
          />
        </div>
        <div className="text-xs text-gray-400 font-medium hidden sm:block">
          Total: <span className="text-white font-bold">{users.length}</span> staff accounts
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Staff User</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Role</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Branch</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Permissions</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    Loading staff members...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-500">
                    No matching staff members found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const roleBadge = getRoleBadge(user.role)
                  const branchName = branchMap.get(user.branch_id || '') || 'Global / All'

                  return (
                    <tr key={user.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{user.name}</div>
                        <div className="text-[11px] text-gray-400">{user.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${roleBadge.className}`}
                        >
                          {roleBadge.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300 font-medium">
                        {branchName}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleToggleActive(user)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                            user.active
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.active ? 'bg-emerald-400' : 'bg-red-400'
                            }`}
                          />
                          {user.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 text-gray-400">
                          <span
                            title={user.can_view_enquiries ? 'Can view enquiries' : 'No enquiries access'}
                            className={`p-1 rounded ${user.can_view_enquiries ? 'text-blue-400 bg-blue-500/10' : 'text-gray-600'}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </span>
                          <span
                            title={user.can_view_reports ? 'Can view reports' : 'No reports access'}
                            className={`p-1 rounded ${user.can_view_reports ? 'text-amber-400 bg-amber-500/10' : 'text-gray-600'}`}
                          >
                            <FileBarChart className="w-3.5 h-3.5" />
                          </span>
                          <span
                            title={user.can_view_users ? 'Can manage users' : 'No users access'}
                            className={`p-1 rounded ${user.can_view_users ? 'text-purple-400 bg-purple-500/10' : 'text-gray-600'}`}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </span>
                          <span
                            title={user.can_manage_accessory_prices ? 'Can manage pricing' : 'No price edit access'}
                            className={`p-1 rounded ${user.can_manage_accessory_prices ? 'text-emerald-400 bg-emerald-500/10' : 'text-gray-600'}`}
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                          </span>
                          <span
                            title={user.can_manage_stock ? 'Can manage inventory' : 'No stock access'}
                            className={`p-1 rounded ${user.can_manage_stock ? 'text-red-400 bg-red-500/10' : 'text-gray-600'}`}
                          >
                            <Package className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(user)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                            title="Edit User"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user.id, user.name)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            title="Delete User"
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

      {/* Modal Add / Edit User */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-5">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingUser ? 'Edit Staff Member' : 'Add New Staff Member'}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Configure account details, credentials, and access permissions.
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
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Ramesh Patil"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="staff@autobahn.local"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">
                  {editingUser ? 'Change Password (leave blank to keep current)' : 'Password'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    System Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="sales_executive">Sales Executive</option>
                    <option value="qc">QC (Quality Control)</option>
                    <option value="store_incharge">Store In-Charge</option>
                    <option value="user">User / Sales Consultant</option>
                    <option value="manager">Manager</option>
                    <option value="hod">HOD (Head of Department)</option>
                    <option value="admin">Branch Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Assigned Branch
                  </label>
                  <select
                    value={formData.branch_id}
                    onChange={(e) => setFormData({ ...formData, branch_id: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-950 border border-gray-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="">Global (All Branches)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.city})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formData.role === 'manager' && branches.length > 0 && (
                <div className="p-3 bg-gray-950 border border-gray-800 rounded-xl space-y-2">
                  <span className="block text-[11px] font-semibold text-gray-300">
                    Additional Assigned Branches (Multi-Branch Manager):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {branches.map((b) => {
                      const isPrimary = formData.branch_id === b.id
                      const checked = isPrimary || extraBranchIds.includes(b.id)
                      return (
                        <label
                          key={b.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                            checked
                              ? 'bg-red-600/20 border-red-500/40 text-red-200'
                              : 'bg-gray-900 border-gray-800 text-gray-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={isPrimary}
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? Array.from(new Set([...extraBranchIds, b.id]))
                                : extraBranchIds.filter((id) => id !== b.id)
                              setExtraBranchIds(next)
                              try {
                                const key = 'autobahn_manager_branches_v1'
                                const map = JSON.parse(localStorage.getItem(key) || '{}')
                                const emailKey = formData.email.trim().toLowerCase()
                                if (emailKey) {
                                  map[emailKey] = Array.from(new Set([formData.branch_id, ...next].filter(Boolean)))
                                  localStorage.setItem(key, JSON.stringify(map))
                                }
                              } catch {}
                            }}
                            className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                          />
                          <span>{b.name}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Permissions Checkboxes */}
              <div className="pt-2 border-t border-gray-800 space-y-2">
                <span className="block text-xs font-semibold text-gray-300 mb-2">
                  Role Permissions:
                </span>

                <div className="space-y-2 bg-gray-950 p-3 rounded-xl border border-gray-800 text-xs">
                  <label className="flex items-center gap-2.5 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_view_enquiries}
                      onChange={(e) =>
                        setFormData({ ...formData, can_view_enquiries: e.target.checked })
                      }
                      className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                    />
                    <span>Can view & manage customer enquiries</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_view_reports}
                      onChange={(e) =>
                        setFormData({ ...formData, can_view_reports: e.target.checked })
                      }
                      className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                    />
                    <span>Can view executive analytics & reports</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_view_users}
                      onChange={(e) =>
                        setFormData({ ...formData, can_view_users: e.target.checked })
                      }
                      className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                    />
                    <span>Can manage staff accounts</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_manage_accessory_prices}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          can_manage_accessory_prices: e.target.checked,
                        })
                      }
                      className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                    />
                    <span>Can modify accessory catalog pricing</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.can_manage_stock}
                      onChange={(e) =>
                        setFormData({ ...formData, can_manage_stock: e.target.checked })
                      }
                      className="rounded bg-gray-900 border-gray-700 text-red-600 focus:ring-red-600"
                    />
                    <span>Can inward & adjust warehouse inventory stock</span>
                  </label>
                </div>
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
                  {actionLoading ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Staff User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
