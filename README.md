# NEXORA CRM — V2.0 (All Integrations + Dynamic WP & Mail Variables)

Full-featured, Vercel-ready CRM with **WhatsApp Business Cloud API**, **Gmail SMTP / Webhook**, **AI Agent (Gemini & OpenAI)**, **n8n Automation Bridge**, **Customer Complaints & CSAT Feedback**, and a **Dashboard Dynamic Variable Engine**.

## Upgrade Steps (from V0.1.1 or Fresh Install)
1. **Run `supabase/schema_v2.sql`** in Supabase Dashboard → SQL Editor → New Query.
   *(Safe to run on top of V0.1.1 — creates V2 tables and grants `anon` / `authenticated` permissions automatically.)*
2. **Push to GitHub** and deploy on **Vercel**.
3. **Vercel Environment Variables**:
   - Required: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ORG_ID`, `CURRENCY_SYMBOL`
   - Optional server-side fallbacks: `WHATSAPP_PHONE_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `N8N_WEBHOOK_URL`
   *(You can also attach/update WhatsApp, Gmail, AI, and custom `{{variables}}` dynamically right inside the CRM Dashboard & Connect tab.)*

## Serverless Endpoints Included (`/api/`)
- `/api/send-whatsapp` — Meta WhatsApp Business Cloud API sender
- `/api/whatsapp-webhook` — Meta incoming WhatsApp webhook (auto-creates leads & logs messages)
- `/api/send-email` — Gmail SMTP (`nodemailer`) or Apps Script / Webhook mail sender
- `/api/ai-reply` — Gemini / OpenAI personalized reply generator + human handover detector
- `/api/trigger-webhook` — Outgoing n8n / webhook event dispatcher
