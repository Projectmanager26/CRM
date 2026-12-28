-- NexusCRM V9.1 Non-Destructive Upgrade
-- 1. Single form attached to multiple sources (Google Ads, Meta Ads, etc.)
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS source_ids JSONB DEFAULT '[]'::jsonb;

-- Backfill existing form source_id into source_ids array
UPDATE public.nexora_forms
SET source_ids = jsonb_build_array(source_id::text)
WHERE source_id IS NOT NULL AND (source_ids IS NULL OR source_ids = '[]'::jsonb);

-- 2. Multi-trigger workflow runs store their exact compiled steps snapshot so delayed follow-ups resume the exact right branch
ALTER TABLE public.nexora_workflow_runs ADD COLUMN IF NOT EXISTS steps_snapshot JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.nexora_workflow_runs ADD COLUMN IF NOT EXISTS trigger_key TEXT DEFAULT '';
ALTER TABLE public.nexora_workflow_runs ADD COLUMN IF NOT EXISTS source_id UUID;
ALTER TABLE public.nexora_workflow_runs ADD COLUMN IF NOT EXISTS campaign_id UUID;
ALTER TABLE public.nexora_workflow_runs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 3. Index for fast cron / scheduler pickup of due waiting workflow runs
CREATE INDEX IF NOT EXISTS idx_wf_runs_due ON public.nexora_workflow_runs(status, next_run_at) WHERE status = 'waiting';
