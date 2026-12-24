import clsx, { ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function formatRupee(amount: number | null | undefined): string {
  const num = Number(amount) || 0
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num)
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '—'
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return '—'
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function getStatusBadge(status: string | null | undefined) {
  const s = (status || 'new').toLowerCase().replace(/\s+/g, '_')
  switch (s) {
    case 'new':
      return {
        label: 'New',
        className: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
        dot: 'bg-blue-400',
      }
    case 'follow_up':
    case 'followup':
      return {
        label: 'Follow Up',
        className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
        dot: 'bg-amber-400',
      }
    case 'contacted':
      return {
        label: 'Contacted',
        className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
        dot: 'bg-emerald-400',
      }
    case 'billed':
      return {
        label: 'Billed',
        className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
        dot: 'bg-emerald-400',
      }
    case 'reverted':
      return {
        label: 'Reverted',
        className: 'bg-red-500/15 text-red-400 border border-red-500/30',
        dot: 'bg-red-400',
      }
    case 'closed':
      return {
        label: 'Closed',
        className: 'bg-gray-500/15 text-gray-400 border border-gray-500/30',
        dot: 'bg-gray-400',
      }
    default:
      return {
        label: status || 'Unknown',
        className: 'bg-purple-500/15 text-purple-400 border border-purple-500/30',
        dot: 'bg-purple-400',
      }
  }
}

export function getRoleBadge(role: string | null | undefined) {
  const r = (role || 'user').toLowerCase()
  switch (r) {
    case 'super_admin':
      return {
        label: 'Super Admin',
        className: 'bg-red-500/20 text-red-400 border border-red-500/30',
      }
    case 'hod':
      return {
        label: 'HOD',
        className: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
      }
    case 'manager':
      return {
        label: 'Manager',
        className: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
      }
    case 'admin':
      return {
        label: 'Branch Admin',
        className: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
      }
    case 'qc':
      return {
        label: 'QC',
        className: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
      }
    case 'store_incharge':
      return {
        label: 'Store In-Charge',
        className: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30',
      }
    case 'sales_executive':
      return {
        label: 'Sales Executive',
        className: 'bg-sky-500/20 text-sky-400 border border-sky-500/30',
      }
    default:
      return {
        label: 'User',
        className: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
      }
  }
}

export function exportCSV(filename: string, rows: Record<string, any>[]) {
  if (!rows || !rows.length) return
  const headers = Object.keys(rows[0])
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? ''
          const str = typeof val === 'object' ? JSON.stringify(val) : String(val)
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str
        })
        .join(',')
    ),
  ].join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

