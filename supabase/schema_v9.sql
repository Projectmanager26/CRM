-- NexusCRM V9.0 Non-Destructive Schema Upgrade
-- Adds: Sources (full CRUD + protected Unknown), Marketing Campaigns (separate from Email Campaigns),
--       Isolated Per-Contact WhatsApp/Email AI Memory, Form Source Attribution, Lead Source/Campaign FKs,
--       and Workflow Branching support.

-- 1. Sources (custom lead sources with UTM matching & protected Unknown)
CREATE TABLE IF NOT EXISTS public.nexora_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  utm_value TEXT DEFAULT '',
  color TEXT DEFAULT '#6366f1',
  active BOOLEAN DEFAULT true,
  is_system BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Marketing / Attribution Campaigns (kept separate from nexora_campaigns Email Campaigns)
CREATE TABLE IF NOT EXISTS public.nexora_marketing_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  name TEXT NOT NULL,
  source_ids JSONB DEFAULT '[]'::jsonb,
  utm_campaign TEXT DEFAULT '',
  start_date DATE,
  end_date DATE,
  budget NUMERIC(14,2) DEFAULT 0,
  status TEXT DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Isolated Per-Contact AI Memory (strictly keyed by company + channel + normalized contact_key)
CREATE TABLE IF NOT EXISTS public.nexora_ai_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  contact_key TEXT NOT NULL,
  lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  inquiry_id UUID REFERENCES public.nexora_inquiries(id) ON DELETE SET NULL,
  summary TEXT DEFAULT '',
  facts JSONB DEFAULT '{}'::jsonb,
  last_user_message TEXT DEFAULT '',
  last_ai_reply TEXT DEFAULT '',
  turn_count INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (company_id, channel, contact_key)
);

-- 4. Leads: link to source_id and optional campaign_id
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS source_id UUID REFERENCES public.nexora_sources(id) ON DELETE SET NULL;
ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES public.nexora_marketing_campaigns(id) ON DELETE SET NULL;

-- 5. Forms: source attribution settings
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS source_mode TEXT DEFAULT 'auto';
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS source_id UUID REFERENCES public.nexora_sources(id) ON DELETE SET NULL;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS fallback_source_id UUID REFERENCES public.nexora_sources(id) ON DELETE SET NULL;
ALTER TABLE public.nexora_forms ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES public.nexora_marketing_campaigns(id) ON DELETE SET NULL;

-- 6. Settings: keep explicit WABA gatekeeping default false (inquiries stay out of pipeline until converted)
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS auto_create_lead_on_wa BOOLEAN DEFAULT false;

-- 7. Indexes
CREATE INDEX IF NOT EXISTS idx_sources_company ON public.nexora_sources(company_id);
CREATE INDEX IF NOT EXISTS idx_sources_company_utm ON public.nexora_sources(company_id, utm_value);
CREATE INDEX IF NOT EXISTS idx_mkt_campaigns_company ON public.nexora_marketing_campaigns(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_mem_lookup ON public.nexora_ai_memories(company_id, channel, contact_key);
CREATE INDEX IF NOT EXISTS idx_ai_mem_lead ON public.nexora_ai_memories(lead_id);
CREATE INDEX IF NOT EXISTS idx_ai_mem_inquiry ON public.nexora_ai_memories(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_leads_company_source ON public.nexora_leads(company_id, source_id);
CREATE INDEX IF NOT EXISTS idx_leads_company_campaign ON public.nexora_leads(company_id, campaign_id);

-- 8. Seed protected 'Unknown' source + default common sources for every existing company (idempotent)
INSERT INTO public.nexora_sources (company_id, name, description, utm_value, color, active, is_system)
SELECT c.id, v.name, v.descr, v.utm, v.color, true, v.is_sys
FROM public.nexora_companies c
CROSS JOIN (VALUES
  ('Unknown', 'Fallback source when attribution cannot be determined (protected).', 'unknown', '#64748b', true),
  ('Website', 'Direct website visitors and organic forms.', 'website', '#3b82f6', false),
  ('Google Ads', 'Paid search and display campaigns.', 'google_ads', '#ef4444', false),
  ('Meta Ads', 'Facebook and Instagram paid campaigns.', 'meta_ads', '#6366f1', false),
  ('WhatsApp', 'Direct WhatsApp Business conversations.', 'whatsapp', '#25d366', false),
  ('Referral', 'Word of mouth and partner referrals.', 'referral', '#10b981', false),
  ('Email', 'Inbound and outbound email replies.', 'email', '#f59e0b', false),
  ('Form', 'Lead capture form submissions.', 'form', '#8b5cf6', false)
) AS v(name, descr, utm, color, is_sys)
WHERE NOT EXISTS (
  SELECT 1 FROM public.nexora_sources s
  WHERE s.company_id = c.id AND lower(s.name) = lower(v.name)
);

-- 9. Backfill any existing leads.source strings that don't yet have source_id
UPDATE public.nexora_leads l
SET source_id = s.id
FROM public.nexora_sources s
WHERE l.source_id IS NULL
  AND l.company_id = s.company_id
  AND (
    lower(trim(coalesce(l.source, ''))) = lower(s.name)
    OR (s.utm_value <> '' AND lower(trim(coalesce(l.source, ''))) = lower(s.utm_value))
  );

-- Map remaining unattributed leads to Unknown
UPDATE public.nexora_leads l
SET source_id = s.id
FROM public.nexora_sources s
WHERE l.source_id IS NULL
  AND l.company_id = s.company_id
  AND s.is_system = true
  AND lower(s.name) = 'unknown';

-- 10. Permissions (strictly scoped to new V9 nexora_* tables, matching existing single-workspace model)
ALTER TABLE public.nexora_sources DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_marketing_campaigns DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexora_ai_memories DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_sources TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_marketing_campaigns TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.nexora_ai_memories TO anon, authenticated, service_role;
