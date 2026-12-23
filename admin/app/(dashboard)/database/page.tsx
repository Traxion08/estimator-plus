'use client'

import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { exportCSV } from '@/lib/utils'
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  FileSpreadsheet,
  Layers,
  Users,
  Car,
  Wrench,
  Package,
  MapPin,
  MessageSquare,
} from 'lucide-react'

interface IntegrityCheckResult {
  id: string
  title: string
  description: string
  passed: boolean
  count: number
  items: Array<{ title: string; subtitle?: string; detail?: string }>
}

export default function DatabasePage() {
  const [loading, setLoading] = useState(true)
  const [runningChecks, setRunningChecks] = useState(false)
  const [expandedCheckId, setExpandedCheckId] = useState<string | null>(null)
  const [checks, setChecks] = useState<IntegrityCheckResult[]>([])

  // Raw data store for exports and checks
  const [dbData, setDbData] = useState<{
    enquiries: any[]
    users: any[]
    branches: any[]
    vehicles: any[]
    accessories: any[]
    stock: any[]
  }>({
    enquiries: [],
    users: [],
    branches: [],
    vehicles: [],
    accessories: [],
    stock: [],
  })

  const fetchAndCheck = async () => {
    setRunningChecks(true)
    try {
      const [
        enqRes,
        usersRes,
        branchesRes,
        vehRes,
        accRes,
        stockRes,
      ] = await Promise.all([
        supabase.from('enquiries').select('*'),
        supabase.from('app_users').select('*'),
        supabase.from('branches').select('*'),
        supabase.from('vehicles').select('*'),
        supabase.from('accessories').select('*'),
        supabase.from('stock_records').select('*'),
      ])

      const enquiries = enqRes.data || []
      const users = usersRes.data || []
      const branches = branchesRes.data || []
      const vehicles = vehRes.data || []
      const accessories = accRes.data || []
      const stock = stockRes.data || []

      setDbData({
        enquiries,
        users,
        branches,
        vehicles,
        accessories,
        stock,
      })

      const branchIdSet = new Set(branches.map((b: any) => b.id))
      const accessoryIdSet = new Set(accessories.map((a: any) => a.id))

      // 1. Orphaned Enquiries
      const orphanedEnquiries = enquiries.filter((e: any) => e.branch_id && !branchIdSet.has(e.branch_id))

      // 2. Orphaned Users
      const orphanedUsers = users.filter((u: any) => u.branch_id && !branchIdSet.has(u.branch_id))

      // 3. Orphaned Stock
      const orphanedStock = stock.filter((s: any) => s.accessory_id && !accessoryIdSet.has(s.accessory_id))

      // 4. Missing Required Fields in Users
      const missingFieldsUsers = users.filter((u: any) => !u.email?.trim() || !u.name?.trim())

      // 5. Duplicate Emails in Users
      const emailCounts: Record<string, any[]> = {}
      users.forEach((u: any) => {
        const mail = (u.email || '').trim().toLowerCase()
        if (mail) {
          if (!emailCounts[mail]) emailCounts[mail] = []
          emailCounts[mail].push(u)
        }
      })
      const duplicateEmailList: any[] = []
      Object.keys(emailCounts).forEach((mail) => {
        if (emailCounts[mail].length > 1) {
          duplicateEmailList.push({ email: mail, count: emailCounts[mail].length })
        }
      })

      // 6. Inactive Accessories with Stock
      const stockQuantityMap: Record<string, number> = {}
      stock.forEach((s: any) => {
        stockQuantityMap[s.accessory_id] = (stockQuantityMap[s.accessory_id] || 0) + (Number(s.quantity) || 0)
      })
      const inactiveWithStock = accessories.filter((a: any) => !a.active && (stockQuantityMap[a.id] || 0) > 0)

      // 7. Zero Quantity Stock
      const zeroStock = stock.filter((s: any) => Number(s.quantity) <= 0)

      // 8. Enquiries missing vehicle
      const missingVehicleEnquiries = enquiries.filter((e: any) => !e.vehicle_name?.trim())

      // 9. Users with no branch (non super_admin)
      const usersWithNoBranch = users.filter(
        (u: any) => !u.branch_id && u.role !== 'super_admin'
      )

      const computedChecks: IntegrityCheckResult[] = [
        {
          id: 'orphaned_enquiries',
          title: 'Orphaned Enquiries',
          description: 'Enquiries assigned to a non-existent branch ID',
          passed: orphanedEnquiries.length === 0,
          count: orphanedEnquiries.length,
          items: orphanedEnquiries.map((e: any) => ({
            title: e.customer_name || 'Unnamed Customer',
            subtitle: `ID: ${e.id}`,
            detail: `Invalid Branch ID: ${e.branch_id}`,
          })),
        },
        {
          id: 'orphaned_users',
          title: 'Orphaned Staff Users',
          description: 'Staff members mapped to a deleted branch ID',
          passed: orphanedUsers.length === 0,
          count: orphanedUsers.length,
          items: orphanedUsers.map((u: any) => ({
            title: u.name,
            subtitle: u.email,
            detail: `Invalid Branch ID: ${u.branch_id}`,
          })),
        },
        {
          id: 'orphaned_stock',
          title: 'Orphaned Inventory Stock',
          description: 'Stock inward records referencing non-existent accessory IDs',
          passed: orphanedStock.length === 0,
          count: orphanedStock.length,
          items: orphanedStock.map((s: any) => ({
            title: s.accessory_name,
            subtitle: `Record ID: ${s.id}`,
            detail: `Missing Accessory ID: ${s.accessory_id}`,
          })),
        },
        {
          id: 'missing_fields_users',
          title: 'Missing Required Fields (Users)',
          description: 'Staff accounts with missing name or email address',
          passed: missingFieldsUsers.length === 0,
          count: missingFieldsUsers.length,
          items: missingFieldsUsers.map((u: any) => ({
            title: u.name || '[Empty Name]',
            subtitle: `User ID: ${u.id}`,
            detail: u.email ? `Email: ${u.email}` : 'Missing Email',
          })),
        },
        {
          id: 'duplicate_emails',
          title: 'Duplicate Staff Emails',
          description: 'Identical email addresses shared by multiple user accounts',
          passed: duplicateEmailList.length === 0,
          count: duplicateEmailList.length,
          items: duplicateEmailList.map((d: any) => ({
            title: d.email,
            subtitle: `${d.count} accounts with this email`,
            detail: 'Collision risk during login authentication',
          })),
        },
        {
          id: 'inactive_acc_with_stock',
          title: 'Inactive Accessories with Stock',
          description: 'Accessories disabled in catalog that still have active warehouse units',
          passed: inactiveWithStock.length === 0,
          count: inactiveWithStock.length,
          items: inactiveWithStock.map((a: any) => ({
            title: a.name,
            subtitle: `Code: ${a.code}`,
            detail: `Stock remaining: ${stockQuantityMap[a.id]} units`,
          })),
        },
        {
          id: 'zero_stock_records',
          title: 'Zero or Negative Quantity Stock',
          description: 'Stock inward entries recorded with quantity <= 0',
          passed: zeroStock.length === 0,
          count: zeroStock.length,
          items: zeroStock.map((s: any) => ({
            title: s.accessory_name,
            subtitle: `Supplier: ${s.supplier}`,
            detail: `Quantity: ${s.quantity}`,
          })),
        },
        {
          id: 'missing_vehicle_enquiries',
          title: 'Enquiries Missing Vehicle',
          description: 'Customer enquiries without a selected vehicle model',
          passed: missingVehicleEnquiries.length === 0,
          count: missingVehicleEnquiries.length,
          items: missingVehicleEnquiries.map((e: any) => ({
            title: e.customer_name,
            subtitle: e.phone,
            detail: `Enquiry ID: ${e.id}`,
          })),
        },
        {
          id: 'users_no_branch',
          title: 'Staff Without Branch Assignment',
          description: 'Active non-super-admin staff without an assigned branch',
          passed: usersWithNoBranch.length === 0,
          count: usersWithNoBranch.length,
          items: usersWithNoBranch.map((u: any) => ({
            title: u.name,
            subtitle: u.email,
            detail: `Role: ${u.role}`,
          })),
        },
      ]

      setChecks(computedChecks)
    } catch (err) {
      console.error('Failed to run database integrity checks:', err)
    } finally {
      setLoading(false)
      setRunningChecks(false)
    }
  }

  useEffect(() => {
    fetchAndCheck()
  }, [])

  const toggleCheck = (id: string) => {
    setExpandedCheckId((prev) => (prev === id ? null : id))
  }

  // Exports
  const handleExportEnquiries = () => {
    const rows = dbData.enquiries.map((e: any) => ({
      id: e.id,
      customer_name: e.customer_name,
      phone: e.phone,
      email: e.email || '',
      vehicle_name: e.vehicle_name,
      branch_name: e.branch_name,
      subtotal: e.subtotal,
      gst: e.gst,
      total: e.total,
      status: e.status,
      notes: e.notes || '',
      created_at: e.created_at,
    }))
    exportCSV(`autobahn_enquiries_${new Date().toISOString().split('T')[0]}`, rows)
  }

  const handleExportUsers = () => {
    const rows = dbData.users.map((u: any) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      branch_id: u.branch_id || '',
      active: u.active ? 'Yes' : 'No',
      created_at: u.created_at || '',
    }))
    exportCSV(`autobahn_users_${new Date().toISOString().split('T')[0]}`, rows)
  }

  const handleExportBranches = () => {
    exportCSV(`autobahn_branches_${new Date().toISOString().split('T')[0]}`, dbData.branches)
  }

  const handleExportVehicles = () => {
    exportCSV(`autobahn_vehicles_${new Date().toISOString().split('T')[0]}`, dbData.vehicles)
  }

  const handleExportAccessories = () => {
    exportCSV(`autobahn_accessories_${new Date().toISOString().split('T')[0]}`, dbData.accessories)
  }

  const handleExportStock = () => {
    exportCSV(`autobahn_stock_records_${new Date().toISOString().split('T')[0]}`, dbData.stock)
  }

  const passCount = checks.filter((c) => c.passed).length
  const warningCount = checks.filter((c) => !c.passed).length

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Database className="w-6 h-6 text-red-500" />
            Supabase Database Inspector & Export
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Automated database integrity verification suite and full table CSV extraction tools.
          </p>
        </div>

        <button
          onClick={fetchAndCheck}
          disabled={runningChecks}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md shadow-red-700/30 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${runningChecks ? 'animate-spin' : ''}`} />
          <span>{runningChecks ? 'Auditing Database...' : 'Run All Checks'}</span>
        </button>
      </div>

      {/* SECTION A: Data Integrity Checks */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Section A: Data Integrity Checks
            </h2>
            <p className="text-xs text-gray-400">
              Foreign key consistency, orphan record checks, duplicate detection, and schema validation
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
              {passCount} Passed
            </span>
            {warningCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold">
                {warningCount} Warnings
              </span>
            )}
          </div>
        </div>

        {/* Checks Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full py-12 text-center text-xs text-gray-500">
              Auditing Supabase database tables...
            </div>
          ) : (
            checks.map((chk) => {
              const isExpanded = expandedCheckId === chk.id
              return (
                <div
                  key={chk.id}
                  className={`bg-gray-900 border rounded-2xl p-5 transition-all shadow-sm flex flex-col justify-between ${
                    chk.passed
                      ? 'border-gray-800 hover:border-gray-700'
                      : 'border-amber-500/40 bg-amber-950/10'
                  }`}
                >
                  <div>
                    {/* Top Status */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-white text-xs">{chk.title}</h3>
                      {chk.passed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0 animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          {chk.count} ISSUE{chk.count > 1 ? 'S' : ''}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-gray-400 leading-snug mb-3">
                      {chk.description}
                    </p>
                  </div>

                  {/* Expandable issues list if count > 0 */}
                  {chk.count > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-800">
                      <button
                        onClick={() => toggleCheck(chk.id)}
                        className="w-full flex items-center justify-between text-[11px] text-amber-400 hover:text-amber-300 font-medium py-1 transition-colors"
                      >
                        <span>
                          {isExpanded ? 'Hide Issue List' : `View ${chk.count} Issue${chk.count === 1 ? '' : 's'}`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto pr-1">
                          {chk.items.map((it, idx) => (
                            <div
                              key={idx}
                              className="p-2 rounded-lg bg-gray-950 border border-gray-800 text-[10px] text-gray-300"
                            >
                              <div className="font-semibold text-white">{it.title}</div>
                              {it.subtitle && (
                                <div className="text-gray-400">{it.subtitle}</div>
                              )}
                              {it.detail && (
                                <div className="text-amber-400/90 font-mono mt-0.5">
                                  {it.detail}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {chk.count === 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-800/60 text-[10px] text-gray-400 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Zero schema or relationship violations
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* SECTION B: Data Export */}
      <div className="space-y-4 pt-4 border-t border-gray-800">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Download className="w-4 h-4 text-red-500" />
            Section B: Full Database CSV Export
          </h2>
          <p className="text-xs text-gray-400">
            Download individual table dumps directly as UTF-8 CSV spreadsheets (passwords excluded).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Export Enquiries */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Customer Enquiries</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Quotation amounts, vehicle models, status, and CRM contact details.
                </p>
                <div className="text-[11px] text-blue-400 font-semibold mt-1">
                  {dbData.enquiries.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportEnquiries}
              disabled={dbData.enquiries.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" />
              <span>Export Enquiries (CSV)</span>
            </button>
          </div>

          {/* Export Users */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Staff Accounts</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  App users, assigned dealership hubs, and roles (passwords sanitized).
                </p>
                <div className="text-[11px] text-emerald-400 font-semibold mt-1">
                  {dbData.users.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportUsers}
              disabled={dbData.users.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Users (CSV)</span>
            </button>
          </div>

          {/* Export Branches */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Dealership Branches</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Showroom locations, city regions, phones, and addresses.
                </p>
                <div className="text-[11px] text-purple-400 font-semibold mt-1">
                  {dbData.branches.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportBranches}
              disabled={dbData.branches.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-purple-400" />
              <span>Export Branches (CSV)</span>
            </button>
          </div>

          {/* Export Vehicles */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Vehicles Catalog</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Mahindra models, trim variants, year, fuel, and transmission types.
                </p>
                <div className="text-[11px] text-red-400 font-semibold mt-1">
                  {dbData.vehicles.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportVehicles}
              disabled={dbData.vehicles.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-red-500" />
              <span>Export Vehicles (CSV)</span>
            </button>
          </div>

          {/* Export Accessories */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Accessories Catalog</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Part codes, categories, pricing, installation fees, and GST rates.
                </p>
                <div className="text-[11px] text-amber-400 font-semibold mt-1">
                  {dbData.accessories.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportAccessories}
              disabled={dbData.accessories.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export Accessories (CSV)</span>
            </button>
          </div>

          {/* Export Stock Records */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-gray-700 transition-all">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-xs">Warehouse Stock Records</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Inward batches, suppliers, PO numbers, dates, and recorded quantities.
                </p>
                <div className="text-[11px] text-indigo-400 font-semibold mt-1">
                  {dbData.stock.length} rows available
                </div>
              </div>
            </div>

            <button
              onClick={handleExportStock}
              disabled={dbData.stock.length === 0}
              className="mt-4 w-full py-2 px-3 bg-gray-950 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              <span>Export Stock Records (CSV)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
