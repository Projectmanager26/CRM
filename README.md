# NexusCRM V5.1 — Flat-Root Publish-Ready Package

## Problems Solved in V5.1
1. **Vercel Hobby Deploy Fixed:** Removed the hourly `crons` block from `vercel.json` so Vercel Free/Hobby builds succeed cleanly every time.
2. **Flat-Root ZIP (No Nested Subfolder):** Extract directly into your Git repo root so `package.json`, `vercel.json`, `build.js`, `public/`, `api/`, and `supabase/` overwrite old files immediately.
3. **Pipeline Creation Bug Fixed:** Guaranteed valid UUID workspace initialization + `try/catch` error reporting on every DB action (no more silent failures).
4. **Light Mode Default + 1-Click Dark Mode Toggle:** Clean, crisp Light Mode by default with a clear **Dark Mode / Light Mode** button in the top bar.
5. **All Features Working:** Multiple Pipelines, Dynamic Lead DB, Multiple Product Form Builders, Settings Hub, Unified Inbox, and n8n-Style Visual Workflow Builder with custom delays (`minutes/hours/days/weeks`).

## 2-Step Deploy
1. Run `supabase/schema_v5.sql` once in **Supabase SQL Editor**.
2. Extract this ZIP directly into your GitHub repo root, then run:
   ```powershell
   git add .
   git commit -m "Deploy NexusCRM V5.1 (Light Mode, Fixed Pipelines, Hobby-Safe Vercel)"
   git push
   ```
