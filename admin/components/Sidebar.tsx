'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  MapPin,
  Car,
  Wrench,
  Activity,
  Database,
  LogOut,
  X,
  ShieldCheck,
  Boxes,
  Warehouse,
  ArrowLeftRight,
  Trophy,
  GitBranch,
  CheckSquare,
} from 'lucide-react'
import { clearSession, getSession } from '@/lib/auth'
import { cn } from '@/lib/utils'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const navItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Enquiries', href: '/enquiries', icon: MessageSquare },
  { name: 'Accessories', href: '/accessories', icon: Wrench },
  { name: 'Users', href: '/users', icon: Users },
  { name: 'Branches', href: '/branches', icon: MapPin },
  { name: 'Locations', href: '/locations', icon: Warehouse },
  { name: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Sales Targets', href: '/targets', icon: Trophy, external: true },
  { name: 'Branch & Team', href: '/branch-team', icon: GitBranch, external: true },
  { name: 'Parts Approvals', href: '/parts-edit', icon: CheckSquare, external: true },
  { name: 'Vehicles', href: '/vehicles', icon: Car },
  { name: 'System Health', href: '/system', icon: Activity },
  { name: 'Database', href: '/database', icon: Database },
]

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [role, setRole] = React.useState<string | null>(null)

  React.useEffect(() => {
    const session = getSession()
    setRole(session?.role || 'super_admin')
  }, [])

  const isHoD = role === 'hod'
  const visibleNavItems = !role
    ? []
    : isHoD
    ? navItems.filter((item) =>
        [
          '/',
          '/enquiries',
          '/accessories',
          '/transactions',
          '/targets',
          '/branch-team',
          '/parts-edit',
        ].includes(item.href)
      )
    : navItems

  const handleLogout = () => {
    clearSession()
    router.push('/login')
    router.refresh()
  }

  const isItemActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={cn(
          'fixed top-0 bottom-0 left-0 z-50 w-60 bg-gray-900 border-r border-gray-800 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand logo header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-gray-800">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md shadow-red-700/40">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-black tracking-wider text-white">
                AUTOBAHN
              </span>
              <span className="text-[10px] font-semibold text-red-500 tracking-widest uppercase -mt-1">
                {isHoD ? 'HoD Console' : 'Mahindra Admin'}
              </span>
            </div>
          </Link>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-bold tracking-wider text-gray-400 uppercase">
            Main Menu
          </div>
          {visibleNavItems.map((item: any) => {
            const active = isItemActive(item.href)
            const Icon = item.icon
            const linkClass = cn(
              'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors group relative',
              active
                ? 'text-red-500 bg-red-600/10 font-semibold border-l-4 border-red-600 rounded-l-none'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
            )
            const inner = (
              <>
                <Icon
                  className={cn(
                    'w-4 h-4 transition-colors',
                    active ? 'text-red-500' : 'text-gray-400 group-hover:text-gray-200'
                  )}
                />
                <span>{item.name}</span>
              </>
            )
            return item.external ? (
              <a
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={linkClass}
              >
                {inner}
              </a>
            ) : (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={linkClass}
              >
                {inner}
              </Link>
            )
          })}
        </div>

        {/* Footer with logout button */}
        <div className="p-3 border-t border-gray-800 bg-gray-950/40">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors group"
          >
            <LogOut className="w-4 h-4 text-gray-400 group-hover:text-red-400 transition-colors" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  )
}
