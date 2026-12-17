/**
 * NEXORA CRM — Vercel Build Script
 * Injects Vercel Environment Variables into public/js/config.js at deploy time.
 * Result: 0 credentials in Git, 0 serverless function invocations at runtime.
 */
const fs = require("fs");
const path = require("path");

// Optional: Load local .env file when testing locally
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
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const config = {
  APP_NAME: "NEXORA CRM",
  VERSION: "0.1.1",
  CURRENCY_SYMBOL: process.env.CURRENCY_SYMBOL || "₹",
  ORG_ID: process.env.ORG_ID || "default_org",
  SUPABASE_URL: (process.env.SUPABASE_URL || "").trim(),
  SUPABASE_ANON_KEY: (process.env.SUPABASE_ANON_KEY || "").trim()
};

const outPath = path.join(__dirname, "public", "js", "config.js");
const output = `// Auto-generated at build time from Environment Variables. Do not commit secrets.\nwindow.NEXORA_CONFIG = ${JSON.stringify(config, null, 2)};\n`;

fs.writeFileSync(outPath, output, "utf8");

if (config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
  console.log("[NEXORA Build] Injected SUPABASE_URL and SUPABASE_ANON_KEY from Environment Variables.");
} else {
  console.log("[NEXORA Build] Warning: SUPABASE_URL or SUPABASE_ANON_KEY not set. App will boot in Demo Mode.");
}
