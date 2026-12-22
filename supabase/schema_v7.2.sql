-- NexusCRM V7.2 Non-Destructive Schema Upgrade
-- Includes: Blocked Contacts, Hidden Threads, Product Descriptions, Form Submissions, Pipeline Workflows, & Full Permissions

CREATE TABLE IF NOT EXISTS public.nexora_blocked_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp', -- 'whatsapp' | 'email'
  contact_value TEXT NOT NULL,              -- normalized phone digits or lowercase email
  reason TEXT DEFAULT 'Blocked by user',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  form_id UUID REFERENCES public.nexora_forms(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Product description for AI default product awareness
ALTER TABLE public.nexora_products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';

-- Hide / Archive flags on leads & inquiries
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false;
ALTER TABLE public.nexora_inquiries ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false;

-- Form Builder settings & pipeline/stage targeting
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS stage_id UUID;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft';
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;

-- Workflow pipeline targeting
ALTER TABLE public.nexora_workflows ADD COLUMN IF NOT EXISTS pipeline_id UUID;

-- Disable RLS & Grant Permissions so API & Frontend work cleanly with sb_secret_ / sb_publishable_ keys
ALTER TABLE public.nexora_blocked_contacts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_form_submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_inquiries DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_forms DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_pipelines DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_stages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_workflows DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

CREATE INDEX IF NOT EXISTS idx_blocked_company_val ON public.nexora_blocked_contacts(company_id, channel, contact_value);
CREATE INDEX IF NOT EXISTS idx_form_subs_form ON public.nexora_form_submissions(form_id, created_at DESC);
