/**
 * Shared server-side helper: fetches dynamic workspace_settings directly from Supabase DB.
 * Ensures ALL WhatsApp, Gmail, AI, and n8n credentials are read live from DB without Vercel Env Vars.
 */
function getSupabaseEnv() {
  return {
    supaUrl: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
    supaKey: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim(),
    orgId: (process.env.ORG_ID || "default_org").trim()
  };
}

async function fetchDbSettings(overrideOrgId) {
  const { supaUrl, supaKey, orgId } = getSupabaseEnv();
  const targetOrg = overrideOrgId || orgId;
  if (!supaUrl || !supaKey) return null;

  const url = `${supaUrl}/rest/v1/workspace_settings?org_id=eq.${encodeURIComponent(targetOrg)}&limit=1`;
  const res = await fetch(url, {
    headers: {
      apikey: supaKey,
      Authorization: `Bearer ${supaKey}`,
      "Content-Type": "application/json"
    }
  });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

module.exports = { getSupabaseEnv, fetchDbSettings };
