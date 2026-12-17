-- ============================================================
-- NEXORA CRM V0.1.1 — Supabase PostgreSQL Schema (No Auth Mode)
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- 1. Pipelines
CREATE TABLE IF NOT EXISTS pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Pipeline Stages
CREATE TABLE IF NOT EXISTS pipeline_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  pipeline_id UUID NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INT NOT NULL,
  color TEXT DEFAULT '#6366f1'
);

-- 3. Leads
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  pipeline_id UUID REFERENCES pipelines(id) ON DELETE SET NULL,
  stage_id UUID REFERENCES pipeline_stages(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  source TEXT DEFAULT 'Manual',
  deal_value NUMERIC(12, 2) DEFAULT 0,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  assigned_to TEXT DEFAULT 'Unassigned',
  notes TEXT,
  custom_fields JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Lead Activity Timeline
CREATE TABLE IF NOT EXISTS lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT NOT NULL DEFAULT 'default_org',
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'note', -- 'note', 'stage_change', 'whatsapp', 'email', 'call'
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for fast queries & low DB load
CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage_id);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_lead ON lead_activities(lead_id, created_at DESC);

-- Disable RLS for V0.1 testing (enable RLS + Supabase Auth in Phase 2)
ALTER TABLE pipelines DISABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_stages DISABLE ROW LEVEL SECURITY;
ALTER TABLE leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE lead_activities DISABLE ROW LEVEL SECURITY;

-- Seed Default Pipeline, 5 Stages & 3 Sample Leads (only if empty)
DO $$
DECLARE
  v_pipeline_id UUID;
  v_stage_new UUID;
  v_stage_contacted UUID;
  v_stage_qualified UUID;
  v_stage_negotiation UUID;
  v_stage_won UUID;
  v_lead_1 UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pipelines LIMIT 1) THEN
    INSERT INTO pipelines (name) VALUES ('Sales Pipeline') RETURNING id INTO v_pipeline_id;

    INSERT INTO pipeline_stages (pipeline_id, name, position, color)
    VALUES (v_pipeline_id, 'New Lead', 1, '#3b82f6') RETURNING id INTO v_stage_new;

    INSERT INTO pipeline_stages (pipeline_id, name, position, color)
    VALUES (v_pipeline_id, 'Contacted', 2, '#f59e0b') RETURNING id INTO v_stage_contacted;

    INSERT INTO pipeline_stages (pipeline_id, name, position, color)
    VALUES (v_pipeline_id, 'Qualified', 3, '#8b5cf6') RETURNING id INTO v_stage_qualified;

    INSERT INTO pipeline_stages (pipeline_id, name, position, color)
    VALUES (v_pipeline_id, 'Negotiation', 4, '#ec4899') RETURNING id INTO v_stage_negotiation;

    INSERT INTO pipeline_stages (pipeline_id, name, position, color)
    VALUES (v_pipeline_id, 'Won', 5, '#10b981') RETURNING id INTO v_stage_won;

    INSERT INTO leads (pipeline_id, stage_id, name, phone, email, source, deal_value, priority, assigned_to, notes)
    VALUES
      (v_pipeline_id, v_stage_new, 'Rahul Sharma', '+919876543210', 'rahul@example.com', 'Website Form', 500000, 'High', 'Sales Team', 'Looking for 3 BHK property in Vadodara')
      RETURNING id INTO v_lead_1;

    INSERT INTO leads (pipeline_id, stage_id, name, phone, email, source, deal_value, priority, assigned_to, notes)
    VALUES
      (v_pipeline_id, v_stage_contacted, 'Amit Patel', '+919825012345', 'amit@example.com', 'WhatsApp', 350000, 'Medium', 'Sales Team', 'Requested brochure on WhatsApp'),
      (v_pipeline_id, v_stage_qualified, 'Priya Shah', '+919898054321', 'priya@example.com', 'Referral', 750000, 'Urgent', 'Manager', 'Budget verified, ready for final demo');

    INSERT INTO lead_activities (lead_id, type, content)
    VALUES (v_lead_1, 'note', 'Lead captured via Website Form. Initial inquiry logged.');
  END IF;
END $$;
