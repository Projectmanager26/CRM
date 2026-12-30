-- NexusCRM V10.0 — Salted Password Hashing Auth + AI Multi-Key/Fallback & Token Efficiency

-- 1. Auth columns on nexora_users (legacy plaintext password wiped automatically on login/reset)
ALTER TABLE public.nexora_users
  ADD COLUMN IF NOT EXISTS password_hash TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ DEFAULT NULL;

-- 2. AI multi-fallback & token-efficiency columns on nexora_settings
ALTER TABLE public.nexora_settings
  ADD COLUMN IF NOT EXISTS ai_fallback_provider_1 TEXT DEFAULT 'gemini',
  ADD COLUMN IF NOT EXISTS ai_fallback_model_1 TEXT DEFAULT 'gemini-2.5-flash',
  ADD COLUMN IF NOT EXISTS ai_fallback_api_key_1 TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_fallback_provider_2 TEXT DEFAULT 'openai',
  ADD COLUMN IF NOT EXISTS ai_fallback_model_2 TEXT DEFAULT 'gpt-4o-mini',
  ADD COLUMN IF NOT EXISTS ai_fallback_api_key_2 TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS ai_max_output_tokens INTEGER DEFAULT 250,
  ADD COLUMN IF NOT EXISTS ai_history_limit INTEGER DEFAULT 6,
  ADD COLUMN IF NOT EXISTS ai_kb_max_chars INTEGER DEFAULT 800,
  ADD COLUMN IF NOT EXISTS ai_memory_refresh_every INTEGER DEFAULT 2;
