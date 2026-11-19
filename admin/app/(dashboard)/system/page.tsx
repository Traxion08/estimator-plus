'use client'

import React, { useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { Enquiry, AppUser } from '@/lib/types'
import { formatDateTime, formatDate, getRoleBadge, getStatusBadge } from '@/lib/utils'
import OnlineUsersMonitor from '@/components/OnlineUsersMonitor'
import {
  Activity,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Server,
  Database,
  Clock,
  Cpu,
  Layers,
  Users,
  MessageSquare,
  ShieldAlert,
  Wifi,
} from 'lucide-react'

interface HealthState {
  api: {
    status: 'ok' | 'fail' | 'checking'
    latencyMs: number
    uptime: number
    timestamp: string
    env: string
  }
  supabase: {
    status: 'connected' | 'error' | 'checking'
    latencyMs: number
    message: string
  }
}

interface TableCounts {
  enquiries: number
  app_users: number
  branches: number
  stock_records: number
  vehicles: number
  accessories: number
}

export default function SystemHealthPage() {
  const [health, setHealth] = useState<HealthState>({
    api: { status: 'checking', latencyMs: 0, uptime: 0, timestamp: '', env: 'development' },
    supabase: { status: 'checking', latencyMs: 0, message: '' },
  })
  const [counts, setCounts] = useState<TableCounts>({
    enquiries: 0,
    app_users: 0,
    branches: 0,
    stock_records: 0,
    vehicles: 0,
    accessories: 0,
  })
  const [recentEnquiries, setRecentEnquiries] = useState<Enquiry[]>([])
  const [recentUsers, setRecentUsers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [countdown, setCountdown] = useState(30)
  const [lastChecked, setLastChecked] = useState<string>('')

  const runHealthChecks = async () => {
    setLoading(true)

    // 1. API Health Check
    const apiStart = performance.now()
    let apiStatus: 'ok' | 'fail' = 'fail'
    let apiUptime = 0
    let apiTimestamp = ''
    let apiEnv = 'production'

    try {
      // Handle basePath if running under /admin
      let res = await fetch('/admin/api/health', { cache: 'no-store' }).catch(() => null)
      if (!res || !res.ok) {
        res = await fetch('/api/health', { cache: 'no-store' }).catch(() => null)
      }
      if (res && res.ok) {
        const data = await res.json()
        if (data.status === 'ok') {
          apiStatus = 'ok'
          apiUptime = data.uptime ?? 0
          apiTimestamp = data.timestamp || new Date().toISOString()
          apiEnv = data.node_env || 'production'
        }
      }
    } catch (err) {
      apiStatus = 'fail'
    }
    const apiLatency = Math.round(performance.now() - apiStart)

    // 2. Supabase Health Check + Table Counts
    const dbStart = performance.now()
    let dbStatus: 'connected' | 'error' = 'error'
    let dbMessage = ''

    try {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase Anon Key is not set. Add NEXT_PUBLIC_SUPABASE_ANON_KEY to admin/.env.local and restart the server.')
      }
      const [
        enqRes,
        usersRes,
        branchesRes,
        stockRes,
        vehiclesRes,
        accRes,
        recentEnqRes,
        recentUsersRes,
      ] = await Promise.all([
        supabase.from('enquiries').select('*', { count: 'exact', head: true }),
        supabase.from('app_users').select('*', { count: 'exact', head: true }),
        supabase.from('branches').select('*', { count: 'exact', head: true }),
        supabase.from('stock_records').select('*', { count: 'exact', head: true }),
        supabase.from('vehicles').select('*', { count: 'exact', head: true }),
        supabase.from('accessories').select('*', { count: 'exact', head: true }),
        supabase.from('enquiries').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('app_users').select('*').order('created_at', { ascending: false }).limit(5),
      ])

      const firstError = enqRes.error || usersRes.error || branchesRes.error || stockRes.error || vehiclesRes.error || accRes.error
      if (firstError) {
        if (firstError.code === '42P01' || (firstError.message && firstError.message.includes('does not exist'))) {
          throw new Error('Database tables not found. Run supabase-schema.sql in the Supabase SQL Editor.')
        } else if (firstError.message && (firstError.message.includes('API key') || firstError.message.includes('JWT') || firstError.message.includes('apikey'))) {
          throw new Error('Missing or invalid anon API key. Set NEXT_PUBLIC_SUPABASE_ANON_KEY in admin/.env.local.')
        } else {
          throw new Error(firstError.message || `Supabase query error (${firstError.code || 'unknown'})`)
        }
      }

      dbStatus = 'connected'
      dbMessage = 'Successfully queried Supabase database tables'

      setCounts({
        enquiries: enqRes.count || 0,
        app_users: usersRes.count || 0,
        branches: branchesRes.count || 0,
        stock_records: stockRes.count || 0,
        vehicles: vehiclesRes.count || 0,
        accessories: accRes.count || 0,
      })

      setRecentEnquiries(recentEnqRes.data || [])
      setRecentUsers(recentUsersRes.data || [])
    } catch (err: any) {
      console.error('[Supabase Health Check Error]:', err)
      dbStatus = 'error'
      const rawMsg = err?.message || (typeof err === 'string' ? err : '')
      dbMessage = rawMsg || JSON.stringify(err) || 'Failed connecting to Supabase database. Please check your credentials.'
    }
    const dbLatency = Math.round(performance.now() - dbStart)

    setHealth({
      api: {
        status: apiStatus,
        latencyMs: apiLatency,
        uptime: apiUptime,
        timestamp: apiTimestamp || new Date().toISOString(),
        env: apiEnv,
      },
      supabase: {
        status: dbStatus,
        latencyMs: dbLatency,
        message: dbMessage,
      },
    })

    setLastChecked(new Date().toLocaleTimeString('en-IN'))
    setLoading(false)
    setCountdown(30)
  }

  useEffect(() => {
    runHealthChecks()

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          runHealthChecks()
          return 30
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-red-500" />
            System Health & Infrastructure
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Real-time diagnostics, Next.js internal runtime telemetry, and Supabase cloud database metrics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 border border-gray-800 text-xs text-gray-400">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>Auto-refresh in: </span>
            <span className="font-mono text-white font-bold">{countdown}s</span>
          </div>

          <button
            onClick={runHealthChecks}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Check Now</span>
          </button>
        </div>
      </div>

      {/* Top 3 Diagnostic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* API Health Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Server className="w-4 h-4 text-blue-400" />
                API Route Service
              </span>
              {health.api.status === 'ok' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ONLINE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                  <XCircle className="w-3.5 h-3.5" />
                  FAIL
                </span>
              )}
            </div>

            <div className="text-xl font-bold text-white mb-2">
              GET /api/health
            </div>

            <div className="space-y-1.5 text-xs text-gray-300">
              <div className="flex justify-between">
                <span className="text-gray-400">Response Latency:</span>
                <span className="font-mono text-emerald-400">{health.api.latencyMs} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Node Process Uptime:</span>
                <span className="font-mono text-gray-200">{health.api.uptime}s</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-800/80 text-[11px] text-gray-400 flex justify-between">
            <span>Environment: <strong className="text-gray-300">{health.api.env}</strong></span>
            <span>Checked: {lastChecked}</span>
          </div>
        </div>

        {/* Supabase Health Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-4 h-4 text-emerald-400" />
                Supabase Cluster
              </span>
              {health.supabase.status === 'connected' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  CONNECTED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                  <XCircle className="w-3.5 h-3.5" />
                  ERROR
                </span>
              )}
            </div>

            <div className="text-xl font-bold text-white mb-2">
              dgvmhaamsqiiwjhuacpk
            </div>

            <div className="space-y-1.5 text-xs text-gray-300">
              <div className="flex justify-between">
                <span className="text-gray-400">Query Ping:</span>
                <span className="font-mono text-emerald-400">{health.supabase.latencyMs} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Realtime Status:</span>
                <span className="text-emerald-400">Active (PGBouncer)</span>
              </div>
            </div>
          </div>

          <div className={`mt-4 pt-3 border-t border-gray-800/80 text-[11px] leading-snug ${health.supabase.status === 'error' ? 'text-amber-400 font-medium' : 'text-gray-400'}`}>
            {health.supabase.message || 'Supabase instance healthy'}
          </div>
        </div>

        {/* Server Info Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-purple-400" />
                Server Runtime
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-purple-500/15 text-purple-400 border border-purple-500/30">
                Next.js 14.2
              </span>
            </div>

            <div className="text-xl font-bold text-white mb-2">
              App Router Engine
            </div>

            <div className="space-y-1.5 text-xs text-gray-300">
              <div className="flex justify-between">
                <span className="text-gray-400">Architecture:</span>
                <span className="text-gray-200">React 18 SSR / Client</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Local Timezone:</span>
                <span className="font-mono text-gray-300">Asia/Kolkata (IST)</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-800/80 text-[11px] text-gray-400 truncate">
            {formatDateTime(health.api.timestamp)}
          </div>
        </div>
      </div>

      {/* Quick DB Stats Section */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-red-500" />
              Quick Database Statistics (Live Row Counts)
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Exact table record counts returned from Supabase database
            </p>
          </div>
          <span className="text-xs text-gray-400">6 Tables Connected</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">Enquiries</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.enquiries}
            </div>
            <div className="text-[10px] text-blue-400 mt-0.5">CRM Leads</div>
          </div>

          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">App Users</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.app_users}
            </div>
            <div className="text-[10px] text-emerald-400 mt-0.5">Staff Accounts</div>
          </div>

          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">Branches</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.branches}
            </div>
            <div className="text-[10px] text-purple-400 mt-0.5">Dealership Hubs</div>
          </div>

          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">Stock Records</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.stock_records}
            </div>
            <div className="text-[10px] text-amber-400 mt-0.5">Inward Batches</div>
          </div>

          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">Vehicles</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.vehicles}
            </div>
            <div className="text-[10px] text-red-400 mt-0.5">Mahindra Lineup</div>
          </div>

          <div className="bg-gray-950/80 border border-gray-800/80 p-3.5 rounded-xl text-center">
            <div className="text-xs text-gray-400 font-medium">Accessories</div>
            <div className="text-xl font-bold text-white mt-1">
              {loading ? '—' : counts.accessories}
            </div>
            <div className="text-[10px] text-indigo-400 mt-0.5">Catalog Items</div>
          </div>
        </div>
      </div>

      {/* Real-time Online Users & Traffic Monitor */}
      <OnlineUsersMonitor />

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Enquiries Created */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              Latest 5 Enquiries Created
            </h3>
            <span className="text-xs text-gray-400">Timestamp</span>
          </div>

          <div className="space-y-2.5">
            {recentEnquiries.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">No recent enquiries found.</p>
            ) : (
              recentEnquiries.map((enq) => {
                const badge = getStatusBadge(enq.status)
                return (
                  <div
                    key={enq.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-gray-950 border border-gray-800/80 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{enq.customer_name}</div>
                      <div className="text-[11px] text-gray-400">
                        {enq.vehicle_name} &bull; {enq.branch_name}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium mb-1 ${badge.className}`}>
                        {badge.label}
                      </span>
                      <div className="text-[10px] text-gray-400">{formatDate(enq.created_at)}</div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Recent Users Created */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Latest 5 Staff Accounts Created
            </h3>
            <span className="text-xs text-gray-400">Role</span>
          </div>

          <div className="space-y-2.5">
            {recentUsers.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">No recent staff accounts found.</p>
            ) : (
              recentUsers.map((user) => {
                const badge = getRoleBadge(user.role)
                return (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-gray-950 border border-gray-800/80 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{user.name}</div>
                      <div className="text-[11px] text-gray-400">{user.email}</div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mb-1 ${badge.className}`}>
                        {badge.label}
                      </span>
                      <div className="text-[10px] text-gray-400">{formatDate(user.created_at)}</div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
