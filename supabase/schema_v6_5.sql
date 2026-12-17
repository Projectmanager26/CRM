-- ============================================================
-- NexusCRM V6.5 Complete Non-Destructive Schema
-- Safe to run on existing V5.2 / V6.0 databases
-- ============================================================

CREATE TABLE IF NOT EXISTS public.nexora_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  industry TEXT DEFAULT 'Technology',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID UNIQUE NOT NULL,
  wp_provider TEXT DEFAULT 'evolution_api',
  wp_phone_id TEXT,
  wp_access_token TEXT,
  wp_api_version TEXT DEFAULT 'v26.0',
  wp_verify_token TEXT DEFAULT 'nexora_verify_123',
  evo_api_url TEXT,
  evo_instance_name TEXT DEFAULT 'nexus',
  evo_api_key TEXT,
  mail_provider TEXT DEFAULT 'gmail_smtp',
  mail_from_name TEXT DEFAULT 'NexusCRM Team',
  gmail_user TEXT,
  gmail_app_password TEXT,
  mail_webhook_url TEXT,
  ai_provider TEXT DEFAULT 'gemini',
  ai_model TEXT DEFAULT 'gemini-3.5-flash-lite',
  ai_api_key TEXT,
  ai_business_name TEXT DEFAULT 'NexusCRM',
  ai_tone TEXT DEFAULT 'Helpful, natural, and concise',
  ai_knowledge_base TEXT,
  n8n_webhook_url TEXT,
  dynamic_variables JSONB DEFAULT '[]'::jsonb,
  round_robin_index INT DEFAULT 0,
  auto_create_lead_on_wa BOOLEAN DEFAULT false,
  currency TEXT DEFAULT 'INR',
  timezone TEXT DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel_type TEXT NOT NULL, -- 'whatsapp' | 'email'
  provider TEXT NOT NULL,     -- 'evolution_api' | 'meta_cloud' | 'gmail_smtp' | 'webhook'
  label TEXT NOT NULL,
  is_default BOOLEAN DEFAULT false,
  active BOOLEAN DEFAULT true,
  config JSONB DEFAULT '{}'::jsonb,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  price NUMERIC DEFAULT 0,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#6366f1',
  position INT DEFAULT 0,
  probability INT DEFAULT 25
);

CREATE TABLE IF NOT EXISTS public.nexora_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  product_id UUID,
  pipeline_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  submit_label TEXT DEFAULT 'Submit Inquiry',
  fields JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  product_id UUID,
  pipeline_id UUID,
  stage_id UUID,
  form_id UUID,
  name TEXT NOT NULL,
  phone TEXT,
  remote_jid TEXT,
  email TEXT,
  deal_value NUMERIC DEFAULT 0,
  priority TEXT DEFAULT 'Medium',
  source TEXT DEFAULT 'Manual',
  assigned_type TEXT DEFAULT 'ai',
  assigned_user_id UUID,
  assigned_name TEXT DEFAULT 'AI Agent',
  ai_mode TEXT DEFAULT 'hybrid',
  lead_score INT DEFAULT 55,
  custom_fields JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Phase 2: Lead Gatekeeping Queue
CREATE TABLE IF NOT EXISTS public.nexora_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  channel_id UUID,
  channel_label TEXT,
  contact_name TEXT,
  phone TEXT,
  remote_jid TEXT,
  email TEXT,
  last_message TEXT,
  status TEXT DEFAULT 'open', -- 'open' | 'converted' | 'dismissed'
  converted_lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  unread_count INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE CASCADE,
  inquiry_id UUID REFERENCES public.nexora_inquiries(id) ON DELETE CASCADE,
  channel TEXT DEFAULT 'whatsapp',
  channel_id UUID,
  channel_label TEXT,
  direction TEXT DEFAULT 'outbound',
  recipient TEXT,
  remote_jid TEXT,
  subject TEXT,
  thread_id TEXT,
  body TEXT,
  status TEXT DEFAULT 'sent',
  is_ai BOOLEAN DEFAULT false,
  external_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  subject TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  trigger_type TEXT DEFAULT 'new_lead',
  trigger_config JSONB DEFAULT '{}'::jsonb,
  steps JSONB DEFAULT '[]'::jsonb,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_workflow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  workflow_id UUID,
  lead_id UUID,
  lead_name TEXT,
  workflow_name TEXT,
  current_step INT DEFAULT 0,
  status TEXT DEFAULT 'waiting',
  next_run_at TIMESTAMPTZ,
  logs JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  department TEXT DEFAULT 'Sales',
  skills TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_assignment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  product_id UUID,
  min_deal_value NUMERIC DEFAULT 0,
  strategy TEXT DEFAULT 'round_robin',
  target_user_id UUID,
  priority_order INT DEFAULT 1,
  active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.nexora_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  customer_name TEXT NOT NULL,
  contact TEXT,
  category TEXT DEFAULT 'General',
  priority TEXT DEFAULT 'Medium',
  description TEXT,
  status TEXT DEFAULT 'Open',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  ticket_id UUID,
  lead_id UUID,
  customer_name TEXT,
  rating INT DEFAULT 5,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  lead_id UUID,
  type TEXT DEFAULT 'note',
  description TEXT,
  actor TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  icon TEXT DEFAULT 'fa-bell',
  color TEXT DEFAULT '#6366f1',
  text TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  source TEXT NOT NULL,
  event_type TEXT,
  status TEXT DEFAULT 'ok',
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Productivity Suite Tables
CREATE TABLE IF NOT EXISTS public.nexora_meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  title TEXT NOT NULL,
  contact_name TEXT,
  meeting_date DATE NOT NULL,
  meeting_time TEXT DEFAULT '10:00',
  meeting_type TEXT DEFAULT 'Demo',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  doc_type TEXT DEFAULT 'Proposal',
  file_url TEXT,
  file_size TEXT DEFAULT '1.0 MB',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nexora_team_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  room TEXT DEFAULT '#general',
  author TEXT DEFAULT 'Pranav',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Phase 3 ready: Multi-Product AI Brains
CREATE TABLE IF NOT EXISTS public.nexora_ai_brains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  product_id UUID,
  name TEXT NOT NULL,
  provider TEXT DEFAULT 'gemini',
  model TEXT DEFAULT 'gemini-3.5-flash-lite',
  system_prompt TEXT,
  knowledge_base TEXT,
  is_default BOOLEAN DEFAULT false,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Safe ALTERs for existing tables
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS auto_create_lead_on_wa BOOLEAN DEFAULT false;
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Asia/Kolkata';
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS remote_jid TEXT;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS lead_score INT DEFAULT 55;
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.nexora_inquiries(id) ON DELETE CASCADE;
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS remote_jid TEXT;
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS thread_id TEXT;
ALTER TABLE public.nexora_templates ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General';
ALTER TABLE public.nexora_stages ADD COLUMN IF NOT EXISTS probability INT DEFAULT 25;

-- Disable RLS for active testing (lock down in Security phase)
ALTER TABLE public.nexora_companies DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_channels DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_pipelines DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_stages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_forms DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_inquiries DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_workflows DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_workflow_runs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_assignment_rules DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_feedback DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_activities DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_webhook_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_meetings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_documents DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_team_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_ai_brains DISABLE ROW LEVEL SECURITY;
