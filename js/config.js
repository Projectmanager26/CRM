/**
 * NEXORA CRM — Production Configuration
 *
 * Option A (Recommended for Publishing):
 * Paste your Supabase Project URL and Anon Public Key below before deploying to Vercel / GitHub Pages.
 *
 * Option B (Quick Test):
 * Leave these blank and configure them directly inside the CRM -> Settings tab (saved in your browser).
 * Until configured, NEXORA runs in local Demo Mode so you can test every feature immediately.
 */
window.NEXORA_CONFIG = {
  APP_NAME: "NEXORA CRM",
  VERSION: "0.1.0",
  CURRENCY_SYMBOL: "₹",
  ORG_ID: "default_org",

  // Paste your Supabase credentials here for production publishing:
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: ""
};
