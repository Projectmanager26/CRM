const fs = require("fs");
const path = require("path");
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("="), k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[k]) process.env[k] = v;
  }
}
const config = {
  APP_NAME: "NexusCRM",
  VERSION: "10.1.0",
  CURRENCY_SYMBOL: process.env.CURRENCY_SYMBOL || "₹",
  SUPABASE_URL: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
  SUPABASE_ANON_KEY: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
};
fs.writeFileSync(path.join(__dirname, "public", "js", "config.js"), `window.NEXORA_CONFIG = ${JSON.stringify(config, null, 2)};\n`, "utf8");
console.log(config.SUPABASE_URL ? "[NexusCRM V10.1] Supabase Env injected." : "[NexusCRM V10.1] Demo Mode.");
