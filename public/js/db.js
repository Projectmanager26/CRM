(function () {
  let sb = null;

  function init() {
    const cfg = window.NEXORA_CONFIG || {};
    const url = cfg.SUPABASE_URL || localStorage.getItem("nexus_sb_url") || "";
    const key = cfg.SUPABASE_ANON_KEY || localStorage.getItem("nexus_sb_key") || "";
    if (url && key && window.supabase) {
      sb = window.supabase.createClient(url, key);
      return true;
    }
    return false;
  }

  function isLive() { return Boolean(sb); }

  async function select(table, filterFn) {
    if (!sb) return [];
    let q = sb.from(table).select("*");
    if (filterFn) q = filterFn(q);
    const { data, error } = await q;
    if (error) { console.error(table, error.message); return []; }
    return data || [];
  }

  async function insert(table, payload) {
    if (!sb) throw new Error("Supabase not connected.");
    const { data, error } = await sb.from(table).insert(payload).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function update(table, id, payload) {
    if (!sb) throw new Error("Supabase not connected.");
    const { data, error } = await sb.from(table).update(payload).eq("id", id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function upsertSettings(companyId, payload) {
    if (!sb) throw new Error("Supabase not connected.");
    if (!companyId) throw new Error("Workspace company_id is missing.");
    const existing = await select("nexora_settings", (q) => q.eq("company_id", companyId).limit(1));
    if (existing[0]) {
      const { data, error } = await sb.from("nexora_settings").update(payload).eq("company_id", companyId).select().single();
      if (error) throw new Error(error.message);
      return data;
    }
    return insert("nexora_settings", { company_id: companyId, ...payload });
  }

  async function remove(table, id) {
    if (!sb) return false;
    const { error } = await sb.from(table).delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  async function api(url, body = null, method = "POST") {
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch(url, opts);
    return r.json().catch(() => ({ ok: false, error: "Invalid JSON response" }));
  }

  // Helpers required by form.html & feedback.html
  async function fetchCompanies() { return select("nexora_companies", (q) => q.order("created_at", { ascending: true })); }
  async function fetchStages(companyId) { return select("nexora_stages", (q) => q.eq("company_id", companyId).order("position", { ascending: true })); }
  async function fetchFormById(id) {
    if (!id) return null;
    const rows = await select("nexora_forms", (q) => q.eq("id", id).limit(1));
    return rows[0] || null;
  }
  async function createLead(companyId, payload, triggerWf = false) {
    const lead = await insert("nexora_leads", { company_id: companyId, ...payload });
    if (triggerWf && lead?.id) {
      await api("/api/trigger-workflow", { companyId, triggerType: "new_lead", leadId: lead.id, leadName: lead.name });
    }
    return lead;
  }
  async function addActivity(companyId, leadId, type, description, actor = "System") {
    return insert("nexora_activities", { company_id: companyId, lead_id: leadId || null, type, description, actor });
  }
  async function createFeedback(companyId, payload) {
    return insert("nexora_feedback", { company_id: companyId, ...payload });
  }

  window.NexoraDB = {
    init, isLive, select, insert, update, upsertSettings, remove, api,
    fetchCompanies, fetchStages, fetchFormById, createLead, addActivity, createFeedback
  };
})();
