# NexusCRM V7.0 — Official Meta WABA + Mail + FlowForge Workflows (Multi-Page Architecture)

## What's New in V7.0
1. **Personal WhatsApp (Evolution API / Docker) Removed:** 100% cloud-native on Vercel + Supabase using **Official Meta WhatsApp Business Cloud API (WABA)** and **Email (Gmail SMTP / Webhook)**.
2. **Multi-Page Architecture:** Every major module has its own isolated HTML file (`/index.html`, `/pipelines.html`, `/leads.html`, `/wa-inbox.html`, `/email-inbox.html`, `/templates.html`, `/workflows.html`, `/support.html`, `/settings.html`) sharing `js/layout.js` and `js/db.js`. Editing one tab never breaks another.
3. **Meta WABA Template Approval System (`/templates` + `/api/waba-templates`):**
   - Create WhatsApp templates with category (`UTILITY`, `MARKETING`, `AUTHENTICATION`), language (`en_US`), and `{{1}}`, `{{2}}` parameter mapping.
   - Submit directly to Meta Graph API for approval and sync live approval statuses (`APPROVED`, `PENDING`, `REJECTED`).
4. **Dedicated WABA Inbox (`/wa-inbox`) & Email Inbox (`/email-inbox`):**
   - Tracks the **24-hour Meta customer service window** (`last_inbound_wa_at`).
   - Allows free-form text inside 24h and approved WABA template sends outside 24h.
   - Unknown WhatsApp senders land in the **Inquiries** tab with 1-click `+ Convert to Lead`.
5. **Upgraded FlowForge Visual Workflow Builder (`/workflows`):**
   - Full node/edge graph canvas, pipeline stage filter bar, inspector, zoom/pan, minimap, and test run — wired directly to Supabase `nexora_workflows`, `nexora_stages`, and `nexora_templates`.

## 2-Step Deploy
1. Run `supabase/schema_v7.sql` once in **Supabase SQL Editor** (non-destructive).
2. Extract into your repo root and push:
   ```powershell
   git add .
   git commit -m "NexusCRM V7.0: WABA + Mail only, Template Approval System, Multi-Page UI & FlowForge"
   git push
   ```
