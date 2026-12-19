'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { getSession, setSession } from '@/lib/auth'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'

const HOD_MODULES = [
  'Dashboard',
  'Enquiries',
  'Users',
  'Branches',
  'Inventory',
  'Assets',
  'Locations',
  'Transactions',
  'Vehicles',
]

export default function HoDLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const session = getSession()
    if (session?.role === 'hod') {
      router.replace('/')
    }
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const cleanEmail = email.trim().toLowerCase()
      const cleanPassword = password.trim()

      const { data, error: dbError } = await supabase
        .from('app_users')
        .select('id, email, name, role, password, active, can_manage_stock')
        .ilike('email', cleanEmail)
        .single()

      if (dbError || !data) {
        setError('Invalid credentials or HoD account not found.')
        setLoading(false)
        return
      }

      if (!data.active) {
        setError('Your HoD account has been deactivated. Please contact the Super Admin.')
        setLoading(false)
        return
      }

      if (data.password !== cleanPassword) {
        setError('Invalid password. Please check your credentials.')
        setLoading(false)
        return
      }

      if (data.role !== 'hod') {
        setError(
          'This portal is dedicated to Head of Department (HOD) accounts. Please use the main Admin Login page.'
        )
        setLoading(false)
        return
      }

      setSession({
        id: data.id,
        email: data.email,
        name: data.name,
        role: data.role,
        can_manage_stock: data.can_manage_stock,
      })
      router.push('/')
      router.refresh()
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred during HoD login.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md z-10">
        {/* Branding */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-red-700 to-red-500 flex items-center justify-center shadow-lg shadow-red-600/20 mb-4 border border-red-400/20">
            <Building2 className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            AUTOBAHN <span className="text-red-500">HoD PORTAL</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1 text-center">
            Head of Department Login &bull; Dealership Operations &amp; Sales
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-gray-900/90 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-red-500" />
            HoD Sign In
          </h2>
          <p className="text-xs text-gray-400 mb-6">
            Sign in with your assigned HOD account credentials
          </p>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                HoD Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter registered HoD email"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-gray-950/70 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-gray-950/70 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-medium text-sm rounded-xl shadow-lg shadow-red-700/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying HoD Account...</span>
                </>
              ) : (
                <>
                  <span>Enter HoD Console</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Included modules preview */}
          <div className="mt-6 pt-5 border-t border-gray-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2.5">
              Included HoD Modules
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HOD_MODULES.map((m) => (
                <span
                  key={m}
                  className="px-2 py-0.5 rounded-md bg-gray-950/80 border border-gray-800 text-[11px] font-medium text-gray-300"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 text-center">
            <Link
              href="/login"
              className="text-xs text-gray-400 hover:text-white transition-colors"
            >
              Super Admin or Stock Admin? Sign in here &rarr;
            </Link>
          </div>
        </div>

        <div className="text-center mt-6 text-xs text-gray-400">
          Autobahn Automotive Private Limited &copy; {new Date().getFullYear()}
        </div>
      </div>
    </div>
  )
}
