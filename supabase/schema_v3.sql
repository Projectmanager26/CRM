-- ============================================================
-- NEXORA CRM V3.0 — Multi-Tenant Dynamic SaaS Schema
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- Uses nexora_* tables so it upgrades cleanly alongside V0.1/V2 without conflicts!
-- ============================================================

-- 1. Companies (Multi-Tenant Workspaces)
CREATE TABLE IF NOT EXISTS public.nexora_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  industry TEXT DEFAULT 'Universal',
  plan TEXT DEFAULT 'Pro',
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Users (Super Admin, Company Admin, Employee)
CREATE TABLE IF NOT EXISTS public.nexora_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, -- Stored for V3 rapid login; hash with bcrypt/Supabase Auth when scaling to public SaaS
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'company_admin', 'employee')),
  department TEXT DEFAULT 'Sales',
  designation TEXT DEFAULT 'Executive',
  skills TEXT DEFAULT '',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Products (Multiple Products per Company)
CREATE TABLE IF NOT EXISTS public.nexora_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  price NUMERIC(12, 2) DEFAULT 0,
  color TEXT DEFAULT '#6366f1',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Pipelines (Multiple Pipelines mapped to Products)
CREATE TABLE IF NOT EXISTS public.nexora_pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Pipeline Stages
CREATE TABLE IF NOT EXISTS public.nexora_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  pipeline_id UUID NOT NULL REFERENCES public.nexora_pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INT NOT NULL,
  color TEXT DEFAULT '#6366f1'
);

-- 6. Dynamic Form Builder (Multiple Forms per Product & Pipeline)
CREATE TABLE IF NOT EXISTS public.nexora_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL,
  pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT 'Fill in your details and our team will contact you shortly.',
  accent_color TEXT DEFAULT '#6366f1',
  submit_label TEXT DEFAULT 'Submit Inquiry',
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  submissions_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Separate Dynamic Lead Database (All Leads + Form-Driven Custom Fields)
CREATE TABLE IF NOT EXISTS public.nexora_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL,
  pipeline_id UUID REFERENCES public.nexora_pipelines(id) ON DELETE SET NULL,
  stage_id UUID REFERENCES public.nexora_stages(id) ON DELETE SET NULL,
  form_id UUID REFERENCES public.nexora_forms(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  source TEXT DEFAULT 'Manual',
  deal_value NUMERIC(12, 2) DEFAULT 0,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  assigned_type TEXT DEFAULT 'unassigned' CHECK (assigned_type IN ('unassigned', 'ai', 'employee')),
  assigned_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL,
  assigned_name TEXT DEFAULT 'Unassigned',
  ai_mode TEXT DEFAULT 'hybrid' CHECK (ai_mode IN ('ai', 'hybrid', 'human')),
  notes TEXT DEFAULT '',
  custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Dynamic AI & Employee Assignment Rules
CREATE TABLE IF NOT EXISTS public.nexora_assignment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  priority_order INT DEFAULT 1,
  product_id UUID REFERENCES public.nexora_products(id) ON DELETE SET NULL,
  min_deal_value NUMERIC(12, 2) DEFAULT 0,
  source_match TEXT DEFAULT '',
  strategy TEXT NOT NULL CHECK (strategy IN ('ai_agent', 'round_robin', 'least_loaded', 'specific_employee')),
  target_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Lead Activity Timeline
CREATE TABLE IF NOT EXISTS public.nexora_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.nexora_leads(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'note',
  content TEXT NOT NULL,
  created_by TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 10. Per-Company Dynamic Integration Settings & Custom Variables (100% DB-Driven)
CREATE TABLE IF NOT EXISTS public.nexora_settings (
  company_id UUID PRIMARY KEY REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  wp_phone_id TEXT DEFAULT '',
  wp_access_token TEXT DEFAULT '',
  wp_verify_token TEXT DEFAULT 'nexora_verify_123',
  wp_api_version TEXT DEFAULT 'v26.0',
  mail_provider TEXT DEFAULT 'gmail_smtp',
  gmail_user TEXT DEFAULT '',
  gmail_app_password TEXT DEFAULT '',
  mail_from_name TEXT DEFAULT 'NEXORA Team',
  mail_webhook_url TEXT DEFAULT '',
  ai_provider TEXT DEFAULT 'gemini',
  ai_api_key TEXT DEFAULT '',
  ai_model TEXT DEFAULT 'gemini-4-hydrogen',
  ai_business_name TEXT DEFAULT 'NEXORA Solutions',
  ai_knowledge_base TEXT DEFAULT 'We offer multi-product solutions with fast onboarding and dedicated support.',
  ai_tone TEXT DEFAULT 'Professional, modern, and concise',
  ai_auto_reply BOOLEAN DEFAULT true,
  n8n_webhook_url TEXT DEFAULT '',
  round_robin_index INT DEFAULT 0,
  dynamic_variables JSONB DEFAULT '[
    {"key": "company_name", "value": "NEXORA Realty & Tech", "label": "Company Name"},
    {"key": "support_phone", "value": "+91 98765 43210", "label": "Support Phone"},
    {"key": "booking_link", "value": "https://cal.com/nexora-demo", "label": "Booking Link"}
  ]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 11. WhatsApp & Email Templates
CREATE TABLE IF NOT EXISTS public.nexora_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  category TEXT DEFAULT 'General',
  name TEXT NOT NULL,
  waba_template_name TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 12. Omnichannel Messages
CREATE TABLE IF NOT EXISTS public.nexora_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  recipient TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  body TEXT NOT NULL,
  status TEXT DEFAULT 'sent',
  is_ai BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 13. Support Tickets & Complaints
CREATE TABLE IF NOT EXISTS public.nexora_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  contact TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'Assigned', 'In Progress', 'Waiting', 'Resolved', 'Closed')),
  assigned_user_id UUID REFERENCES public.nexora_users(id) ON DELETE SET NULL,
  assigned_name TEXT DEFAULT 'Support Team',
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- 14. Customer Feedback (CSAT)
CREATE TABLE IF NOT EXISTS public.nexora_feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.nexora_companies(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES public.nexora_tickets(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_nx_leads_company ON public.nexora_leads(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nx_leads_pipeline ON public.nexora_leads(pipeline_id, stage_id);
CREATE INDEX IF NOT EXISTS idx_nx_leads_assigned ON public.nexora_leads(assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_nx_messages_lead ON public.nexora_messages(lead_id, created_at ASC);

-- Grant full API access for publishable/anon key (role scoping enforced in app & ready for RLS later)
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

-- Seed Demo Multi-Tenant Data (1 Super Admin, 1 Company, 1 Company Admin, 2 Employees, 2 Products, 2 Pipelines, 2 Dynamic Forms, 2 Assignment Rules)
DO $$
DECLARE
  v_comp_id UUID;
  v_emp1_id UUID;
  v_emp2_id UUID;
  v_prod1_id UUID;
  v_prod2_id UUID;
  v_pipe1_id UUID;
  v_pipe2_id UUID;
  v_st1_new UUID;
  v_st1_qual UUID;
  v_st2_new UUID;
  v_form1_id UUID;
  v_form2_id UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.nexora_companies LIMIT 1) THEN
    INSERT INTO public.nexora_companies (name, industry, plan)
    VALUES ('NEXORA Demo Corp', 'Real Estate & SaaS', 'Enterprise')
    RETURNING id INTO v_comp_id;

    -- Users (Super Admin, Company Admin, 2 Employees)
    INSERT INTO public.nexora_users (company_id, name, email, password, role, department, designation)
    VALUES
      (NULL, 'Platform Super Admin', 'super@nexora.io', 'admin123', 'super_admin', 'Platform', 'Super Admin'),
      (v_comp_id, 'Pranav Patel', 'admin@nexora.io', 'admin123', 'company_admin', 'Management', 'Company Admin');

    INSERT INTO public.nexora_users (company_id, name, email, password, role, department, designation, skills)
    VALUES (v_comp_id, 'Aarav Mehta', 'aarav@nexora.io', 'emp123', 'employee', 'Sales', 'Senior Sales Executive', 'Real Estate, High-Ticket')
    RETURNING id INTO v_emp1_id;

    INSERT INTO public.nexora_users (company_id, name, email, password, role, department, designation, skills)
    VALUES (v_comp_id, 'Neha Desai', 'neha@nexora.io', 'emp123', 'employee', 'Sales', 'SaaS Specialist', 'SaaS, Demos, Onboarding')
    RETURNING id INTO v_emp2_id;

    -- Workspace Settings
    INSERT INTO public.nexora_settings (company_id, ai_business_name)
    VALUES (v_comp_id, 'NEXORA Demo Corp');

    -- Products
    INSERT INTO public.nexora_products (company_id, name, category, price, color, description)
    VALUES (v_comp_id, 'Skyline 3BHK Residences', 'Real Estate', 6500000, '#6366f1', 'Luxury 3 BHK apartments in Vadodara')
    RETURNING id INTO v_prod1_id;

    INSERT INTO public.nexora_products (company_id, name, category, price, color, description)
    VALUES (v_comp_id, 'Nexora Cloud SaaS', 'Software', 48000, '#06b6d4', 'Annual business automation subscription')
    RETURNING id INTO v_prod2_id;

    -- Pipelines
    INSERT INTO public.nexora_pipelines (company_id, product_id, name, description)
    VALUES (v_comp_id, v_prod1_id, 'Real Estate Sales Pipeline', 'Site visits to booking workflow')
    RETURNING id INTO v_pipe1_id;

    INSERT INTO public.nexora_pipelines (company_id, product_id, name, description)
    VALUES (v_comp_id, v_prod2_id, 'SaaS Demo Pipeline', 'Inbound demo to annual subscription')
    RETURNING id INTO v_pipe2_id;

    -- Stages for Pipeline 1
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe1_id, 'New Inquiry', 1, '#3b82f6') RETURNING id INTO v_st1_new;
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe1_id, 'Site Visit Scheduled', 2, '#f59e0b');
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe1_id, 'Budget Verified', 3, '#8b5cf6') RETURNING id INTO v_st1_qual;
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe1_id, 'Negotiation', 4, '#ec4899');
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe1_id, 'Booked / Won', 5, '#10b981');

    -- Stages for Pipeline 2
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe2_id, 'New Signup', 1, '#06b6d4') RETURNING id INTO v_st2_new;
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe2_id, 'AI Qualified', 2, '#8b5cf6');
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe2_id, 'Live Demo', 3, '#f59e0b');
    INSERT INTO public.nexora_stages (company_id, pipeline_id, name, position, color) VALUES (v_comp_id, v_pipe2_id, 'Subscribed', 4, '#10b981');

    -- Dynamic Forms (1 per Product)
    INSERT INTO public.nexora_forms (company_id, product_id, pipeline_id, name, description, accent_color, submit_label, fields, submissions_count)
    VALUES (
      v_comp_id, v_prod1_id, v_pipe1_id,
      'Property Site Visit Form',
      'Book a private tour of Skyline 3BHK Residences.',
      '#6366f1',
      'Book Site Visit',
      '[
        {"key": "bhk_type", "label": "Preferred Configuration", "type": "select", "placeholder": "Select BHK", "options": "2 BHK, 3 BHK, 4 BHK Penthouse", "required": true},
        {"key": "preferred_area", "label": "Preferred Location", "type": "text", "placeholder": "e.g. Alkapuri, Gotri, Waghodia", "required": true},
        {"key": "visit_date", "label": "Preferred Visit Date", "type": "date", "placeholder": "", "required": false}
      ]'::jsonb,
      2
    ) RETURNING id INTO v_form1_id;

    INSERT INTO public.nexora_forms (company_id, product_id, pipeline_id, name, description, accent_color, submit_label, fields, submissions_count)
    VALUES (
      v_comp_id, v_prod2_id, v_pipe2_id,
      'SaaS Enterprise Demo Form',
      'Request a personalized walkthrough of Nexora Cloud.',
      '#06b6d4',
      'Request Live Demo',
      '[
        {"key": "company_size", "label": "Team Size", "type": "select", "placeholder": "Select size", "options": "1-10, 11-50, 51-200, 200+", "required": true},
        {"key": "current_crm", "label": "Current Tool / CRM", "type": "text", "placeholder": "e.g. Excel, Zoho, HubSpot", "required": false},
        {"key": "use_case", "label": "Primary Goal", "type": "textarea", "placeholder": "WhatsApp automation, lead tracking...", "required": false}
      ]'::jsonb,
      1
    ) RETURNING id INTO v_form2_id;

    -- Assignment Rules
    INSERT INTO public.nexora_assignment_rules (company_id, name, priority_order, product_id, min_deal_value, strategy, target_user_id)
    VALUES
      (v_comp_id, 'High-Value Property -> Senior Exec', 1, v_prod1_id, 5000000, 'specific_employee', v_emp1_id),
      (v_comp_id, 'SaaS Inquiries -> AI Agent First', 2, v_prod2_id, 0, 'ai_agent', NULL),
      (v_comp_id, 'Default Fallback -> Round Robin', 3, NULL, 0, 'round_robin', NULL);

    -- Sample Leads in Separate Lead DB (with dynamic custom_fields!)
    INSERT INTO public.nexora_leads (company_id, product_id, pipeline_id, stage_id, form_id, name, phone, email, source, deal_value, priority, assigned_type, assigned_user_id, assigned_name, ai_mode, custom_fields)
    VALUES
      (v_comp_id, v_prod1_id, v_pipe1_id, v_st1_new, v_form1_id, 'Rahul Sharma', '+919876543210', 'rahul@example.com', 'Property Site Visit Form', 6500000, 'High', 'employee', v_emp1_id, 'Aarav Mehta', 'hybrid', '{"bhk_type":"3 BHK","preferred_area":"Gotri","visit_date":"2026-12-22"}'::jsonb),
      (v_comp_id, v_prod1_id, v_pipe1_id, v_st1_qual, v_form1_id, 'Priya Shah', '+919898054321', 'priya@example.com', 'Property Site Visit Form', 8200000, 'Urgent', 'employee', v_emp1_id, 'Aarav Mehta', 'human', '{"bhk_type":"4 BHK Penthouse","preferred_area":"Alkapuri","visit_date":"2026-12-24"}'::jsonb),
      (v_comp_id, v_prod2_id, v_pipe2_id, v_st2_new, v_form2_id, 'Vikram Joshi', '+919825099887', 'vikram@techcorp.in', 'SaaS Enterprise Demo Form', 48000, 'Medium', 'ai', NULL, 'AI Agent', 'ai', '{"company_size":"11-50","current_crm":"Excel","use_case":"WhatsApp AI auto-reply"}'::jsonb);

    -- Templates
    INSERT INTO public.nexora_templates (company_id, channel, category, name, waba_template_name, subject, body)
    VALUES
      (v_comp_id, 'whatsapp', 'Welcome', 'Product Inquiry Welcome', 'welcome_lead', '', 'Hello {{customer_name}}, thanks for your interest in {{product_name}} at {{company_name}}! Book a quick call: {{booking_link}}'),
      (v_comp_id, 'email', 'Welcome', 'Personalized Follow-up', '', 'Regarding {{product_name}} — {{company_name}}', 'Hi {{customer_name}},\n\nThank you for reaching out about {{product_name}} (Stage: {{stage_name}}).\n\nLet us know a good time to connect or book directly: {{booking_link}}\n\nBest,\n{{assigned_to}}');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
