/**
 * NEXORA CRM V2 — Vercel Build Script
 * Injects public Supabase config from Vercel Environment Variables into public/js/config.js.
 * Private secrets (WhatsApp token, Gmail App Password, AI API key) stay server-side in /api/* or dynamic DB settings.
 */
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const config = {
  APP_NAME: "NEXORA CRM",
  VERSION: "2.0.0",
  CURRENCY_SYMBOL: process.env.CURRENCY_SYMBOL || "₹",
  ORG_ID: process.env.ORG_ID || "default_org",
  SUPABASE_URL: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
  SUPABASE_ANON_KEY: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
};

const outPath = path.join(__dirname, "public", "js", "config.js");
const output = `// Auto-generated at build time from Vercel Environment Variables.\nwindow.NEXORA_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
fs.writeFileSync(outPath, output, "utf8");

if (config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
  console.log("[NEXORA V2 Build] Injected Supabase config from Environment Variables.");
} else {
  console.log("[NEXORA V2 Build] Notice: SUPABASE_URL / SUPABASE_ANON_KEY missing. Booting in Demo Mode.");
}
