# NexusCRM V6.5 — Complete Publish-Ready Suite (V6.0 + Phase 1 & Phase 2)

## What's Included
1. **Primary `Templates` Tab (Out of Settings):** Dedicated WhatsApp & Email template manager with categories, subject lines, and clickable dynamic variable chips.
2. **Clean Modular Settings Tabs:**
   - **Personal WhatsApp (Evolution API)** — independent channel save
   - **Meta WABA (Cloud API)** — independent channel save
   - **Mail Settings (Gmail SMTP / Webhook)** — independent channel save
   - **AI & Knowledge Base** — Gemini (`gemini-3.5-flash-lite`) / OpenAI with 6-message conversation memory
   - **Webhooks & API** — copyable webhook URLs + live `nexora_webhook_logs` viewer
   - **Dynamic Variables, Products & Forms, Team & Assignment, Workspaces**
3. **Split Communication Inboxes:**
   - **WhatsApp Inbox:** Chat-first bubbles, `Inquiries` vs `Qualified Leads` filter (Lead Gatekeeping), 1-click **`+ Convert to Lead`**, `@lid` delivery support, AI Mode, AI Draft, Templates.
   - **Email Inbox:** Thread-first Subject/From/To view, Gmail IMAP Sync (`/api/sync-emails`), Compose & Reply modals, Email Templates, AI Draft.
4. **Full V6.0 + Productivity Suite:** Dashboard, Multi-Pipeline Kanban, Lead DB (with Form Builder dynamic columns), n8n-style Visual Workflows, Support & CSAT, Forecast, Reports, Calendar, Documents Vault, Team Chat, Notification Bell, plus `docker/docker-compose.yml`, `public/form.html`, and `public/feedback.html`.

## 2-Step Deploy
1. Run `supabase/schema_v6_5.sql` once in **Supabase SQL Editor** (non-destructive; safe on existing V5.2/V6.0 databases).
2. Extract this ZIP into your GitHub repo root, then push:
   ```powershell
   git add .
   git commit -m "Deploy NexusCRM V6.5 (Full V6 + Phase 1 & 2)"
   git push
   ```
