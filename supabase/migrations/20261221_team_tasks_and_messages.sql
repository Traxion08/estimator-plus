-- Additive, backward-compatible migration for Team Broadcast Messages & Task Assignment
-- Safe to run on staging/production: uses IF NOT EXISTS only. Never drops or renames columns.

CREATE TABLE IF NOT EXISTS public.team_messages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all', -- 'all' | 'sales_executive' | 'manager' | 'branch:<id>'
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  branch_name TEXT,
  priority TEXT NOT NULL DEFAULT 'normal', -- 'normal' | 'urgent'
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  assigned_to_id TEXT NOT NULL,
  assigned_to_name TEXT NOT NULL,
  assigned_by_id TEXT NOT NULL,
  assigned_by_name TEXT NOT NULL,
  assigned_by_role TEXT NOT NULL,
  branch_name TEXT,
  priority TEXT NOT NULL DEFAULT 'medium', -- 'low' | 'medium' | 'high'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'in_progress' | 'done'
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_messages_created ON public.team_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_tasks_assignee ON public.team_tasks (assigned_to_id, status);
CREATE INDEX IF NOT EXISTS idx_team_tasks_created ON public.team_tasks (created_at DESC);
