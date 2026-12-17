# NEXORA CRM V3.0 — Multi-Tenant Dynamic AI SaaS

## Core V3.0 Upgrades
- **Modern Dark/Light Glassmorphic UI/UX** with neon indigo/cyan accents and smooth transitions.
- **Role-Based Multi-Tenant Login**:
  - **Super Admin** (`super@nexora.io` / `admin123`): Provision new Company Tenants and enter any company workspace.
  - **Company Admin** (`admin@nexora.io` / `admin123`): Full control over Products, Pipelines, Forms, Employees, AI Assignment Rules, and DB-driven Integrations.
  - **Employee** (`aarav@nexora.io` / `emp123`): Focused workspace showing assigned Leads, Pipelines, Inbox, and Support.
- **Multiple Products & Multiple Pipelines**: Create unlimited products and custom pipelines with custom stages per product.
- **Multiple Dynamic Form Builders**: Build unique forms per product with custom fields & placeholders (`form.html?form_id=<UUID>`).
- **Separate Dynamic Lead DB**: Dedicated database view that auto-generates columns and input placeholders from your Form Builder fields + dynamic CSV export.
- **Dynamic AI & Employee Assignment Engine**: Route inbound leads automatically to **AI Agent**, **Round Robin**, **Least Loaded**, or **Specific Employee** based on Product, Deal Value, or Source.
- **100% DB-Driven Integrations**: Only `SUPABASE_URL` and `SUPABASE_ANON_KEY` go in Vercel Environment Variables. WhatsApp (`v26.0`), Gmail SMTP/Webhook, Gemini (`gemini-4-hydrogen`) / OpenAI, n8n, and custom `{{variables}}` live in Supabase DB (`nexora_settings`).

## Deploy in 2 Steps
1. Run `supabase/schema_v3.sql` in **Supabase Dashboard → SQL Editor → New Query**.
2. Push this folder to GitHub — Vercel deploys automatically using your existing `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
