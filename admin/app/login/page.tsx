'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { setSession, getSession } from '@/lib/auth'
import { ShieldCheck, Mail, Lock, AlertCircle, Loader2, ArrowRight } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const session = getSession()
    if (session) {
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

      // 1. Hardcoded fallback check
      if (cleanEmail === 'admin@autobahn.local' && cleanPassword === 'admin@123') {
        const session = {
          id: 'super-admin-root',
          email: 'admin@autobahn.local',
          name: 'Super Admin',
          role: 'super_admin',
        }
        setSession(session)
        router.push('/')
        router.refresh()
        return
      }

      // 2. Query Supabase app_users table
      const { data, error: dbError } = await supabase
        .from('app_users')
        .select('id, email, name, role, password, active, can_manage_stock')
        .ilike('email', cleanEmail)
        .single()

      if (dbError || !data) {
        setError('Invalid credentials or user account not found.')
        setLoading(false)
        return
      }

      if (!data.active) {
        setError('Your account has been deactivated. Please contact the administrator.')
        setLoading(false)
        return
      }

      if (data.password !== cleanPassword) {
        setError('Invalid password. Please check your credentials.')
        setLoading(false)
        return
      }

      if (data.role === 'hod') {
        setError('Head of Department accounts must sign in using the dedicated HoD Portal login below.')
        setLoading(false)
        return
      }

      // Check permissions: super_admin, manager, admin, or can_manage_stock
      const hasAccess =
        data.role === 'super_admin' ||
        data.role === 'manager' ||
        data.role === 'admin' ||
        data.can_manage_stock === true
      if (!hasAccess) {
        setError('Insufficient permissions (HOD, Manager, or Stock Admin privileges required).')
        setLoading(false)
        return
      }

      // Successful login
      const session = {
        id: data.id,
        email: data.email,
        name: data.name,
        role: data.role,
        can_manage_stock: data.can_manage_stock,
      }
      setSession(session)
      router.push('/')
      router.refresh()
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred during login.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-red-700/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-red-600 to-red-500 shadow-lg shadow-red-900/40 mb-4 border border-red-400/30">
            <ShieldCheck className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
            <span>AUTOBAHN</span>
            <span className="text-red-500 font-extrabold">MAHINDRA</span>
          </h1>
          <p className="text-xs tracking-widest text-gray-400 uppercase font-semibold mt-1">
            Super Admin Control Center
          </p>
        </div>

        {/* Card */}
        <div className="bg-gray-900/90 border border-gray-800 rounded-2xl p-7 shadow-2xl backdrop-blur-xl">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-white">Sign In to Dashboard</h2>
            <p className="text-xs text-gray-400 mt-1">
              Enter your super admin credentials to manage accessories, catalog, branches, and staff.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-red-300 text-xs leading-relaxed animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Admin Email Address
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
                  placeholder="Enter registered admin email"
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
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Access Dashboard</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-gray-800 text-center">
            <Link
              href="/hod/login"
              className="text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
            >
              Head of Department (HoD)? Sign in at the HoD Portal &rarr;
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center mt-6 text-xs text-gray-400">
          Autobahn Automotive Private Limited &copy; {new Date().getFullYear()}
        </div>
      </div>
    </div>
  )
}
