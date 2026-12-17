# NexusCRM V5.0 — Simplified UX + Light Mode + n8n-Style Dynamic Workflows

## What's New in V5.0
- **Zero Security / No Login Wall:** Opens straight into the workspace with full open DB access (no password friction).
- **Light & Dark Mode Toggle:** 1-click Sun/Moon toggle in the topbar (persisted automatically).
- **Simplified Daily Navigation + Settings Hub:** Daily sidebar has only 6 clean pages (`Dashboard`, `Pipelines`, `Lead DB`, `Inbox`, `Workflows`, `Support`) plus a **Settings** button holding all technical setup (Dynamic Variables, WP/Gmail/AI Keys, Products & Forms, Team & Assignment Rules, Workspaces).
- **Dynamic n8n-Style Visual Workflow Builder:**
  - Triggers: `New Lead`, `Stage Changed`, `Incoming Message`, `Ticket Created`.
  - Editable Action & Delay Nodes: **Custom Delays (`Minutes`, `Hours`, `Days`, `Weeks`)**, **WhatsApp**, **Gmail**, **AI Reply**, **Auto-Assign**, **Move Stage**, **Webhook**.
  - **Automatic Delay Execution:** Scheduled runs are saved in `nexora_workflow_runs` and automatically executed by `/api/run-workflows` via **Vercel Cron** (plus a manual **Process Due Delays Now** button).

## Deploy in 2 Steps
1. Run `supabase/schema_v5.sql` in **Supabase SQL Editor** (adds `nexora_workflows` & `nexora_workflow_runs` and grants full open access).
2. Push this folder to GitHub — Vercel deploys automatically using your existing `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
