'use client'

import React, { useEffect, useState } from 'react'
import { Menu, Shield, Bell } from 'lucide-react'
import { getSession } from '@/lib/auth'
import { AdminSession } from '@/lib/types'

interface HeaderProps {
  onToggleSidebar: () => void
}

export default function Header({ onToggleSidebar }: HeaderProps) {
  const [session, setSessionState] = useState<AdminSession | null>(null)

  useEffect(() => {
    const s = getSession()
    setSessionState(s)
  }, [])

  return (
    <header className="h-16 bg-gray-900/90 border-b border-gray-800 sticky top-0 z-30 px-4 lg:px-8 flex items-center justify-between backdrop-blur-md">
      {/* Left side: hamburger + page breadcrumb / branding */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle menu"
          className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 focus:outline-none"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-200 hidden sm:inline">
            Autoestimator
          </span>
          <span className="text-gray-400 hidden sm:inline">/</span>
          <span className="text-sm text-gray-300 font-medium">Control Portal</span>
        </div>
      </div>

      {/* Right side: Super Admin badge + User info */}
      <div className="flex items-center gap-4">
        {/* Role badge */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600/15 border border-red-500/30 text-red-400 text-xs font-bold tracking-wider uppercase">
          <Shield className="w-3.5 h-3.5 text-red-500" />
          <span>
            {session?.role === 'super_admin'
              ? 'SUPER ADMIN'
              : session?.role === 'hod'
              ? 'HOD'
              : session?.role === 'manager'
              ? 'MANAGER'
              : session?.role === 'admin'
              ? 'BRANCH ADMIN'
              : session?.role === 'sales_executive'
              ? 'SALES EXECUTIVE'
              : 'STOCK ADMIN'}
          </span>
        </div>

        {/* User avatar & name */}
        <div className="flex items-center gap-3 border-l border-gray-800 pl-4">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-red-600 to-red-400 flex items-center justify-center text-white font-bold text-xs shadow-sm">
            {session?.name ? session.name.charAt(0).toUpperCase() : 'A'}
          </div>
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-semibold text-white leading-tight">
              {session?.name || 'Super Admin'}
            </span>
            <span className="text-[11px] text-gray-300 leading-tight">
              {session?.email || 'admin@autobahn.local'}
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
