# Standalone 3D Landing Page

A completely separate, self-contained HTML landing page with **no login screen** and **no CRM app UI**.

## How to Use
- **Open directly:** Double-click `index.html` in any browser.
- **Host separately:** Deploy this `landing-page/` folder to its own Vercel/Netlify project or any static host.

## Live CRM Form Connection
The form embeds directly from your live CRM (`https://crm-tool-rust.vercel.app/form`) with full UTM attribution, multi-step support, lead assignment, and workflow triggers.

### URL Parameters
- `?utm_source=google_ads&utm_campaign=skyline_launch` — automatically forwarded into the form for attribution tracking.
- `?form=<form-id>` — pins a specific CRM form ID and hides the switcher pills if it is a custom form.

### Changing Default Forms
Edit the `FORMS` array near the bottom of `index.html` (`<script>` section).
