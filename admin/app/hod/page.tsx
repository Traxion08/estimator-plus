'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { clearSession, getSession } from '@/lib/auth'
import { formatDate, formatRupee, getStatusBadge } from '@/lib/utils'
import {
  BarChart3,
  Building2,
  CheckCircle2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  ArrowLeft,
} from 'lucide-react'

interface HoDEnquiry {
  id: string
  customer_name?: string
  phone?: string
  vehicle_name?: string
  branch_name?: string
  status?: string
  total?: number
  notes?: string
  created_by?: string
  created_by_user_id?: string
  created_by_name?: string
  created_at?: string
}

interface BranchStatRow {
  branchName: string
  enquiries: number
  billedCount: number
  totalValue: number
  conversionRate: number
}

interface ExecutiveStatRow {
  executiveName: string
  enquiries: number
  billedCount: number
  totalValue: number
}

function parseAssignedExecutive(notes?: string | null): { id?: string; name?: string } {
  if (!notes) return {}
  const match = notes.match(/\[ASSIGNED:([^|\]]+)\|([^\]]+)\]/)
  if (!match) return {}
  return { id: match[1].trim(), name: match[2].trim() }
}

function parseVin(notes?: string | null): string | null {
  if (!notes) return null
  const match = notes.match(/VIN:\s*([A-Z0-9]{8,20})/i)
  return match ? match[1].toUpperCase() : null
}

export default function HoDPortalPage() {
  const router = useRouter()
  const [authorized, setAuthorized] = useState(false)
  const [userName, setUserName] = useState('HoD')
  const [userEmail, setUserEmail] = useState('')
  const [userRole, setUserRole] = useState<string>('hod')

  const [enquiries, setEnquiries] = useState<HoDEnquiry[]>([])
  const [userNameMap, setUserNameMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const fetchData = async () => {
    try {
      const [enqRes, usersRes] = await Promise.all([
        supabase.from('enquiries').select('*').order('created_at', { ascending: false }),
        supabase.from('app_users').select('id, name'),
      ])

      const map: Record<string, string> = {}
      if (!usersRes.error && usersRes.data) {
        usersRes.data.forEach((u: any) => {
          if (u.id && u.name) map[String(u.id)] = u.name
        })
      }
      setUserNameMap(map)

      if (!enqRes.error && enqRes.data) {
        setEnquiries(enqRes.data as HoDEnquiry[])
      }
    } catch (err) {
      console.error('HoD portal fetch error:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    const session = getSession()
    if (!session) {
      router.replace('/login')
      return
    }
    if (session.role !== 'hod' && session.role !== 'super_admin') {
      router.replace('/')
      return
    }
    setUserName(session.name || 'HoD')
    setUserEmail(session.email || '')
    setUserRole(session.role)
    setAuthorized(true)
    fetchData()
  }, [router])

  const getExecutiveLabel = (enq: HoDEnquiry) => {
    const assigned = parseAssignedExecutive(enq.notes)
    if (assigned.name) return assigned.name
    const creatorId = enq.created_by || enq.created_by_user_id
    if (creatorId && userNameMap[String(creatorId)]) {
      return userNameMap[String(creatorId)]
    }
    return enq.created_by_name || 'Unassigned'
  }

  const { totalSalesValue, billedCount, conversionRate, branchStats, executiveStats } = useMemo(() => {
    const branchMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>()
    const execMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>()

    let salesTotal = 0
    let closedCount = 0

    enquiries.forEach((e) => {
      const value = Number(e.total || 0)
      const isClosed = e.status === 'closed' || e.status === 'billed'
      if (isClosed) {
        closedCount += 1
        salesTotal += value
      }

      const branchKey = e.branch_name || 'Autobahn Q1'
      const b = branchMap.get(branchKey) || { enquiries: 0, billedCount: 0, totalValue: 0 }
      b.enquiries += 1
      if (isClosed) b.billedCount += 1
      b.totalValue += value
      branchMap.set(branchKey, b)

      const execKey = getExecutiveLabel(e)
      const ex = execMap.get(execKey) || { enquiries: 0, billedCount: 0, totalValue: 0 }
      ex.enquiries += 1
      if (isClosed) ex.billedCount += 1
      ex.totalValue += value
      execMap.set(execKey, ex)
    })

    const branches: BranchStatRow[] = Array.from(branchMap.entries())
      .map(([branchName, row]) => ({
        branchName,
        enquiries: row.enquiries,
        billedCount: row.billedCount,
        totalValue: row.totalValue,
        conversionRate: row.enquiries > 0 ? Math.round((row.billedCount / row.enquiries) * 100) : 0,
      }))
      .sort((a, b) => b.totalValue - a.totalValue || b.enquiries - a.enquiries)

    const execs: ExecutiveStatRow[] = Array.from(execMap.entries())
      .map(([executiveName, row]) => ({
        executiveName,
        enquiries: row.enquiries,
        billedCount: row.billedCount,
        totalValue: row.totalValue,
      }))
      .sort((a, b) => b.totalValue - a.totalValue || b.enquiries - a.enquiries)

    const conv = enquiries.length > 0 ? Math.round((closedCount / enquiries.length) * 100) : 0

    return {
      totalSalesValue: salesTotal,
      billedCount: closedCount,
      conversionRate: conv,
      branchStats: branches,
      executiveStats: execs,
    }
  }, [enquiries, userNameMap])

  const filteredEnquiries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false
      if (!q) return true
      const execName = getExecutiveLabel(e)
      const vin = parseVin(e.notes) || ''
      const haystack = `${e.customer_name || ''} ${e.phone || ''} ${e.vehicle_name || ''} ${e.branch_name || ''} ${execName} ${vin}`.toLowerCase()
      return haystack.includes(q)
    })
  }, [enquiries, search, statusFilter, userNameMap])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchData()
  }

  const handleLogout = () => {
    clearSession()
    router.push('/login')
    router.refresh()
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Verifying HoD session...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Dedicated HoD Top Header — no Super Admin sidebar or controls */}
      <header className="sticky top-0 z-30 h-16 bg-gray-900/95 backdrop-blur border-b border-gray-800 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md shadow-red-700/30">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black tracking-wider text-white leading-tight">
              AUTOBAHN
            </div>
            <div className="text-[10px] font-bold text-red-400 tracking-widest uppercase">
              HoD Sales Portal
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {userRole === 'super_admin' && (
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 border border-gray-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Super Admin
            </Link>
          )}
          <div className="hidden sm:flex flex-col text-right pr-3 border-r border-gray-800">
            <span className="text-xs font-semibold text-white">{userName}</span>
            <span className="text-[11px] text-gray-400">{userEmail}</span>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 border border-gray-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/15 hover:bg-red-600/25 text-xs font-semibold text-red-400 border border-red-500/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Title */}
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            HoD Sales &amp; Performance Dashboard
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Branch performance, executive sales conversion, and dealership enquiry overview
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase tracking-wider">
              <span>Total Enquiries</span>
              <MessageSquare className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-3xl font-black text-white mt-2">{enquiries.length}</div>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase tracking-wider">
              <span>Closed / Billed</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-black text-white mt-2">{billedCount}</div>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase tracking-wider">
              <span>Conversion Rate</span>
              <TrendingUp className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-3xl font-black text-white mt-2">{conversionRate}%</div>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-gray-400 text-xs font-semibold uppercase tracking-wider">
              <span>Closed Sales Value</span>
              <BarChart3 className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-3xl font-black text-white mt-2">{formatRupee(totalSalesValue)}</div>
          </div>
        </div>

        {/* Branch & Executive Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sales by Branch */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-red-400" />
              <h2 className="text-sm font-bold text-white">Sales by Branch</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-950/70 text-gray-400 uppercase text-[10px] tracking-wider border-b border-gray-800">
                  <tr>
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-3 text-right">Enquiries</th>
                    <th className="py-3 px-3 text-right">Sales</th>
                    <th className="py-3 px-3 text-right">Conv.</th>
                    <th className="py-3 px-4 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {branchStats.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-500">
                        {loading ? 'Loading branch data...' : 'No branch sales data yet.'}
                      </td>
                    </tr>
                  ) : (
                    branchStats.map((row) => (
                      <tr key={row.branchName} className="hover:bg-gray-800/30">
                        <td className="py-3 px-4 font-semibold text-white">{row.branchName}</td>
                        <td className="py-3 px-3 text-right text-gray-300">{row.enquiries}</td>
                        <td className="py-3 px-3 text-right text-emerald-400 font-semibold">{row.billedCount}</td>
                        <td className="py-3 px-3 text-right text-gray-300">{row.conversionRate}%</td>
                        <td className="py-3 px-4 text-right font-bold text-white">{formatRupee(row.totalValue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sales by Executive */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-red-400" />
              <h2 className="text-sm font-bold text-white">Sales by Executive</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-950/70 text-gray-400 uppercase text-[10px] tracking-wider border-b border-gray-800">
                  <tr>
                    <th className="py-3 px-4">Executive</th>
                    <th className="py-3 px-3 text-right">Enquiries</th>
                    <th className="py-3 px-3 text-right">Closed/Billed</th>
                    <th className="py-3 px-4 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {executiveStats.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-500">
                        {loading ? 'Loading executive data...' : 'No executive sales data yet.'}
                      </td>
                    </tr>
                  ) : (
                    executiveStats.map((row) => (
                      <tr key={row.executiveName} className="hover:bg-gray-800/30">
                        <td className="py-3 px-4 font-semibold text-white">{row.executiveName}</td>
                        <td className="py-3 px-3 text-right text-gray-300">{row.enquiries}</td>
                        <td className="py-3 px-3 text-right text-emerald-400 font-semibold">{row.billedCount}</td>
                        <td className="py-3 px-4 text-right font-bold text-white">{formatRupee(row.totalValue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Read-only Enquiries & Sales Table */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-white">Enquiries &amp; Sales Breakdown</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search customer, VIN, branch..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full sm:w-60 pl-8 pr-3 py-1.5 bg-gray-950 border border-gray-800 rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-red-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 bg-gray-950 border border-gray-800 rounded-lg text-xs text-white focus:outline-none focus:border-red-500"
              >
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="follow_up">Follow Up</option>
                <option value="contacted">Contacted</option>
                <option value="billed">Billed</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-950/70 text-gray-400 uppercase text-[10px] tracking-wider border-b border-gray-800">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-3">Vehicle / VIN</th>
                  <th className="py-3 px-3">Branch</th>
                  <th className="py-3 px-3">Executive</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Value</th>
                  <th className="py-3 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {filteredEnquiries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-500">
                      {loading ? 'Loading enquiries...' : 'No enquiries match your filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredEnquiries.map((e) => {
                    const badge = getStatusBadge(e.status || 'new')
                    const vin = parseVin(e.notes)
                    return (
                      <tr key={e.id} className="hover:bg-gray-800/30">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{e.customer_name || 'Customer'}</div>
                          <div className="text-[11px] text-gray-400">{e.phone || ''}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-gray-200 font-medium">{e.vehicle_name || 'Mahindra'}</div>
                          {vin && <div className="text-[10px] font-mono text-gray-400">{vin}</div>}
                        </td>
                        <td className="py-3 px-3 text-gray-300">{e.branch_name || 'Autobahn Q1'}</td>
                        <td className="py-3 px-3 text-gray-200 font-medium">{getExecutiveLabel(e)}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-white">{formatRupee(Number(e.total || 0))}</td>
                        <td className="py-3 px-4 text-right text-gray-400">{e.created_at ? formatDate(e.created_at) : '-'}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  )
}
