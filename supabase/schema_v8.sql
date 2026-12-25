-- NexusCRM V8.0 Non-Destructive Schema Upgrade
-- Product-Centric Dependency Chain: Product -> Pipeline -> Form -> Template -> Assignment -> Workflow
-- Note: RLS is disabled to match the existing single-workspace no-auth V7.2 client model.
-- Enable RLS + Supabase Auth policies before deploying to multi-tenant production.

-- 1. Products
ALTER TABLE public.nexora_products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
ALTER TABLE public.nexora_products ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';

-- 2. Pipelines & Stages (open | won | lost stage classification)
ALTER TABLE public.nexora_pipelines ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.nexora_products(id) ON DELETE RESTRICT;
ALTER TABLE public.nexora_stages ADD COLUMN IF NOT EXISTS stage_type TEXT DEFAULT 'open';

-- 3. Leads / Deals
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS company TEXT DEFAULT '';
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS country TEXT DEFAULT '';
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS due_date TIMESTAMPTZ;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS owner_id UUID;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS product_name TEXT DEFAULT '';
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false;

-- 4. Forms
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS pipeline_id UUID;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS stage_id UUID;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft';
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;

-- 5. Templates (rich WABA + Email + named variable definitions)
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS header JSONB DEFAULT '{"type":"none","text":"","mediaUrl":""}'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS footer TEXT DEFAULT '';
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS buttons JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS list_message JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS carousel JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS variables JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS preheader TEXT DEFAULT '';
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS from_name TEXT DEFAULT '';

-- 6. Workflows (product-scoped graph_data: { nodes, edges })
ALTER TABLE public.nexora_workflows ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE public.nexora_workflows ADD COLUMN IF NOT EXISTS pipeline_id UUID;
ALTER TABLE public.nexora_workflows ADD COLUMN IF NOT EXISTS graph_data JSONB DEFAULT '{"nodes":[],"edges":[]}'::jsonb;

-- 7. Users & Settings
ALTER TABLE public.nexora_users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'Sales Rep';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Asia/Kolkata';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en-US';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'light';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS accent TEXT DEFAULT '#6366f1';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS notifications JSONB DEFAULT '{"email":true,"whatsapp":true,"deals":true,"digest":false}'::jsonb;
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS integrations JSONB DEFAULT '{}'::jsonb;

-- 8. New & Upgraded V8 Tables
CREATE TABLE IF NOT EXISTS public.nexora_assignment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  active BOOLEAN DEFAULT true,
  priority INT DEFAULT 1,
  rule_type TEXT NOT NULL DEFAULT 'round_robin',
  pointer INT DEFAULT 0,
  config JSONB DEFAULT '{}'::jsonb,
  conditions JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Upgrade existing V6 nexora_assignment_rules table non-destructively
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE CASCADE;
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS priority INT DEFAULT 1;
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS rule_type TEXT DEFAULT 'round_robin';
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS pointer INT DEFAULT 0;
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.nexora_assignment_rules ADD COLUMN IF NOT EXISTS conditions JSONB DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.nexora_assignment_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  pipeline_id UUID,
  deal_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  deal_title TEXT,
  rule_id UUID REFERENCES public.nexora_assignment_rules(id) ON DELETE SET NULL,
  rule_name TEXT,
  rule_type TEXT,
  user_id UUID,
  user_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_waba_numbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  label TEXT NOT NULL,
  phone TEXT NOT NULL,
  waba_id TEXT DEFAULT '',
  quality TEXT DEFAULT 'HIGH',
  status TEXT DEFAULT 'PENDING',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  template_id UUID REFERENCES public.nexora_templates(id) ON DELETE SET NULL,
  audience TEXT DEFAULT 'All contacts',
  status TEXT DEFAULT 'SCHEDULED',
  sent INT DEFAULT 0,
  delivered INT DEFAULT 0,
  read_count INT DEFAULT 0,
  failed INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  subject TEXT DEFAULT '',
  audience TEXT DEFAULT 'All contacts',
  status TEXT DEFAULT 'DRAFT',
  sent INT DEFAULT 0,
  opened INT DEFAULT 0,
  clicked INT DEFAULT 0,
  bounced INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_custom_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  entity TEXT NOT NULL DEFAULT 'contact',
  label TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'text',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  label TEXT NOT NULL,
  key_masked TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_used TIMESTAMPTZ DEFAULT now()
);

-- 9. Indexes for product-centric lookups & foreign keys
CREATE INDEX IF NOT EXISTS idx_pipelines_company_product ON public.nexora_pipelines(company_id, product_id);
CREATE INDEX IF NOT EXISTS idx_forms_company_product ON public.nexora_forms(company_id, product_id);
CREATE INDEX IF NOT EXISTS idx_templates_company_product ON public.nexora_templates(company_id, product_id);
CREATE INDEX IF NOT EXISTS idx_workflows_company_product ON public.nexora_workflows(company_id, product_id);
CREATE INDEX IF NOT EXISTS idx_leads_company_pipeline_stage ON public.nexora_leads(company_id, pipeline_id, stage_id);
CREATE INDEX IF NOT EXISTS idx_assign_rules_pipeline ON public.nexora_assignment_rules(pipeline_id, active, priority);
CREATE INDEX IF NOT EXISTS idx_assign_log_company ON public.nexora_assignment_log(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_waba_numbers_company ON public.nexora_waba_numbers(company_id);
CREATE INDEX IF NOT EXISTS idx_broadcasts_company ON public.nexora_broadcasts(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_company ON public.nexora_campaigns(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_custom_fields_company ON public.nexora_custom_fields(company_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_company ON public.nexora_api_keys(company_id);

-- 10. Permissions (match V7.2 single-workspace setup)
ALTER TABLE public.nexora_assignment_rules DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_assignment_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_waba_numbers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_broadcasts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_campaigns DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_custom_fields DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_api_keys DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_assignment_rules TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_assignment_log TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_waba_numbers TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_broadcasts TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_campaigns TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_custom_fields TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_api_keys TO anon, authenticated, service_role;
