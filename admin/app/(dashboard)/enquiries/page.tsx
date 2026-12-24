'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Enquiry } from '@/lib/types'
import { formatRupee, formatDate, formatDateTime, getStatusBadge, exportCSV } from '@/lib/utils'
import { getSession } from '@/lib/auth'
import {
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  Clock,
  Phone,
  Mail,
  Car,
  MapPin,
  RefreshCw,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
  DollarSign,
  Download,
  Trash2,
} from 'lucide-react'

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'follow_up', label: 'Follow Up' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'billed', label: 'Billed' },
  { id: 'reverted', label: 'Reverted' },
  { id: 'closed', label: 'Closed' },
]

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [canDelete, setCanDelete] = useState(false)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const fetchEnquiries = async () => {
    setLoading(true)
    try {
      const session = getSession()
      const isBranchScoped =
        Boolean(session?.branch_id) &&
        (session?.role === 'manager' || session?.role === 'admin')
      setCanDelete(
        session?.role === 'super_admin' ||
          Boolean((session as any)?.can_delete_enquiries || (session as any)?.canDeleteEnquiries)
      )

      const { data, error } = await supabase
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      const raw: Enquiry[] = data || []
      setEnquiries(
        isBranchScoped
          ? raw.filter(
              (e) =>
                (session?.branch_id && String(e.branch_id) === String(session.branch_id)) ||
                (session?.branch_name &&
                  String(e.branch_name || '').toLowerCase() === session.branch_name.toLowerCase())
            )
          : raw
      )
    } catch (err: any) {
      console.error('Failed to load enquiries:', err)
      setMessage({ text: 'Error loading enquiries from Supabase.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEnquiries()

    const channel = supabase
      .channel('admin-enquiries-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, () => {
        fetchEnquiries()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleStatusChange = async (enquiryId: string, newStatus: string) => {
    setUpdatingId(enquiryId)
    setMessage(null)
    try {
      const { error } = await supabase
        .from('enquiries')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', enquiryId)

      if (error) throw error

      setEnquiries((prev) =>
        prev.map((item) => (item.id === enquiryId ? { ...item, status: newStatus } : item))
      )
      setMessage({ text: `Status updated to ${newStatus}.`, type: 'success' })
      setTimeout(() => setMessage(null), 3000)
    } catch (err: any) {
      console.error('Failed to update enquiry status:', err)
      setMessage({ text: 'Failed to update status in Supabase.', type: 'error' })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDeleteEnquiry = async (enquiryId: string, customerName: string) => {
    const confirmed = window.confirm(
      `Permanently delete enquiry for "${customerName}"? This cannot be undone.`
    )
    if (!confirmed) return

    setDeletingId(enquiryId)
    setMessage(null)
    try {
      const { error } = await supabase.from('enquiries').delete().eq('id', enquiryId)
      if (error) throw error
      setEnquiries((prev) => prev.filter((item) => item.id !== enquiryId))
      if (expandedRowId === enquiryId) setExpandedRowId(null)
      setMessage({ text: `Deleted enquiry for ${customerName}.`, type: 'success' })
      setTimeout(() => setMessage(null), 3000)
    } catch (err: any) {
      console.error('Failed to delete enquiry:', err)
      setMessage({ text: 'Failed to delete enquiry from Supabase.', type: 'error' })
    } finally {
      setDeletingId(null)
    }
  }

  const toggleRow = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id))
  }

  const handleExport = () => {
    const rows = enquiries.map((e) => ({
      id: e.id,
      customer_name: e.customer_name,
      phone: e.phone,
      email: e.email || '',
      vehicle_name: e.vehicle_name,
      branch_name: e.branch_name,
      subtotal: e.subtotal,
      discount: e.discount,
      gst: e.gst,
      total: e.total,
      status: e.status,
      notes: e.notes || '',
      follow_up_at: e.follow_up_at || '',
      created_at: e.created_at,
    }))
    exportCSV(`enquiries_${new Date().toISOString().split('T')[0]}`, rows)
  }

  // Filtered list
  const filteredEnquiries = enquiries.filter((enq) => {
    const matchesSearch =
      enq.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enq.phone.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (enq.vehicle_name && enq.vehicle_name.toLowerCase().includes(searchTerm.toLowerCase()))

    if (!matchesSearch) return false

    if (selectedStatus === 'all') return true
    if (selectedStatus === 'follow_up') {
      return ['follow_up', 'followup'].includes((enq.status || '').toLowerCase())
    }
    return (enq.status || 'new').toLowerCase() === selectedStatus.toLowerCase()
  })

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Customer Enquiries (CRM)
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Track, contact, and close vehicle accessory quotation requests across all branches.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchEnquiries}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-red-500' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExport}
            disabled={enquiries.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 transition-all ${
            message.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Filters and Search Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Status filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {STATUS_TABS.map((tab) => {
            const active = selectedStatus === tab.id
            const count =
              tab.id === 'all'
                ? enquiries.length
                : tab.id === 'follow_up'
                ? enquiries.filter((e) => ['follow_up', 'followup'].includes((e.status || '').toLowerCase())).length
                : enquiries.filter((e) => (e.status || 'new').toLowerCase() === tab.id).length

            return (
              <button
                key={tab.id}
                onClick={() => setSelectedStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-red-600 text-white shadow-md shadow-red-700/20'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? 'bg-red-800 text-white' : 'bg-gray-800 text-gray-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search input */}
        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by customer name, phone, car..."
            className="w-full pl-9 pr-4 py-2 bg-gray-950/80 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
          />
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/60 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Customer</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Vehicle</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Branch</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Total (₹)</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Created</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Follow Up</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-gray-500">
                    Loading customer enquiries...
                  </td>
                </tr>
              ) : filteredEnquiries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-gray-500">
                    No matching enquiries found.
                  </td>
                </tr>
              ) : (
                filteredEnquiries.map((enq) => {
                  const badge = getStatusBadge(enq.status)
                  const isExpanded = expandedRowId === enq.id
                  const rawItems = Array.isArray(enq.items) ? enq.items : []

                  return (
                    <React.Fragment key={enq.id}>
                      <tr
                        onClick={() => toggleRow(enq.id)}
                        className={`hover:bg-gray-800/40 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-gray-800/30' : ''
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold text-white">{enq.customer_name}</div>
                              <div className="text-[11px] text-gray-400">{enq.phone}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-gray-200 font-medium">
                          {enq.vehicle_name || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-gray-400">
                          {enq.branch_name || '—'}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-white">
                          {formatRupee(enq.total)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${badge.className}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                          {formatDate(enq.created_at)}
                        </td>
                        <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                          {enq.follow_up_at ? formatDate(enq.follow_up_at) : '—'}
                        </td>
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-2">
                            <select
                              value={(enq.status || 'new').toLowerCase()}
                              disabled={updatingId === enq.id}
                              onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                              className="bg-gray-950 border border-gray-700 hover:border-gray-600 text-gray-200 rounded-lg px-2.5 py-1 text-xs focus:ring-1 focus:ring-red-500 focus:outline-none transition-all cursor-pointer"
                            >
                              <option value="new">New</option>
                              <option value="follow_up">Follow Up</option>
                              <option value="contacted">Contacted</option>
                              <option value="billed">Billed</option>
                              <option value="reverted">Reverted</option>
                              <option value="closed">Closed</option>
                            </select>
                            {canDelete && (
                              <button
                                type="button"
                                title="Delete enquiry"
                                disabled={deletingId === enq.id}
                                onClick={() => handleDeleteEnquiry(enq.id, enq.customer_name)}
                                className="p-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Details Row */}
                      {isExpanded && (
                        <tr className="bg-gray-950/70 border-b border-gray-800">
                          <td colSpan={8} className="p-5">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
                              {/* Left: Customer & Meta Info */}
                              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5">
                                <h3 className="font-semibold text-white flex items-center gap-2 text-xs border-b border-gray-800 pb-2">
                                  <Phone className="w-3.5 h-3.5 text-red-500" />
                                  Customer & Lead Info
                                </h3>
                                <div className="space-y-1.5 text-gray-300">
                                  <div>
                                    <span className="text-gray-400">Name:</span>{' '}
                                    <span className="font-semibold text-white">{enq.customer_name}</span>
                                  </div>
                                  <div>
                                    <span className="text-gray-400">Phone:</span>{' '}
                                    <a href={`tel:${enq.phone}`} className="text-red-400 hover:underline">
                                      {enq.phone}
                                    </a>
                                  </div>
                                  <div>
                                    <span className="text-gray-400">Email:</span>{' '}
                                    {enq.email || 'Not provided'}
                                  </div>
                                  <div>
                                    <span className="text-gray-400">Branch:</span>{' '}
                                    {enq.branch_name}
                                  </div>
                                  <div>
                                    <span className="text-gray-400">Created:</span>{' '}
                                    {formatDateTime(enq.created_at)}
                                  </div>
                                </div>
                              </div>

                              {/* Middle: Notes & Follow up */}
                              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5">
                                <h3 className="font-semibold text-white flex items-center gap-2 text-xs border-b border-gray-800 pb-2">
                                  <Calendar className="w-3.5 h-3.5 text-amber-500" />
                                  Follow Up & Notes
                                </h3>
                                <div className="space-y-2 text-gray-300">
                                  <div>
                                    <span className="text-gray-400">Scheduled Date:</span>{' '}
                                    <span className="font-medium text-amber-400">
                                      {enq.follow_up_at ? formatDateTime(enq.follow_up_at) : 'None scheduled'}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-gray-400 block mb-0.5">Customer / Estimate Notes:</span>
                                    <p className="bg-gray-950 p-2.5 rounded-lg border border-gray-800 text-gray-300 italic">
                                      {enq.notes || 'No customer notes recorded.'}
                                    </p>
                                  </div>
                                  <div>
                                    <span className="text-gray-400 block mb-0.5">Staff Follow-Up Notes:</span>
                                    <p className="bg-gray-950 p-2.5 rounded-lg border border-gray-800 text-gray-300 italic">
                                      {enq.follow_up_notes || 'No follow-up notes yet.'}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Right: Selected Accessories breakdown */}
                              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5">
                                <h3 className="font-semibold text-white flex items-center gap-2 text-xs border-b border-gray-800 pb-2">
                                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                                  Accessories Selected ({rawItems.length})
                                </h3>

                                <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                                  {rawItems.length === 0 ? (
                                    <p className="text-gray-500 text-xs py-2">No accessory items in this estimate.</p>
                                  ) : (
                                    rawItems.map((item: any, idx: number) => (
                                      <div
                                        key={idx}
                                        className="flex items-center justify-between p-2 rounded-lg bg-gray-950 border border-gray-800 text-[11px]"
                                      >
                                        <div className="truncate mr-2">
                                          <div className="font-medium text-gray-200 truncate">
                                            {item.name || item.accessory_name || 'Accessory Item'}
                                          </div>
                                          <div className="text-[10px] text-gray-500">
                                            Qty: {item.quantity || 1} &times; {formatRupee(item.price)}
                                          </div>
                                        </div>
                                        <div className="font-semibold text-white">
                                          {formatRupee((item.price || 0) * (item.quantity || 1))}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>

                                {/* Financial Summary */}
                                <div className="border-t border-gray-800 pt-2 space-y-1 text-xs">
                                  <div className="flex justify-between text-gray-400">
                                    <span>Subtotal:</span>
                                    <span>{formatRupee(enq.subtotal)}</span>
                                  </div>
                                  {Number(enq.discount) > 0 && (
                                    <div className="flex justify-between text-emerald-400">
                                      <span>Discount:</span>
                                      <span>- {formatRupee(enq.discount)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between text-gray-400">
                                    <span>GST (18%):</span>
                                    <span>{formatRupee(enq.gst)}</span>
                                  </div>
                                  <div className="flex justify-between text-white font-bold text-sm pt-1 border-t border-gray-800">
                                    <span>Grand Total:</span>
                                    <span className="text-red-400">{formatRupee(enq.total)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
