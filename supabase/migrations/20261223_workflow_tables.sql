-- Additive, backward-compatible SQL migration for full Autoestimator workflow
-- Safe to run on staging/production: uses IF NOT EXISTS only. Never drops or renames columns.

-- 1. Fix live HTTP 400 on POST /rest/v1/user_presence
ALTER TABLE public.user_presence
  ADD COLUMN IF NOT EXISTS branch_name TEXT;

-- 2. Job Cards table (QC & Store In-Charge workflow)
CREATE TABLE IF NOT EXISTS public.job_cards (
  id TEXT PRIMARY KEY,
  enquiry_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT,
  vehicle_name TEXT,
  vin_number TEXT,
  branch_name TEXT,
  created_by_name TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'open', -- 'open' | 'pending_billing' | 'billed'
  created_at TIMESTAMPTZ DEFAULT now(),
  finalized_at TIMESTAMPTZ,
  finalized_by TEXT,
  bill_number TEXT,
  billed_at TIMESTAMPTZ,
  billed_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_job_cards_status ON public.job_cards (status, created_at DESC);

-- 3. Parts Edit Approvals table (Manager/HoD edit & delete approvals)
CREATE TABLE IF NOT EXISTS public.parts_edit_requests (
  id TEXT PRIMARY KEY,
  part_id TEXT NOT NULL,
  part_number TEXT,
  part_description TEXT,
  field_changed TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  requested_by_id TEXT,
  requested_by_name TEXT,
  requested_by_role TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
  reviewed_by_name TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parts_edit_status ON public.parts_edit_requests (status, created_at DESC);
