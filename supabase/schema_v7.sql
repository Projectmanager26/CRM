-- NexusCRM V7.0 Non-Destructive Schema Upgrade (WABA + Mail + FlowForge)
CREATE TABLE IF NOT EXISTS public.nexora_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  channel_id UUID,
  channel_label TEXT,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  last_message TEXT,
  status TEXT DEFAULT 'open',
  converted_lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  unread_count INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- WABA Settings additions
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS wp_waba_id TEXT;
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS wp_app_secret TEXT;
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS auto_create_lead_on_wa BOOLEAN DEFAULT false;

-- WABA Template Approval fields
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS meta_template_id TEXT;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS meta_template_name TEXT;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS meta_category TEXT DEFAULT 'UTILITY';
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS meta_language TEXT DEFAULT 'en_US';
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'DRAFT';
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS param_map JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- 24-hour WABA window & opt-in tracking on leads
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS last_inbound_wa_at TIMESTAMPTZ;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS wa_opt_in BOOLEAN DEFAULT true;

-- Messages inquiry link
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.nexora_inquiries(id) ON DELETE CASCADE;

-- FlowForge graph storage on workflows
ALTER TABLE public.nexora_workflows ADD COLUMN IF NOT EXISTS graph_data JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.nexora_inquiries DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_inquiries_company_status ON public.nexora_inquiries(company_id, status);
CREATE INDEX IF NOT EXISTS idx_templates_meta_name ON public.nexora_templates(company_id, meta_template_name);

ALTER TABLE public.nexora_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_leads DISABLE ROW LEVEL SECURITY;
