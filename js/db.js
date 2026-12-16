/**
 * NEXORA CRM — Data Layer (Supabase + Seamless Local Demo Fallback)
 * Designed for minimal API calls: no background polling, on-demand activity loading.
 */
window.NexoraDB = (function () {
  const LS_KEYS = {
    URL: "nexora_supabase_url",
    KEY: "nexora_supabase_key",
    STAGES: "nexora_demo_stages_v1",
    LEADS: "nexora_demo_leads_v1",
    ACTIVITIES: "nexora_demo_activities_v1"
  };

  let supabaseClient = null;
  let mode = "demo"; // "supabase" | "demo"

  function getCredentials() {
    const cfg = window.NEXORA_CONFIG || {};
    const url = (cfg.SUPABASE_URL || localStorage.getItem(LS_KEYS.URL) || "").trim();
    const key = (cfg.SUPABASE_ANON_KEY || localStorage.getItem(LS_KEYS.KEY) || "").trim();
    return { url, key };
  }

  function init() {
    const { url, key } = getCredentials();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try {
        supabaseClient = window.supabase.createClient(url, key);
        mode = "supabase";
      } catch (err) {
        console.error("Supabase init failed, falling back to Demo Mode:", err);
        supabaseClient = null;
        mode = "demo";
      }
    } else {
      supabaseClient = null;
      mode = "demo";
      seedDemoDataIfNeeded();
    }
    return mode;
  }

  function getMode() {
    return mode;
  }

  function saveCredentials(url, key) {
    if (url && key) {
      localStorage.setItem(LS_KEYS.URL, url.trim());
      localStorage.setItem(LS_KEYS.KEY, key.trim());
    } else {
      localStorage.removeItem(LS_KEYS.URL);
      localStorage.removeItem(LS_KEYS.KEY);
    }
    return init();
  }

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36);
  }

  function seedDemoDataIfNeeded() {
    if (localStorage.getItem(LS_KEYS.STAGES)) return;
    const pipelineId = "demo-pipeline-1";
    const stages = [
      { id: "st-new", pipeline_id: pipelineId, name: "New Lead", position: 1, color: "#3b82f6" },
      { id: "st-contacted", pipeline_id: pipelineId, name: "Contacted", position: 2, color: "#f59e0b" },
      { id: "st-qualified", pipeline_id: pipelineId, name: "Qualified", position: 3, color: "#8b5cf6" },
      { id: "st-negotiation", pipeline_id: pipelineId, name: "Negotiation", position: 4, color: "#ec4899" },
      { id: "st-won", pipeline_id: pipelineId, name: "Won", position: 5, color: "#10b981" }
    ];
    const now = new Date().toISOString();
    const leads = [
      {
        id: "lead-1", pipeline_id: pipelineId, stage_id: "st-new",
        name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com",
        source: "Website Form", deal_value: 500000, priority: "High",
        assigned_to: "Sales Team", notes: "Looking for 3 BHK property in Vadodara",
        created_at: now, updated_at: now
      },
      {
        id: "lead-2", pipeline_id: pipelineId, stage_id: "st-contacted",
        name: "Amit Patel", phone: "+919825012345", email: "amit@example.com",
        source: "WhatsApp", deal_value: 350000, priority: "Medium",
        assigned_to: "Sales Team", notes: "Requested brochure on WhatsApp",
        created_at: now, updated_at: now
      },
      {
        id: "lead-3", pipeline_id: pipelineId, stage_id: "st-qualified",
        name: "Priya Shah", phone: "+919898054321", email: "priya@example.com",
        source: "Referral", deal_value: 750000, priority: "Urgent",
        assigned_to: "Manager", notes: "Budget verified, ready for final demo",
        created_at: now, updated_at: now
      }
    ];
    const activities = [
      { id: "act-1", lead_id: "lead-1", type: "note", content: "Lead captured via Website Form.", created_at: now },
      { id: "act-2", lead_id: "lead-2", type: "whatsapp", content: "Sent product brochure on WhatsApp.", created_at: now },
      { id: "act-3", lead_id: "lead-3", type: "call", content: "Discovery call completed. High purchase intent.", created_at: now }
    ];
    localStorage.setItem(LS_KEYS.STAGES, JSON.stringify(stages));
    localStorage.setItem(LS_KEYS.LEADS, JSON.stringify(leads));
    localStorage.setItem(LS_KEYS.ACTIVITIES, JSON.stringify(activities));
  }

  function resetDemoData() {
    localStorage.removeItem(LS_KEYS.STAGES);
    localStorage.removeItem(LS_KEYS.LEADS);
    localStorage.removeItem(LS_KEYS.ACTIVITIES);
    seedDemoDataIfNeeded();
  }

  async function testConnection() {
    if (mode !== "supabase" || !supabaseClient) {
      return { ok: false, message: "Not configured. Running in Demo Mode." };
    }
    const { data, error } = await supabaseClient.from("pipeline_stages").select("id").limit(1);
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: "Connected to Supabase successfully!" };
  }

  async function fetchStages() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient
        .from("pipeline_stages")
        .select("*")
        .order("position", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS_KEYS.STAGES) || "[]");
  }

  async function fetchLeads() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS_KEYS.LEADS) || "[]");
  }

  async function createLead(payload) {
    const record = {
      org_id: (window.NEXORA_CONFIG && window.NEXORA_CONFIG.ORG_ID) || "default_org",
      pipeline_id: payload.pipeline_id || null,
      stage_id: payload.stage_id,
      name: payload.name.trim(),
      phone: (payload.phone || "").trim(),
      email: (payload.email || "").trim(),
      source: payload.source || "Manual",
      deal_value: Number(payload.deal_value) || 0,
      priority: payload.priority || "Medium",
      assigned_to: (payload.assigned_to || "Unassigned").trim(),
      notes: (payload.notes || "").trim()
    };

    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("leads").insert([record]).select().single();
      if (error) throw error;
      return data;
    }

    const leads = JSON.parse(localStorage.getItem(LS_KEYS.LEADS) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    leads.unshift(created);
    localStorage.setItem(LS_KEYS.LEADS, JSON.stringify(leads));
    return created;
  }

  async function updateLead(id, updates) {
    const patch = { ...updates, updated_at: new Date().toISOString() };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("leads").update(patch).eq("id", id).select().single();
      if (error) throw error;
      return data;
    }

    const leads = JSON.parse(localStorage.getItem(LS_KEYS.LEADS) || "[]");
    const idx = leads.findIndex(l => l.id === id);
    if (idx === -1) throw new Error("Lead not found");
    leads[idx] = { ...leads[idx], ...patch };
    localStorage.setItem(LS_KEYS.LEADS, JSON.stringify(leads));
    return leads[idx];
  }

  async function deleteLead(id) {
    if (mode === "supabase") {
      const { error } = await supabaseClient.from("leads").delete().eq("id", id);
      if (error) throw error;
      return true;
    }

    const leads = JSON.parse(localStorage.getItem(LS_KEYS.LEADS) || "[]").filter(l => l.id !== id);
    const acts = JSON.parse(localStorage.getItem(LS_KEYS.ACTIVITIES) || "[]").filter(a => a.lead_id !== id);
    localStorage.setItem(LS_KEYS.LEADS, JSON.stringify(leads));
    localStorage.setItem(LS_KEYS.ACTIVITIES, JSON.stringify(acts));
    return true;
  }

  async function fetchActivities(leadId) {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient
        .from("lead_activities")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    const acts = JSON.parse(localStorage.getItem(LS_KEYS.ACTIVITIES) || "[]");
    return acts.filter(a => a.lead_id === leadId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  async function addActivity(leadId, type, content) {
    const record = {
      org_id: (window.NEXORA_CONFIG && window.NEXORA_CONFIG.ORG_ID) || "default_org",
      lead_id: leadId,
      type: type || "note",
      content: content.trim()
    };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("lead_activities").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const acts = JSON.parse(localStorage.getItem(LS_KEYS.ACTIVITIES) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString() };
    acts.unshift(created);
    localStorage.setItem(LS_KEYS.ACTIVITIES, JSON.stringify(acts));
    return created;
  }

  return {
    init,
    getMode,
    getCredentials,
    saveCredentials,
    testConnection,
    resetDemoData,
    fetchStages,
    fetchLeads,
    createLead,
    updateLead,
    deleteLead,
    fetchActivities,
    addActivity
  };
})();
