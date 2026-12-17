# NexusCRM V4.0 — Your Custom Frontend + Complete Dynamic Backend

Built directly on your **NexusCRM** rounded dark-glass UI with every feature wired and working end-to-end:
- **Multi-Tenant Role Login** (Super Admin, Company Admin, Employee)
- **Dashboard** with Live KPIs + **Dynamic WhatsApp & Mail Variables Studio** (`{{key}}` chips + live preview)
- **Multiple Pipelines** for Multiple Products + Dynamic Stage Creation + Drag-and-Drop Kanban
- **Separate Dynamic Lead DB** that auto-generates table columns & placeholders from your Form Builder fields
- **Multiple Dynamic Form Builders** (`form.html?form_id=<UUID>`) per product
- **Unified Inbox** (WhatsApp Cloud API + Gmail SMTP/Webhook + ✨ AI Draft + automatic `wa.me`/`mailto:` fallback if API keys aren't set yet)
- **Team & Dynamic AI Assignment Engine** (AI Agent, Round Robin, Least Loaded, Specific Employee)
- **Support & CSAT Feedback** (`feedback.html`)
- **100% DB-Driven Integrations** (Only `SUPABASE_URL` & `SUPABASE_ANON_KEY` in Vercel Env Vars)

## Deploy in 2 Steps
1. Run `supabase/schema.sql` in **Supabase SQL Editor** (safe on top of existing tables; ensures all 14 tables & GRANTs exist).
2. Push this folder to GitHub — Vercel auto-deploys using your existing `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
