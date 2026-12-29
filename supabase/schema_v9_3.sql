-- NexusCRM V9.3 — Fix legacy CHECK constraints & workflow graph metadata

-- 1. Widen nexora_assignment_rules_strategy_check to accept all V8/V9 rule strategies
ALTER TABLE public.nexora_assignment_rules
  DROP CONSTRAINT IF EXISTS nexora_assignment_rules_strategy_check;

ALTER TABLE public.nexora_assignment_rules
  ADD CONSTRAINT nexora_assignment_rules_strategy_check
  CHECK (strategy IS NULL OR strategy = ANY (ARRAY[
    'ai_agent', 'round_robin', 'least_loaded', 'specific_employee',
    'load_balanced', 'manual', 'territory', 'skill_based', 'time_based'
  ]::text[]));

-- 2. Widen nexora_leads_assigned_type_check to accept both 'employee' and 'human'
ALTER TABLE public.nexora_leads
  DROP CONSTRAINT IF EXISTS nexora_leads_assigned_type_check;

ALTER TABLE public.nexora_leads
  ADD CONSTRAINT nexora_leads_assigned_type_check
  CHECK (assigned_type IS NULL OR assigned_type = ANY (ARRAY[
    'unassigned', 'ai', 'employee', 'human'
  ]::text[]));

-- 3. Widen nexora_users_role_check to accept both legacy and V8 UI role names & make legacy password nullable
ALTER TABLE public.nexora_users
  DROP CONSTRAINT IF EXISTS nexora_users_role_check;

ALTER TABLE public.nexora_users
  ADD CONSTRAINT nexora_users_role_check
  CHECK (role IS NULL OR role = ANY (ARRAY[
    'super_admin', 'company_admin', 'employee',
    'Admin', 'Sales Manager', 'Sales Rep', 'Viewer'
  ]::text[]));

ALTER TABLE public.nexora_users
  ALTER COLUMN password DROP NOT NULL;

ALTER TABLE public.nexora_users
  ALTER COLUMN password SET DEFAULT '';

-- 4. Allow workflow runs to store execution queue / graph snapshot cleanly
ALTER TABLE public.nexora_workflow_runs
  ADD COLUMN IF NOT EXISTS graph_snapshot JSONB DEFAULT NULL;
ALTER TABLE public.nexora_workflow_runs
  ADD COLUMN IF NOT EXISTS pending_queue JSONB DEFAULT '[]'::jsonb;
