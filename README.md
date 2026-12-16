# NEXORA CRM — V0.1 (Publish-Ready)

A lightweight, zero-build-step CRM foundation built with **HTML, CSS, Vanilla JS, and Supabase**. Works immediately in local **Demo Mode** and switches to **Live PostgreSQL** the moment you add your Supabase keys.

## Included in V0.1
- **Overview Dashboard**: Live KPIs (Total Leads, New, Qualified, Conversion Rate, Won Revenue) + Stage Distribution.
- **Drag-and-Drop Kanban Pipeline**: Move leads across stages with automatic timeline logging.
- **All Leads Table**: Search, Stage/Priority filters, 1-click WhatsApp & Email launch, and CSV export.
- **Lead Detail Drawer & Timeline**: On-click activity loading (saves Supabase API quota).
- **Embeddable Lead Capture Form (`form.html`)**: Direct URL + `<iframe>` snippet with UTM/source tracking.

---

## 3-Step Production Deployment

### Step 1: Initialize Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy your **Project URL** and **`anon` public key**.

### Step 2: Add Your Keys
Open `js/config.js` and paste your credentials:
```js
SUPABASE_URL: "https://your-project-id.supabase.co",
SUPABASE_ANON_KEY: "your-anon-public-key"
```
*(Alternatively, deploy first and enter your keys inside the CRM's **Settings** tab for quick browser testing.)*

### Step 3: Publish (Vercel or GitHub Pages)
- **Vercel**: Push this folder to GitHub, import the repo in [vercel.com](https://vercel.com), and click **Deploy** (no build command needed; `vercel.json` is preconfigured).
- **GitHub Pages**: Push to a repo → **Settings → Pages → Deploy from branch (`main` / root)**.
