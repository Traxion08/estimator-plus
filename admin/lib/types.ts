export interface Branch {
  id: string
  name: string
  city: string
  phone?: string | null
  address?: string | null
  created_at?: string
  staff_count?: number
}

export interface Vehicle {
  id: string
  model: string
  variant: string
  year: number
  fuel: string
  transmission: string
  category: string
  active: boolean
  created_at?: string
}

export interface AccessoryVariant {
  id?: string
  color: string
  color_code?: string // Hex string e.g. '#1a1a1a'
  sku: string
  price: number
  in_stock?: boolean
}

export interface Accessory {
  id: string
  name: string
  code: string
  category: string
  price: number
  install_cost: number
  gst_percent: number
  in_stock: boolean
  description?: string | null
  compatible_vehicles: string[]
  active: boolean
  has_variants?: boolean
  variants?: AccessoryVariant[]
  created_at?: string
}

export interface AppUser {
  id: string
  email: string
  name: string
  role: 'super_admin' | 'admin' | 'hod' | 'manager' | 'sales_executive' | 'user' | string
  password?: string
  branch_id?: string | null
  active: boolean
  can_view_enquiries: boolean
  can_view_reports: boolean
  can_view_users: boolean
  can_manage_accessory_prices: boolean
  can_manage_stock: boolean
  created_at?: string
  branch_name?: string
}

export interface StockRecord {
  id: string
  accessory_id: string
  accessory_name: string
  quantity: number
  supplier: string
  reference?: string | null
  notes?: string | null
  inward_date: string
}

export interface EnquiryItem {
  id?: string
  accessory_id?: string
  name: string
  code?: string
  price: number
  quantity: number
  install_cost?: number
  total?: number
}

export interface Enquiry {
  id: string
  customer_name: string
  phone: string
  email?: string | null
  vehicle_id: string
  vehicle_name: string
  items: EnquiryItem[]
  subtotal: number
  discount: number
  gst: number
  total: number
  status: 'new' | 'follow_up' | 'contacted' | 'closed' | string
  notes?: string | null
  follow_up_at?: string | null
  follow_up_notes?: string | null
  branch_id: string
  branch_name: string
  created_by?: string | null
  created_at: string
  updated_at?: string
}

export interface AdminSession {
  id: string
  email: string
  name: string
  role: string
  branch_id?: string | null
  branch_name?: string | null
  can_manage_stock?: boolean
}

export interface ActiveSession {
  id: string
  user_id: string
  name: string
  email: string
  role: string
  branch_name: string
  platform: string
  current_screen: string
  last_seen_at: string
  is_online: boolean
  request_count?: number
}

// ─── Stock / Asset Management ───

export interface Asset {
  id: string
  name: string
  code: string
  category: string
  segment?: string | null
  description?: string | null
  location_id?: string | null
  quantity: number
  unit_price: number
  gst_percent: number
  active: boolean
  created_at?: string
  updated_at?: string
}

export interface Location {
  id: string
  name: string
  branch_id: string
  address?: string | null
  created_at?: string
}

export type TransactionType = 'IN' | 'OUT' | 'ADJUST'

export interface StockTransaction {
  id: string
  asset_id: string
  type: TransactionType
  quantity: number
  reference?: string | null
  notes?: string | null
  performed_by: string
  performed_at: string
  // Denormalized helpers (populated at read-time)
  asset_name?: string
  asset_code?: string
}
