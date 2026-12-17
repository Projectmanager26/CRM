# NexusCRM V6.0 — Multi-Account Omnichannel & Full Advanced Suite

## What's New in V6.0
1. **Multi-Account WhatsApp & Email (`nexora_channels`):** Connect unlimited Personal WhatsApp (Evolution API), Official Business WhatsApp (Meta Cloud API), and Gmail/SMTP/Webhook email accounts — each managed and saved independently in its own Settings tab.
2. **True 2-Way Omnichannel Inbox:** Receive and reply to both WhatsApp messages and Gmail emails (via built-in Gmail IMAP sync + optional push webhook). Replies automatically route through the exact account the customer messaged, or any account you pick.
3. **All V5.2 Bugs Fixed:**
   - Permanent `company_id` null-guard on Settings saves.
   - Incoming WhatsApp & Email messages execute `on_message` workflows (including AI auto-replies) immediately without needing a Vercel cron.
   - Server-side `api/run-workflows.js` now executes `ai_reply` (and sends the AI message!) and `assign` steps.
   - Public `form.html` submissions trigger `new_lead` workflows automatically.
4. **Full V6 Productivity & Analytics Suite:**
   - **Revenue Forecast** (weighted pipeline, commit vs best-case scenarios)
   - **Reports & Analytics** (monthly revenue chart, stage distribution, rep leaderboard)
   - **Calendar & Meetings** (interactive monthly calendar + meeting scheduler)
   - **Documents Vault** (contracts, proposals, invoices, NDAs)
   - **Team Chat** (internal `#general`, `#deals`, `#support`, `#random` channels)
   - **Notification Bell** (live alerts for incoming messages, meetings, deals)
   - **Lead Scoring & Bulk WhatsApp Broadcast** in Lead DB

## 2-Step Deploy
1. Run `supabase/schema_v6.sql` once in **Supabase SQL Editor** (safe on existing V5.2 databases — preserves all data and auto-migrates your Evolution API / Gmail credentials into `nexora_channels`).
2. Extract this flat-root ZIP into your GitHub repo root, then run:
   ```powershell
   git add .
   git commit -m "Deploy NexusCRM V6.0"
   git push
   ```
