-- NexusCRM V6.5 Non-Destructive Schema Upgrade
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
  status TEXT DEFAULT 'open',
  converted_lead_id UUID REFERENCES public.nexora_leads(id) ON DELETE SET NULL,
  unread_count INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.nexora_leads ADD COLUMN IF NOT EXISTS remote_jid TEXT;
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.nexora_inquiries(id) ON DELETE CASCADE;
ALTER TABLE public.nexora_messages ADD COLUMN IF NOT EXISTS remote_jid TEXT;
ALTER TABLE public.nexora_settings ADD COLUMN IF NOT EXISTS auto_create_lead_on_wa BOOLEAN DEFAULT false;
ALTER TABLE public.nexora_inquiries DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_inquiries_company_status ON public.nexora_inquiries(company_id, status);
