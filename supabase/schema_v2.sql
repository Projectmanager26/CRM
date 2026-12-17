-- ============================================================
-- NEXORA CRM V2.0 — Complete Supabase PostgreSQL Schema
-- Safe to run on a fresh DB OR directly on top of V0.1.1!
-- Includes explicit anon/authenticated GRANTs to prevent permission errors.
-- ============================================================

-- 1. Pipelines
CREATE TABLE IF NOT EXISTS public.pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Pipeline Stages
CREATE TABLE IF NOT EXISTS public.pipeline_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  pipeline_id UUID NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INT NOT NULL,
  color TEXT DEFAULT '#6366f1'
);

-- 3. Leads
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE SET NULL,
  stage_id UUID REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  source TEXT DEFAULT 'Manual',
  deal_value NUMERIC(12, 2) DEFAULT 0,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  assigned_to TEXT DEFAULT 'Unassigned',
  notes TEXT,
  ai_mode TEXT DEFAULT 'hybrid' CHECK (ai_mode IN ('ai', 'hybrid', 'human')),
  custom_fields JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_mode TEXT DEFAULT 'hybrid';

-- 4. Lead Activity Timeline
CREATE TABLE IF NOT EXISTS public.lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'note',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Workspace Integrations & Dynamic Variables (V2)
CREATE TABLE IF NOT EXISTS public.workspace_settings (
  org_id TEXT PRIMARY KEY DEFAULT 'default_org',
  wp_phone_id TEXT DEFAULT '',
  wp_access_token TEXT DEFAULT '',
  wp_verify_token TEXT DEFAULT 'nexora_verify_123',
  wp_waba_id TEXT DEFAULT '',
  mail_provider TEXT DEFAULT 'gmail_smtp', -- 'gmail_smtp' | 'webhook'
  gmail_user TEXT DEFAULT '',
  gmail_app_password TEXT DEFAULT '',
  mail_from_name TEXT DEFAULT 'NEXORA Team',
  mail_webhook_url TEXT DEFAULT '',
  ai_provider TEXT DEFAULT 'gemini', -- 'gemini' | 'openai'
  ai_api_key TEXT DEFAULT '',
  ai_model TEXT DEFAULT 'gemini-2.5-flash',
  ai_business_name TEXT DEFAULT 'NEXORA Solutions',
  ai_knowledge_base TEXT DEFAULT 'We help businesses automate leads, WhatsApp messaging, Gmail follow-ups, and customer support.',
  ai_tone TEXT DEFAULT 'Professional, concise, and helpful',
  ai_auto_reply BOOLEAN DEFAULT true,
  n8n_webhook_url TEXT DEFAULT '',
  dynamic_variables JSONB DEFAULT '[
    {"key": "company_name", "value": "NEXORA Solutions", "label": "Company Name"},
    {"key": "support_phone", "value": "+91 98765 43210", "label": "Support Phone"},
    {"key": "website_url", "value": "https://nexoracrm.vercel.app", "label": "Website URL"},
    {"key": "booking_link", "value": "https://cal.com/nexora-demo", "label": "Demo Booking Link"}
  ]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. WhatsApp & Email Templates with Dynamic Variables (V2)
CREATE TABLE IF NOT EXISTS public.message_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  category TEXT DEFAULT 'General',
  name TEXT NOT NULL,
  waba_template_name TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Unified Omnichannel Messages (WhatsApp & Email) (V2)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  recipient TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  status TEXT DEFAULT 'sent',
  is_ai BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Customer Complaints & Support Tickets (V2)
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  ticket_code TEXT NOT NULL,
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  contact TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'Assigned', 'In Progress', 'Waiting', 'Resolved', 'Closed')),
  assigned_to TEXT DEFAULT 'Support Team',
  resolution_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- 9. Customer Feedback & CSAT (V2)
CREATE TABLE IF NOT EXISTS public.feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_leads_stage ON public.leads(stage_id);
CREATE INDEX IF NOT EXISTS idx_leads_created ON public.leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_lead ON public.lead_activities(lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_lead ON public.messages(lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status, created_at DESC);

-- Disable RLS & Grant Permissions for No-Auth V2 Mode
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE public.pipelines DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_stages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_activities DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks DISABLE ROW LEVEL SECURITY;

-- Seed default workspace settings
INSERT INTO public.workspace_settings (org_id)
VALUES ('default_org')
ON CONFLICT (org_id) DO NOTHING;

-- Seed default pipeline + leads if empty
DO $$
DECLARE
  v_pipeline_id UUID;
  v_stage_new UUID;
  v_stage_contacted UUID;
  v_stage_qualified UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.pipelines LIMIT 1) THEN
    INSERT INTO public.pipelines (name) VALUES ('Sales Pipeline') RETURNING id INTO v_pipeline_id;
    INSERT INTO public.pipeline_stages (pipeline_id, name, position, color) VALUES (v_pipeline_id, 'New Lead', 1, '#3b82f6') RETURNING id INTO v_stage_new;
    INSERT INTO public.pipeline_stages (pipeline_id, name, position, color) VALUES (v_pipeline_id, 'Contacted', 2, '#f59e0b') RETURNING id INTO v_stage_contacted;
    INSERT INTO public.pipeline_stages (pipeline_id, name, position, color) VALUES (v_pipeline_id, 'Qualified', 3, '#8b5cf6') RETURNING id INTO v_stage_qualified;
    INSERT INTO public.pipeline_stages (pipeline_id, name, position, color) VALUES (v_pipeline_id, 'Negotiation', 4, '#ec4899');
    INSERT INTO public.pipeline_stages (pipeline_id, name, position, color) VALUES (v_pipeline_id, 'Won', 5, '#10b981');

    INSERT INTO public.leads (pipeline_id, stage_id, name, phone, email, source, deal_value, priority, assigned_to, notes)
    VALUES
      (v_pipeline_id, v_stage_new, 'Rahul Sharma', '+919876543210', 'rahul@example.com', 'Website Form', 500000, 'High', 'Sales Team', 'Looking for 3 BHK property'),
      (v_pipeline_id, v_stage_contacted, 'Amit Patel', '+919825012345', 'amit@example.com', 'WhatsApp', 350000, 'Medium', 'Sales Team', 'Requested brochure on WhatsApp'),
      (v_pipeline_id, v_stage_qualified, 'Priya Shah', '+919898054321', 'priya@example.com', 'Referral', 750000, 'Urgent', 'Manager', 'Budget verified, ready for demo');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.message_templates LIMIT 1) THEN
    INSERT INTO public.message_templates (channel, category, name, waba_template_name, subject, body)
    VALUES
      ('whatsapp', 'Welcome', 'New Lead Welcome', 'welcome_lead', '', 'Hello {{customer_name}}, thank you for contacting {{company_name}}! Your Inquiry ID is {{lead_id}}. Book a quick call here: {{booking_link}}'),
      ('whatsapp', 'Follow-up', '24h Follow-up', 'lead_followup', '', 'Hi {{customer_name}}, following up on your inquiry (Stage: {{stage_name}}). Reply here or call {{support_phone}} if you need anything.'),
      ('whatsapp', 'Feedback', 'Post-Resolution CSAT', 'feedback_request', '', 'Hi {{customer_name}}, your support ticket has been resolved. Please rate your experience with {{company_name}}: {{feedback_link}}'),
      ('email', 'Welcome', 'Welcome Email', '', 'Thank you for contacting {{company_name}}', 'Hi {{customer_name}},\n\nThank you for reaching out to {{company_name}}. We have received your inquiry (ID: {{lead_id}}, Est. Value: {{deal_value}}).\n\nYou can schedule a demo anytime at {{booking_link}} or reply directly to this email.\n\nBest regards,\n{{assigned_to}}\n{{company_name}}'),
      ('email', 'Feedback', 'Customer Feedback Request', '', 'How did we do, {{customer_name}}?', 'Hello {{customer_name}},\n\nWe would love to hear your feedback on our support. It takes 15 seconds:\n{{feedback_link}}\n\nThank you,\n{{company_name}}');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
