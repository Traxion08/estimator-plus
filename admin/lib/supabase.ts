import { createClient } from '@supabase/supabase-js'

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dgvmhaamsqiiwjhuacpk.supabase.co'
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_secret_tD0-ieKoVT-t8AoaZG3u6A_X6AUKXJs'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
