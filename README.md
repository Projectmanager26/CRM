# NexusCRM V6.5 — Original Working Workflows Restored + Phase 1 & 2

## What's Fixed & Included
1. **Original Working n8n-Style Workflow System Restored:** Full node editor, trigger modal with **Stage Dropdown** (`Any Stage` or specific stage from `nexora_stages`), custom delay steps (`minutes / hours / days / weeks`), `Test Run`, and `Process Due Delays Now`.
2. **Delete Lead Fixed:** Delete buttons added on Lead DB rows and inside Lead Details modal (with confirmation).
3. **WhatsApp Lead Gatekeeping (`nexora_inquiries`):** Unknown WhatsApp numbers land in the **Inbox → Inquiries** queue instead of auto-cluttering `nexora_leads`, with a 1-click **`+ Convert to Lead`** button.
4. **Full `@lid` Delivery + 6-Message AI Memory:** Prevents Evolution API v2.3.7 stuck `PENDING` delivery and eliminates repetitive AI greetings.
5. **Exact Repo Parity:** Includes `docker/docker-compose.yml`, `build.js`, `vercel.json`, `package.json`, `.env.example`, `.gitignore`, `public/form.html`, `public/feedback.html`, and all `api/` routes.

## 2-Step Deploy
1. Run `supabase/schema_v6_5.sql` once in **Supabase SQL Editor** (non-destructive).
2. Extract into your repo root and push:
   ```powershell
   git add .
   git commit -m "Restore working workflows + delete lead + WA inquiries gatekeeping"
   git push
   ```
