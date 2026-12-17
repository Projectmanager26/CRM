-- ============================================================
-- NexusCRM V6.0 — Complete Idempotent Schema & V5.2 Migration
-- Safe to run on both fresh databases and existing V5.2 DBs.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Core tables (created if missing on fresh DB)
CREATE TABLE IF NOT EXISTS nexora_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  industry TEXT DEFAULT 'Universal',
  plan TEXT DEFAULT 'Pro',
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password TEXT DEFAULT '1234',
  role TEXT DEFAULT 'employee',
  department TEXT DEFAULT 'Sales',
  skills TEXT DEFAULT '',
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  price NUMERIC DEFAULT 0,
  color TEXT DEFAULT '#6366f1',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES nexora_products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  pipeline_id UUID NOT NULL REFERENCES nexora_pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER DEFAULT 1,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES nexora_products(id) ON DELETE SET NULL,
  pipeline_id UUID REFERENCES nexora_pipelines(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  accent_color TEXT DEFAULT '#6366f1',
  submit_label TEXT DEFAULT 'Submit',
  submissions_count INTEGER DEFAULT 0,
  fields JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_assignment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  priority_order INTEGER DEFAULT 1,
  product_id UUID REFERENCES nexora_products(id) ON DELETE SET NULL,
  min_deal_value NUMERIC DEFAULT 0,
  source_match TEXT DEFAULT '',
  strategy TEXT DEFAULT 'ai_agent',
  target_user_id UUID REFERENCES nexora_users(id) ON DELETE SET NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES nexora_products(id) ON DELETE SET NULL,
  pipeline_id UUID REFERENCES nexora_pipelines(id) ON DELETE SET NULL,
  stage_id UUID REFERENCES nexora_stages(id) ON DELETE SET NULL,
  form_id UUID REFERENCES nexora_forms(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  source TEXT DEFAULT 'Manual',
  deal_value NUMERIC DEFAULT 0,
  priority TEXT DEFAULT 'Medium',
  assigned_type TEXT DEFAULT 'unassigned',
  assigned_user_id UUID REFERENCES nexora_users(id) ON DELETE SET NULL,
  assigned_name TEXT DEFAULT 'Unassigned',
  ai_mode TEXT DEFAULT 'hybrid',
  notes TEXT DEFAULT '',
  custom_fields JSONB DEFAULT '{}'::jsonb,
  lead_score INTEGER DEFAULT 50,
  probability INTEGER DEFAULT 25,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE nexora_leads
  ADD COLUMN IF NOT EXISTS lead_score INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS probability INTEGER DEFAULT 25;

CREATE TABLE IF NOT EXISTS nexora_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'note',
  content TEXT NOT NULL,
  created_by TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_settings (
  company_id UUID PRIMARY KEY REFERENCES nexora_companies(id) ON DELETE CASCADE,
  wp_provider TEXT DEFAULT 'meta_cloud',
  evo_api_url TEXT DEFAULT '',
  evo_api_key TEXT DEFAULT '',
  evo_instance_name TEXT DEFAULT 'nexus',
  wp_phone_id TEXT DEFAULT '',
  wp_access_token TEXT DEFAULT '',
  wp_verify_token TEXT DEFAULT 'nexora_verify_123',
  wp_api_version TEXT DEFAULT 'v26.0',
  mail_provider TEXT DEFAULT 'gmail_smtp',
  gmail_user TEXT DEFAULT '',
  gmail_app_password TEXT DEFAULT '',
  mail_from_name TEXT DEFAULT 'NexusCRM Team',
  mail_webhook_url TEXT DEFAULT '',
  ai_provider TEXT DEFAULT 'gemini',
  ai_api_key TEXT DEFAULT '',
  ai_model TEXT DEFAULT 'gemini-4-hydrogen',
  ai_business_name TEXT DEFAULT 'NexusCRM Workspace',
  ai_knowledge_base TEXT DEFAULT '',
  ai_tone TEXT DEFAULT 'Professional, modern, and concise',
  ai_auto_reply BOOLEAN DEFAULT TRUE,
  n8n_webhook_url TEXT DEFAULT '',
  round_robin_index INTEGER DEFAULT 0,
  dynamic_variables JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE nexora_settings
  ADD COLUMN IF NOT EXISTS wp_provider TEXT DEFAULT 'meta_cloud',
  ADD COLUMN IF NOT EXISTS evo_api_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS evo_api_key TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS evo_instance_name TEXT DEFAULT 'nexus';

CREATE TABLE IF NOT EXISTS nexora_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  channel TEXT DEFAULT 'whatsapp',
  category TEXT DEFAULT 'General',
  name TEXT NOT NULL,
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEW V6: Multi-Account WhatsApp & Email Channels
CREATE TABLE IF NOT EXISTS nexora_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('whatsapp', 'email')),
  provider TEXT NOT NULL, -- 'evolution_api', 'meta_cloud', 'gmail_smtp', 'webhook'
  label TEXT NOT NULL,
  is_default BOOLEAN DEFAULT FALSE,
  active BOOLEAN DEFAULT TRUE,
  config JSONB DEFAULT '{}'::jsonb,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  channel_id UUID REFERENCES nexora_channels(id) ON DELETE SET NULL,
  channel_label TEXT DEFAULT '',
  direction TEXT DEFAULT 'outbound',
  recipient TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  status TEXT DEFAULT 'sent',
  is_ai BOOLEAN DEFAULT FALSE,
  external_id TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE nexora_messages
  ADD COLUMN IF NOT EXISTS channel_id UUID REFERENCES nexora_channels(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS channel_label TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS external_id TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_nexora_messages_ext ON nexora_messages(company_id, external_id) WHERE external_id <> '';

CREATE TABLE IF NOT EXISTS nexora_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  contact TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Open',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES nexora_tickets(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER DEFAULT 5,
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  trigger_config JSONB DEFAULT '{}'::jsonb,
  steps JSONB DEFAULT '[]'::jsonb,
  active BOOLEAN DEFAULT TRUE,
  runs_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_workflow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  workflow_id UUID REFERENCES nexora_workflows(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE SET NULL,
  lead_name TEXT DEFAULT '',
  workflow_name TEXT DEFAULT '',
  current_step INTEGER DEFAULT 0,
  status TEXT DEFAULT 'waiting',
  next_run_at TIMESTAMPTZ DEFAULT NOW(),
  logs JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEW V6: Calendar & Meetings
CREATE TABLE IF NOT EXISTS nexora_meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  with_name TEXT DEFAULT '',
  meeting_date DATE NOT NULL,
  meeting_time TEXT DEFAULT '10:00',
  meeting_type TEXT DEFAULT 'Demo',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEW V6: Documents Vault
CREATE TABLE IF NOT EXISTS nexora_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES nexora_leads(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  doc_type TEXT DEFAULT 'Contract',
  file_size TEXT DEFAULT '0 KB',
  file_url TEXT DEFAULT '',
  uploaded_by TEXT DEFAULT 'Admin',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEW V6: Team Chat
CREATE TABLE IF NOT EXISTS nexora_chat_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nexora_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES nexora_chat_rooms(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_av TEXT DEFAULT 'NX',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEW V6: Notifications
CREATE TABLE IF NOT EXISTS nexora_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES nexora_companies(id) ON DELETE CASCADE,
  icon TEXT DEFAULT 'fa-bell',
  color TEXT DEFAULT '#6366f1',
  text TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Auto-Migrate Existing V5.2 Settings into nexora_channels
-- ============================================================
INSERT INTO nexora_channels (company_id, channel_type, provider, label, is_default, active, config)
SELECT
  s.company_id,
  'whatsapp',
  COALESCE(NULLIF(s.wp_provider, ''), 'evolution_api'),
  CASE WHEN s.wp_provider = 'evolution_api' THEN 'Personal WhatsApp (' || COALESCE(NULLIF(s.evo_instance_name, ''), 'nexus') || ')' ELSE 'Business WhatsApp (Meta)' END,
  TRUE,
  TRUE,
  jsonb_build_object(
    'evo_api_url', COALESCE(s.evo_api_url, ''),
    'evo_instance_name', COALESCE(s.evo_instance_name, 'nexus'),
    'evo_api_key', COALESCE(s.evo_api_key, ''),
    'wp_phone_id', COALESCE(s.wp_phone_id, ''),
    'wp_access_token', COALESCE(s.wp_access_token, ''),
    'wp_api_version', COALESCE(NULLIF(s.wp_api_version, ''), 'v26.0'),
    'wp_verify_token', COALESCE(NULLIF(s.wp_verify_token, ''), 'nexora_verify_123')
  )
FROM nexora_settings s
WHERE (COALESCE(s.evo_api_url, '') <> '' OR COALESCE(s.wp_phone_id, '') <> '')
  AND NOT EXISTS (
    SELECT 1 FROM nexora_channels c WHERE c.company_id = s.company_id AND c.channel_type = 'whatsapp'
  );

INSERT INTO nexora_channels (company_id, channel_type, provider, label, is_default, active, config)
SELECT
  s.company_id,
  'email',
  COALESCE(NULLIF(s.mail_provider, ''), 'gmail_smtp'),
  COALESCE(NULLIF(s.gmail_user, ''), 'Primary Email'),
  TRUE,
  TRUE,
  jsonb_build_object(
    'gmail_user', COALESCE(s.gmail_user, ''),
    'gmail_app_password', COALESCE(s.gmail_app_password, ''),
    'mail_from_name', COALESCE(s.mail_from_name, 'NexusCRM Team'),
    'mail_webhook_url', COALESCE(s.mail_webhook_url, '')
  )
FROM nexora_settings s
WHERE (COALESCE(s.gmail_user, '') <> '' OR COALESCE(s.mail_webhook_url, '') <> '')
  AND NOT EXISTS (
    SELECT 1 FROM nexora_channels c WHERE c.company_id = s.company_id AND c.channel_type = 'email'
  );

-- Seed default Team Chat rooms for every existing workspace
INSERT INTO nexora_chat_rooms (company_id, name)
SELECT c.id, r.name
FROM nexora_companies c
CROSS JOIN (VALUES ('#general'), ('#deals'), ('#support'), ('#random')) AS r(name)
WHERE NOT EXISTS (
  SELECT 1 FROM nexora_chat_rooms cr WHERE cr.company_id = c.id AND cr.name = r.name
);
