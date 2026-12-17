/**
 * NEXORA CRM V3.0 — Vercel Build Script
 * ONLY Supabase DB connection comes from Vercel Environment Variables.
 * All multi-tenant companies, users, products, pipelines, forms, assignment rules,
 * WhatsApp, Gmail, AI, n8n credentials & dynamic {{variables}} live in Supabase DB.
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
  VERSION: "3.0.0",
  CURRENCY_SYMBOL: process.env.CURRENCY_SYMBOL || "₹",
  SUPABASE_URL: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
  SUPABASE_ANON_KEY: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
};

const outPath = path.join(__dirname, "public", "js", "config.js");
const output = `// Auto-generated at build time from Vercel Environment Variables.\nwindow.NEXORA_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
fs.writeFileSync(outPath, output, "utf8");

if (config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
  console.log("[NEXORA V3 Build] Injected Supabase DB connection from Vercel Env.");
} else {
  console.log("[NEXORA V3 Build] Notice: SUPABASE_URL / SUPABASE_ANON_KEY not set. Booting in Demo Mode.");
}
