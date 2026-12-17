function getSupabaseEnv() {
  return {
    supaUrl: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
    supaKey: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
  };
}

function sbHeaders() {
  const { supaKey } = getSupabaseEnv();
  return { apikey: supaKey, Authorization: `Bearer ${supaKey}`, "Content-Type": "application/json", Prefer: "return=representation" };
}

async function fetchCompanySettings(companyId) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return null;
  const filter = companyId ? `company_id=eq.${encodeURIComponent(companyId)}&limit=1` : "limit=1";
  const res = await fetch(`${supaUrl}/rest/v1/nexora_settings?${filter}`, { headers: sbHeaders() });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

module.exports = { getSupabaseEnv, sbHeaders, fetchCompanySettings };
