-- ============================================================
-- NexusCRM V5.0 — Complete Schema (Zero Security / Full Open Mode)
-- Safe to run on fresh DB OR on top of V3/V4!
-- Adds Dynamic n8n-Style Workflows + Scheduled Delay Queue.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.nexora_companies (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, industry TEXT DEFAULT 'Universal', plan TEXT DEFAULT 'Pro', status TEXT DEFAULT 'Active', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID REFERENCES public.nexora_companies(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT DEFAULT '1234', role TEXT NOT NULL DEFAULT 'employee', department TEXT DEFAULT 'Sales', designation TEXT DEFAULT 'Executive', skills TEXT DEFAULT '', active BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_products (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, name TEXT NOT NULL, category TEXT DEFAULT 'General', price NUMERIC(12, 2) DEFAULT 0, color TEXT DEFAULT '#6366f1', description TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_pipelines (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL, name TEXT NOT NULL, description TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_stages (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, pipeline_id UUID NOT NULL REFERENCES public.nexora_pipelines(id) ON DELETE CASCADE, name TEXT NOT NULL, position INT NOT NULL, color TEXT DEFAULT '#6366f1');
CREATE TABLE IF NOT EXISTS public.nexora_forms (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL, pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE SET NULL, name TEXT NOT NULL, description TEXT DEFAULT 'Fill in your details below.', accent_color TEXT DEFAULT '#6366f1', submit_label TEXT DEFAULT 'Submit Inquiry', fields JSONB NOT NULL DEFAULT '[]'::jsonb, submissions_count INT DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_leads (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL, pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE SET NULL, stage_id UUID REFERENCES public.nexora_stages(id) ON DELETE SET NULL, form_id UUID REFERENCES public.nexora_forms(id) ON DELETE SET NULL, name TEXT NOT NULL, phone TEXT DEFAULT '', email TEXT DEFAULT '', source TEXT DEFAULT 'Manual', deal_value NUMERIC(12, 2) DEFAULT 0, priority TEXT DEFAULT 'Medium', assigned_type TEXT DEFAULT 'unassigned', assigned_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL, assigned_name TEXT DEFAULT 'Unassigned', ai_mode TEXT DEFAULT 'hybrid', notes TEXT DEFAULT '', custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_assignment_rules (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, name TEXT NOT NULL, priority_order INT DEFAULT 1, product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL, min_deal_value NUMERIC(12, 2) DEFAULT 0, source_match TEXT DEFAULT '', strategy TEXT NOT NULL, target_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL, active BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_activities (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, lead_id UUID NOT NULL REFERENCES public.nexora_leads(id) ON DELETE CASCADE, type TEXT DEFAULT 'note', content TEXT NOT NULL, created_by TEXT DEFAULT 'System', created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_settings (company_id UUID PRIMARY KEY REFERENCES public.nexora_companies(id) ON DELETE CASCADE, wp_phone_id TEXT DEFAULT '', wp_access_token TEXT DEFAULT '', wp_verify_token TEXT DEFAULT 'nexora_verify_123', wp_api_version TEXT DEFAULT 'v26.0', mail_provider TEXT DEFAULT 'gmail_smtp', gmail_user TEXT DEFAULT '', gmail_app_password TEXT DEFAULT '', mail_from_name TEXT DEFAULT 'NexusCRM Team', mail_webhook_url TEXT DEFAULT '', ai_provider TEXT DEFAULT 'gemini', ai_api_key TEXT DEFAULT '', ai_model TEXT DEFAULT 'gemini-4-hydrogen', ai_business_name TEXT DEFAULT 'NexusCRM Solutions', ai_knowledge_base TEXT DEFAULT 'We offer multi-product solutions with fast onboarding and dedicated support.', ai_tone TEXT DEFAULT 'Professional, modern, and concise', ai_auto_reply BOOLEAN DEFAULT true, n8n_webhook_url TEXT DEFAULT '', round_robin_index INT DEFAULT 0, dynamic_variables JSONB DEFAULT '[{"key":"company_name","value":"NexusCRM Solutions","label":"Company Name"},{"key":"support_phone","value":"+91 98765 43210","label":"Support Phone"},{"key":"booking_link","value":"https://cal.com/nexus-demo","label":"Booking Link"}]'::jsonb, updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_templates (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, channel TEXT NOT NULL, category TEXT DEFAULT 'General', name TEXT NOT NULL, waba_template_name TEXT DEFAULT '', subject TEXT DEFAULT '', body TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_messages (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE CASCADE, channel TEXT NOT NULL, direction TEXT NOT NULL, recipient TEXT DEFAULT '', subject TEXT DEFAULT '', body TEXT NOT NULL, status TEXT DEFAULT 'sent', is_ai BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.nexora_tickets (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, ticket_code TEXT NOT NULL, lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL, customer_name TEXT NOT NULL, contact TEXT DEFAULT '', category TEXT DEFAULT 'General', description TEXT NOT NULL, priority TEXT DEFAULT 'Medium', status TEXT DEFAULT 'Open', assigned_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL, assigned_name TEXT DEFAULT 'Support Team', created_at TIMESTAMPTZ DEFAULT now(), resolved_at TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS public.nexora_feedbacks (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE, ticket_id UUID REFERENCES public.nexora_tickets(id) ON DELETE SET NULL, lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL, customer_name TEXT NOT NULL, rating INT NOT NULL, comment TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT now());

-- NEW V5: Dynamic n8n-Style Workflows + Scheduled Delay Execution Queue
CREATE TABLE IF NOT EXISTS public.nexora_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL DEFAULT 'new_lead', -- 'new_lead' | 'stage_change' | 'on_message' | 'ticket_created'
  trigger_config JSONB DEFAULT '{}'::jsonb,       -- e.g. {"stage_name": "Qualified"}
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,       -- Array of action & delay nodes
  active BOOLEAN DEFAULT true,
  runs_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_workflow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  workflow_id UUID REFERENCES public.nexora_workflows(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE CASCADE,
  lead_name TEXT DEFAULT '',
  workflow_name TEXT DEFAULT '',
  current_step INT DEFAULT 0,
  status TEXT DEFAULT 'waiting', -- 'waiting' | 'completed' | 'failed'
  next_run_at TIMESTAMPTZ DEFAULT now(),
  logs JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE public.nexora_companies DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_pipelines DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_stages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_forms DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_assignment_rules DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_activities DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_feedbacks DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_workflows DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_workflow_runs DISABLE ROW LEVEL SECURITY;

-- Seed 1 default workflow if none exist
DO $$
DECLARE v_cid UUID;
BEGIN
  SELECT id INTO v_cid FROM public.nexora_companies LIMIT 1;
  IF v_cid IS NULL THEN
    INSERT INTO public.nexora_companies (name, industry, plan) VALUES ('NexusCRM Workspace', 'Universal', 'Enterprise') RETURNING id INTO v_cid;
    INSERT INTO public.nexora_settings (company_id, ai_business_name) VALUES (v_cid, 'NexusCRM Workspace') ON CONFLICT DO NOTHING;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.nexora_workflows LIMIT 1) THEN
    INSERT INTO public.nexora_workflows (company_id, name, trigger_type, trigger_config, steps, active)
    VALUES
      (v_cid, 'New Lead Welcome + 2-Day Follow-up', 'new_lead', '{}'::jsonb, '[
        {"id":"s1","type":"assign","label":"Auto-Assign Lead (AI / Team)","strategy":"auto"},
        {"id":"s2","type":"whatsapp","label":"Send WhatsApp Welcome","message":"Hi {{customer_name}}, welcome to {{company_name}}! Book your demo: {{booking_link}}"},
        {"id":"s3","type":"delay","label":"Wait 2 Days","delay_value":2,"delay_unit":"days"},
        {"id":"s4","type":"email","label":"Send Follow-up Email","subject":"Checking in — {{company_name}}","message":"Hi {{customer_name}}, just following up on your inquiry for {{product_name}}!"}
      ]'::jsonb, true),
      (v_cid, 'Stage Change Notification', 'stage_change', '{"stage_name":""}'::jsonb, '[
        {"id":"s1","type":"whatsapp","label":"Send Stage Update on WhatsApp","message":"Hi {{customer_name}}, your inquiry moved to {{stage_name}}! Call {{support_phone}} anytime."}
      ]'::jsonb, true),
      (v_cid, 'Incoming Message AI Reply', 'on_message', '{}'::jsonb, '[
        {"id":"s1","type":"ai_reply","label":"Generate & Send AI Reply","channel":"whatsapp"}
      ]'::jsonb, true);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
