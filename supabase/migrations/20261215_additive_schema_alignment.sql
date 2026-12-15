-- Additive, backward-compatible schema alignment migration
-- Safe to run on staging/production: uses IF NOT EXISTS only. Never drops or renames columns.

-- 1. Ensure user_presence table exists (fixes 404 on /rest/v1/user_presence heartbeat)
CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id TEXT PRIMARY KEY,
  name TEXT,
  role TEXT,
  branch_id TEXT,
  branch_name TEXT,
  current_route TEXT,
  last_seen TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.user_presence
  ADD COLUMN IF NOT EXISTS branch_name TEXT;

-- 2. Ensure accessories has optional image_url and segment columns
ALTER TABLE public.accessories
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.accessories
  ADD COLUMN IF NOT EXISTS segment TEXT DEFAULT 'passenger';

-- 3. Additive structured stock_transfers table for future backend/RPC consolidation
CREATE TABLE IF NOT EXISTS public.stock_transfers (
  id TEXT PRIMARY KEY,
  accessory_id TEXT NOT NULL,
  accessory_name TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  transfer_mode TEXT NOT NULL CHECK (transfer_mode IN ('branch', 'dealer')),
  destination TEXT NOT NULL,
  reference TEXT,
  remarks TEXT,
  proof_image_url TEXT,
  authorized_by TEXT,
  transfer_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_transfers_accessory
  ON public.stock_transfers (accessory_id, created_at DESC);
