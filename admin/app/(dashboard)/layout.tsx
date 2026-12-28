'use client'

import React, { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import Header from '@/components/Header'
import { getSession } from '@/lib/auth'

const HOD_BLOCKED_PREFIXES = ['/branches', '/users', '/system', '/database']

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [role, setRole] = useState<string | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const session = getSession()
    if (!session) {
      router.replace('/login')
      return
    }
    setRole(session.role)
    if (session.role === 'hod') {
      const blocked = HOD_BLOCKED_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
      )
      if (blocked) {
        router.replace('/')
        return
      }
    }
    setAuthorized(true)
  }, [router, pathname])

  if (!authorized) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Verifying session...</p>
        </div>
      </div>
    )
  }

  const isHoD = role === 'hod'

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col lg:flex-row text-gray-100">
      {/* Sidebar (fixed on desktop, drawer on mobile) — hidden for HoD */}
      {!isHoD && (
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      )}

      {/* Main content wrapper */}
      <div
        className={`flex-1 flex flex-col min-w-0 w-full transition-all duration-300 ${
          isHoD ? '' : 'lg:pl-60'
        }`}
      >
        <Header onToggleSidebar={() => setSidebarOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 w-full max-w-7xl mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  )
}
