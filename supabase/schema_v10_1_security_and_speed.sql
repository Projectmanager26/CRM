-- NexusCRM V10.1 — Org-Level Security Foundations + Performance Indexes

-- 1. Soft-delete columns (prevents accidental permanent data loss)
ALTER TABLE public.nexora_products  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.nexora_pipelines ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.nexora_leads     ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Audit Log table (tracks logins, password changes, user/settings/data mutations)
CREATE TABLE IF NOT EXISTS public.nexora_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID,
  actor_id UUID,
  actor_email TEXT DEFAULT '',
  action TEXT NOT NULL,
  entity TEXT DEFAULT '',
  entity_id TEXT DEFAULT '',
  details JSONB DEFAULT '{}'::jsonb,
  ip TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nx_audit_company_time ON public.nexora_audit_logs(company_id, created_at DESC);

-- 3. Brute-force Login Rate Limiting table
CREATE TABLE IF NOT EXISTS public.nexora_auth_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  ip TEXT DEFAULT '',
  success BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nx_auth_att_email_time ON public.nexora_auth_attempts(email, created_at DESC);

-- 4. Fix the 2 currently-locked RLS tables (0 policies were silently blocking writes!)
DO $$
BEGIN
  DROP POLICY IF EXISTS nx_form_sub_insert ON public.nexora_form_submissions;
  DROP POLICY IF EXISTS nx_form_sub_select ON public.nexora_form_submissions;
  CREATE POLICY nx_form_sub_insert ON public.nexora_form_submissions FOR INSERT TO anon, authenticated WITH CHECK (true);
  CREATE POLICY nx_form_sub_select ON public.nexora_form_submissions FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS nx_blocked_all ON public.nexora_blocked_contacts;
  CREATE POLICY nx_blocked_all ON public.nexora_blocked_contacts FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
END $$;

-- 5. Covering Performance Indexes on high-traffic nexora_* Foreign Keys & Queries
CREATE INDEX IF NOT EXISTS idx_nx_activities_company_time   ON public.nexora_activities(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_activities_lead           ON public.nexora_activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_log_company    ON public.nexora_assignment_log(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_log_deal       ON public.nexora_assignment_log(deal_id);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_log_rule       ON public.nexora_assignment_log(rule_id);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_rules_company  ON public.nexora_assignment_rules(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_rules_product  ON public.nexora_assignment_rules(product_id);
CREATE INDEX IF NOT EXISTS idx_nx_assignment_rules_user     ON public.nexora_assignment_rules(target_user_id);
CREATE INDEX IF NOT EXISTS idx_nx_form_subs_form_time       ON public.nexora_form_submissions(form_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_form_subs_lead            ON public.nexora_form_submissions(lead_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_company             ON public.nexora_forms(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_product             ON public.nexora_forms(product_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_pipeline            ON public.nexora_forms(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_source              ON public.nexora_forms(source_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_fallback_source     ON public.nexora_forms(fallback_source_id);
CREATE INDEX IF NOT EXISTS idx_nx_forms_campaign            ON public.nexora_forms(campaign_id);
CREATE INDEX IF NOT EXISTS idx_nx_inquiries_company_status  ON public.nexora_inquiries(company_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_leads_company_created     ON public.nexora_leads(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_leads_product             ON public.nexora_leads(product_id);
CREATE INDEX IF NOT EXISTS idx_nx_leads_stage               ON public.nexora_leads(stage_id);
CREATE INDEX IF NOT EXISTS idx_nx_leads_form                ON public.nexora_leads(form_id);
CREATE INDEX IF NOT EXISTS idx_nx_messages_lead_ch_time     ON public.nexora_messages(lead_id, channel, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_messages_inq_ch_time      ON public.nexora_messages(inquiry_id, channel, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_messages_ext_id           ON public.nexora_messages(company_id, external_id);
CREATE INDEX IF NOT EXISTS idx_nx_notifications_company     ON public.nexora_notifications(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_pipelines_product         ON public.nexora_pipelines(product_id);
CREATE INDEX IF NOT EXISTS idx_nx_products_company          ON public.nexora_products(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_stages_company            ON public.nexora_stages(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_stages_pipeline_pos       ON public.nexora_stages(pipeline_id, position);
CREATE INDEX IF NOT EXISTS idx_nx_tickets_company           ON public.nexora_tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_tickets_lead              ON public.nexora_tickets(lead_id);
CREATE INDEX IF NOT EXISTS idx_nx_feedbacks_company         ON public.nexora_feedbacks(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_feedbacks_ticket          ON public.nexora_feedbacks(ticket_id);
CREATE INDEX IF NOT EXISTS idx_nx_users_company             ON public.nexora_users(company_id);
CREATE INDEX IF NOT EXISTS idx_nx_users_email_lower         ON public.nexora_users(lower(email));
CREATE INDEX IF NOT EXISTS idx_nx_wf_runs_company_created   ON public.nexora_workflow_runs(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_wf_runs_lead              ON public.nexora_workflow_runs(lead_id);
CREATE INDEX IF NOT EXISTS idx_nx_wf_runs_workflow          ON public.nexora_workflow_runs(workflow_id);
