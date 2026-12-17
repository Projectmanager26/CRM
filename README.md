# NEXORA CRM — V0.1.1 (Vercel Env-Ready)

A lightweight, production-ready CRM foundation built with **HTML, CSS, Vanilla JS, and Supabase** — wired natively to **Vercel Environment Variables** with **zero secrets in Git** and **zero serverless invocations at runtime**.

## How Vercel Environment Variables Work Here
During deployment, Vercel runs `node build.js` (configured in `vercel.json`), reads your Environment Variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), generates `public/js/config.js`, and serves the static `public/` folder from Vercel's CDN.

---

## 3-Step Production Deployment

### Step 1: Initialize Supabase
1. Open **Supabase Dashboard → SQL Editor → New Query**.
2. Paste `supabase/schema.sql` and click **Run**.
3. Copy your **Project URL** and **`anon` public key** from **Project Settings → API**.

### Step 2: Push to GitHub & Import to Vercel
1. Push this folder to a GitHub repository (no credentials inside!).
2. Import the repo in [vercel.com](https://vercel.com).
3. Before clicking **Deploy**, open **Environment Variables** and add:
   - `SUPABASE_URL` = `https://your-project-id.supabase.co`
   - `SUPABASE_ANON_KEY` = `your-anon-public-key`
   - *(Optional)* `ORG_ID` = `default_org`
   - *(Optional)* `CURRENCY_SYMBOL` = `₹`

### Step 3: Deploy
Click **Deploy**. Vercel automatically runs `node build.js` and publishes `public/`.

---

## Local Development
- **Demo Mode (instant):** Just open `public/index.html` in your browser.
- **Live Supabase locally:** Copy `.env.example` to `.env`, add your keys, run `node build.js`, and serve `public/`.
