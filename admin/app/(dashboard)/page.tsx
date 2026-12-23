'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Enquiry } from '@/lib/types'
import { formatRupee, formatDate, getStatusBadge, exportCSV } from '@/lib/utils'
import { getSession } from '@/lib/auth'
import OnlineUsersMonitor from '@/components/OnlineUsersMonitor'
import {
  MessageSquare,
  Users,
  MapPin,
  Package,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  Clock,
  Sparkles,
  Download,
} from 'lucide-react'
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'

interface DashboardStats {
  totalEnquiries: number
  newEnquiries: number
  activeStaff: number
  totalBranches: number
  totalStockItems: number
}

interface StatusChartData {
  name: string
  value: number
  color: string
}

interface DayTrendData {
  date: string
  displayDate: string
  count: number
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

const STATUS_COLORS: Record<string, string> = {
  new: '#3b82f6', // blue
  follow_up: '#f59e0b', // amber
  contacted: '#10b981', // emerald
  closed: '#6b7280', // gray
}

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stats, setStats] = useState<DashboardStats>({
    totalEnquiries: 0,
    newEnquiries: 0,
    activeStaff: 0,
    totalBranches: 0,
    totalStockItems: 0,
  })
  const [statusChart, setStatusChart] = useState<StatusChartData[]>([])
  const [trendChart, setTrendChart] = useState<DayTrendData[]>([])
  const [recentEnquiries, setRecentEnquiries] = useState<Enquiry[]>([])
  const [branchStats, setBranchStats] = useState<BranchStatRow[]>([])
  const [executiveStats, setExecutiveStats] = useState<ExecutiveStatRow[]>([])
  const [allEnquiries, setAllEnquiries] = useState<Enquiry[]>([])
  const [userRole, setUserRole] = useState<string>('super_admin')
  const [scopedBranchName, setScopedBranchName] = useState<string | null>(null)

  const fetchDashboardData = async () => {
    try {
      const session = getSession()
      const isBranchScoped =
        Boolean(session?.branch_id) &&
        (session?.role === 'manager' || session?.role === 'admin')
      const myBranchId = isBranchScoped ? session?.branch_id || null : null
      const myBranchName = isBranchScoped ? session?.branch_name || null : null
      setScopedBranchName(myBranchName)

      // 1. Fetch Enquiries count & status breakdown
      const { data: enquiriesData, error: enqError } = await supabase
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false })

      const rawEnquiries: Enquiry[] = enquiriesData || []
      const enquiries: Enquiry[] = isBranchScoped
        ? rawEnquiries.filter(
            (e) =>
              (myBranchId && String(e.branch_id) === String(myBranchId)) ||
              (myBranchName && String(e.branch_name || '').toLowerCase() === myBranchName.toLowerCase())
          )
        : rawEnquiries
      setAllEnquiries(enquiries)
      const totalEnquiries = enquiries.length
      const newCount = enquiries.filter((e) => (e.status || 'new').toLowerCase() === 'new').length
      const followUpCount = enquiries.filter((e) => ['follow_up', 'followup'].includes((e.status || '').toLowerCase())).length
      const contactedCount = enquiries.filter((e) => (e.status || '').toLowerCase() === 'contacted').length
      const closedCount = enquiries.filter((e) => (e.status || '').toLowerCase() === 'closed').length

      const pieData: StatusChartData[] = [
        { name: 'New', value: newCount, color: STATUS_COLORS.new },
        { name: 'Follow Up', value: followUpCount, color: STATUS_COLORS.follow_up },
        { name: 'Contacted', value: contactedCount, color: STATUS_COLORS.contacted },
        { name: 'Closed', value: closedCount, color: STATUS_COLORS.closed },
      ].filter((item) => item.value > 0)

      // Fallback empty data if 0
      if (pieData.length === 0) {
        pieData.push({ name: 'No Enquiries', value: 1, color: '#374151' })
      }

      // Trend over last 7 days
      const daysMap: Record<string, { display: string; count: number }> = {}
      for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const key = d.toISOString().split('T')[0]
        const display = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
        daysMap[key] = { display, count: 0 }
      }

      enquiries.forEach((item) => {
        if (item.created_at) {
          const dayKey = item.created_at.split('T')[0]
          if (daysMap[dayKey]) {
            daysMap[dayKey].count += 1
          }
        }
      })

      const trendData: DayTrendData[] = Object.keys(daysMap).map((key) => ({
        date: key,
        displayDate: daysMap[key].display,
        count: daysMap[key].count,
      }))

      // 2. Fetch Active Staff
      const { data: rawStaffData } = await supabase
        .from('app_users')
        .select('id, name, email, role, active, branch_id')
        .eq('active', true)

      const staffData = isBranchScoped && myBranchId
        ? (rawStaffData || []).filter((u: any) => String(u.branch_id) === String(myBranchId))
        : rawStaffData || []

      const userNameById = new Map<string, string>()
      ;(staffData || []).forEach((u: any) => {
        if (u.id) userNameById.set(String(u.id), u.name || u.email || 'Sales Executive')
      })

      // Branch-wise sales & enquiry statistics
      const branchMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>()
      // Executive-wise sales & enquiry statistics
      const execMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>()

      enquiries.forEach((enq: any) => {
        const bName = enq.branch_name || 'Autobahn Q1'
        const bPrev = branchMap.get(bName) || { enquiries: 0, billedCount: 0, totalValue: 0 }
        const st = String(enq.status || '').toLowerCase()
        const isClosedSale = st === 'billed' || st === 'closed'
        const val = Number(enq.total) || 0
        branchMap.set(bName, {
          enquiries: bPrev.enquiries + 1,
          billedCount: bPrev.billedCount + (isClosedSale ? 1 : 0),
          totalValue: bPrev.totalValue + val,
        })

        const rawNotes = String(enq.notes || '')
        const assignMatch = rawNotes.match(/\[ASSIGNED:([^|\]]+)\|([^\]]+)\]/)
        const execName =
          (assignMatch && assignMatch[2]) ||
          userNameById.get(String(enq.created_by || '')) ||
          enq.created_by_name ||
          'Unassigned'
        const ePrev = execMap.get(execName) || { enquiries: 0, billedCount: 0, totalValue: 0 }
        execMap.set(execName, {
          enquiries: ePrev.enquiries + 1,
          billedCount: ePrev.billedCount + (isClosedSale ? 1 : 0),
          totalValue: ePrev.totalValue + val,
        })
      })

      setBranchStats(
        Array.from(branchMap.entries())
          .map(([branchName, v]) => ({
            branchName,
            enquiries: v.enquiries,
            billedCount: v.billedCount,
            totalValue: v.totalValue,
            conversionRate: v.enquiries > 0 ? Math.round((v.billedCount / v.enquiries) * 100) : 0,
          }))
          .sort((a, b) => b.totalValue - a.totalValue)
      )

      setExecutiveStats(
        Array.from(execMap.entries())
          .map(([executiveName, v]) => ({
            executiveName,
            enquiries: v.enquiries,
            billedCount: v.billedCount,
            totalValue: v.totalValue,
          }))
          .sort((a, b) => b.totalValue - a.totalValue)
      )

      // 3. Fetch Branches count
      const { count: branchCount } = await supabase
        .from('branches')
        .select('*', { count: 'exact', head: true })

      // 4. Fetch Stock Records sum of quantity
      const { data: stockData } = await supabase
        .from('stock_records')
        .select('quantity')

      const totalStock = (stockData || []).reduce((acc, curr) => acc + (Number(curr.quantity) || 0), 0)

      setStats({
        totalEnquiries,
        newEnquiries: newCount,
        activeStaff: staffData?.length || 0,
        totalBranches: isBranchScoped ? 1 : branchCount || 0,
        totalStockItems: totalStock,
      })
      setStatusChart(pieData)
      setTrendChart(trendData)
      setRecentEnquiries(enquiries.slice(0, 5))
    } catch (err) {
      console.error('Error loading dashboard data:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    setMounted(true)
    const session = getSession()
    if (session?.role) setUserRole(session.role)
    fetchDashboardData()

    // Real-time Supabase listener for live dashboard metrics
    const channel = supabase
      .channel('admin-dashboard-realtime')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        fetchDashboardData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchDashboardData()
  }

  const handleDownloadBranchSummary = () => {
    const rows = branchStats.map((b) => ({
      branch: b.branchName,
      enquiries: b.enquiries,
      billed_or_closed_sales: b.billedCount,
      conversion_rate_percent: b.conversionRate,
      total_value_inr: b.totalValue,
    }))
    const suffix = scopedBranchName ? scopedBranchName.replace(/\s+/g, '_').toLowerCase() : 'all_branches'
    exportCSV(`autobahn_branch_report_${suffix}_${new Date().toISOString().split('T')[0]}`, rows)
  }

  const handleDownloadBranchEnquiries = (branchName: string) => {
    const rows = allEnquiries
      .filter((e) => (e.branch_name || 'Autobahn Q1') === branchName)
      .map((e) => ({
        id: e.id,
        customer_name: e.customer_name,
        phone: e.phone,
        vehicle_name: e.vehicle_name,
        branch_name: e.branch_name || 'Autobahn Q1',
        status: e.status,
        total_inr: e.total,
        created_at: e.created_at,
      }))
    exportCSV(
      `autobahn_branch_${branchName.replace(/\s+/g, '_').toLowerCase()}_${new Date().toISOString().split('T')[0]}`,
      rows
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {userRole === 'hod'
                ? 'HoD Sales & Performance Dashboard'
                : scopedBranchName
                ? `Branch Manager Dashboard`
                : 'Super Admin Executive Dashboard'}
            </h1>
            {scopedBranchName && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <MapPin className="w-3 h-3" />
                {scopedBranchName}
              </span>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-600/20 text-red-400 border border-red-500/30">
              <Sparkles className="w-3 h-3 text-red-500" />
              {userRole === 'hod' ? 'HoD Analytics View' : 'Live Mahindra Telemetry'}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {userRole === 'hod'
              ? 'Branch-wise and executive-wise sales statistics, enquiries, and conversion overview.'
              : 'Real-time overview of customer enquiries, multi-branch operations, and inventory.'}
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300 hover:text-white transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-red-500' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
        </button>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Enquiries */}
        <div className="bg-gray-900 border border-gray-800 hover:border-gray-700/80 rounded-2xl p-5 transition-all shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Total Enquiries</span>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : stats.totalEnquiries}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-xs">
              <span className="font-semibold text-blue-400">
                {stats.newEnquiries} new
              </span>
              <span className="text-gray-300">awaiting follow up</span>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
        </div>

        {/* Card 2: Active Staff */}
        <div className="bg-gray-900 border border-gray-800 hover:border-gray-700/80 rounded-2xl p-5 transition-all shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Active Staff</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : stats.activeStaff}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-300">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Across all branches</span>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
        </div>

        {/* Card 3: Total Branches */}
        <div className="bg-gray-900 border border-gray-800 hover:border-gray-700/80 rounded-2xl p-5 transition-all shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Total Branches</span>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform">
              <MapPin className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : stats.totalBranches}
            </div>
            <div className="text-xs text-gray-300 mt-1">
              Kochi & Kottayam Dealership Hubs
            </div>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />
        </div>

        {/* Card 4: Total Stock Items */}
        <div className="bg-gray-900 border border-gray-800 hover:border-gray-700/80 rounded-2xl p-5 transition-all shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Total Stock Items</span>
            <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 group-hover:scale-105 transition-transform">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-white">
              {loading ? '—' : stats.totalStockItems.toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-gray-300 mt-1">
              Recorded physical inventory
            </div>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 rounded-full blur-2xl pointer-events-none" />
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        {/* Left Chart: Enquiries over last 7 days (Area Chart) - 4 cols */}
        <div className="lg:col-span-4 bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-500" />
                Enquiry Trend (Last 7 Days)
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                New estimate requests received per day
              </p>
            </div>
          </div>

          <div className="h-64 w-full flex-1 min-h-[250px]">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendChart}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="enquiryGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DC2626" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                  <XAxis
                    dataKey="displayDate"
                    stroke="#6b7280"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#6b7280"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#374151',
                      borderRadius: '0.75rem',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Enquiries"
                    stroke="#DC2626"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#enquiryGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500 text-xs">
                Loading chart...
              </div>
            )}
          </div>
        </div>

        {/* Right Chart: Enquiries by Status (Pie Chart) - 3 cols */}
        <div className="lg:col-span-3 bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="mb-2">
            <h2 className="text-sm font-semibold text-white">Enquiries by Status</h2>
            <p className="text-xs text-gray-400 mt-0.5">Distribution across pipeline</p>
          </div>

          <div className="h-64 w-full flex-1 min-h-[250px] relative">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {statusChart.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#374151',
                      borderRadius: '0.75rem',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    formatter={(value) => (
                      <span className="text-xs text-gray-300 ml-1">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500 text-xs">
                Loading chart...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Real-Time Staff Presence & Traffic Telemetry Monitor */}
      {/* Branch-wise & Executive-wise Sales Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Sales by Branch</h2>
              <p className="text-[11px] text-gray-400">Enquiries, billed sales &amp; revenue per branch</p>
            </div>
            <button
              onClick={handleDownloadBranchSummary}
              disabled={branchStats.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 text-[11px] font-semibold transition-colors disabled:opacity-40"
              title="Download Branch-wise Summary CSV"
            >
              <Download className="w-3.5 h-3.5 text-red-400" />
              <span>Export CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-950/60 text-gray-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Branch</th>
                  <th className="px-4 py-2.5 text-right">Enquiries</th>
                  <th className="px-4 py-2.5 text-right">Sales</th>
                  <th className="px-4 py-2.5 text-right">Conv.</th>
                  <th className="px-4 py-2.5 text-right">Value</th>
                  <th className="px-3 py-2.5 text-right">CSV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {branchStats.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                      No branch sales data yet.
                    </td>
                  </tr>
                ) : (
                  branchStats.map((b) => (
                    <tr key={b.branchName} className="hover:bg-gray-800/40">
                      <td className="px-4 py-3 font-semibold text-white">{b.branchName}</td>
                      <td className="px-4 py-3 text-right text-gray-300">{b.enquiries}</td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-semibold">{b.billedCount}</td>
                      <td className="px-4 py-3 text-right text-amber-400">{b.conversionRate}%</td>
                      <td className="px-4 py-3 text-right text-white font-bold">{formatRupee(b.totalValue)}</td>
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={() => handleDownloadBranchEnquiries(b.branchName)}
                          title={`Download ${b.branchName} enquiries CSV`}
                          className="p-1.5 rounded-md bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 transition-colors"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Sales by Executive</h2>
              <p className="text-[11px] text-gray-400">Assigned / handled enquiries &amp; sales per executive</p>
            </div>
            <Users className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-950/60 text-gray-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Executive</th>
                  <th className="px-4 py-2.5 text-right">Enquiries</th>
                  <th className="px-4 py-2.5 text-right">Closed/Billed</th>
                  <th className="px-4 py-2.5 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {executiveStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                      No executive sales data yet.
                    </td>
                  </tr>
                ) : (
                  executiveStats.map((ex) => (
                    <tr key={ex.executiveName} className="hover:bg-gray-800/40">
                      <td className="px-4 py-3 font-semibold text-white">{ex.executiveName}</td>
                      <td className="px-4 py-3 text-right text-gray-300">{ex.enquiries}</td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-semibold">{ex.billedCount}</td>
                      <td className="px-4 py-3 text-right text-white font-bold">{formatRupee(ex.totalValue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {userRole !== 'hod' && <OnlineUsersMonitor />}

      {/* Recent Enquiries Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-gray-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Customer Enquiries</h2>
            <p className="text-xs text-gray-400 mt-0.5">Latest generated accessory estimates</p>
          </div>
          <Link
            href="/enquiries"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-500 hover:text-red-400 transition-colors"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-950/50 text-gray-400 border-b border-gray-800/80">
              <tr>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Customer</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Vehicle Model</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Estimate Value</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider">Date</th>
                <th className="px-5 py-3 font-semibold uppercase tracking-wider text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {recentEnquiries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">
                    {loading ? 'Loading enquiries...' : 'No customer enquiries recorded yet.'}
                  </td>
                </tr>
              ) : (
                recentEnquiries.map((enq) => {
                  const badge = getStatusBadge(enq.status)
                  return (
                    <tr
                      key={enq.id}
                      className="hover:bg-gray-800/40 transition-colors group"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{enq.customer_name}</div>
                        <div className="text-[11px] text-gray-400">{enq.phone}</div>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300 font-medium">
                        {enq.vehicle_name}
                      </td>
                      <td className="px-5 py-3.5 text-white font-semibold">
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
                      <td className="px-5 py-3.5 text-gray-400">
                        {formatDate(enq.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href="/enquiries"
                          className="inline-flex items-center text-xs text-gray-400 hover:text-white transition-colors"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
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
