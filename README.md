# NEXORA CRM — V2.1 (100% DB-Driven Dynamic Integrations)

## Architecture Rule
- **Vercel Environment Variables:** ONLY `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ORG_ID`, `CURRENCY_SYMBOL`.
- **Supabase DB (`workspace_settings`):** ALL WhatsApp Cloud API, Gmail SMTP/Webhook, AI Agent (Gemini/OpenAI), n8n Webhook, and custom `{{variables}}` live in the database and are changed live from the CRM Panel with **zero Vercel redeploys**.

## Deploy Steps
1. Run `supabase/schema_v2.sql` in **Supabase Dashboard → SQL Editor**.
2. Push this folder to GitHub (Vercel deploys automatically using your existing Supabase env vars).
3. Open your live CRM → **Overview Dashboard** (for dynamic `{{variables}}`), **Connect** (for WhatsApp, Gmail & n8n), and **AI Agent** (for Gemini/OpenAI keys & Knowledge Base). Every `/api/*` endpoint reads directly from Supabase DB on demand.
