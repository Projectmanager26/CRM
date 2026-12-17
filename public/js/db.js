/**
 * NEXORA CRM V2 — Data Layer (Supabase via Vercel Env Vars + Local Demo Fallback)
 * Quota-friendly: zero background polling, on-click tab loading.
 */
window.NexoraDB = (function () {
  const LS = {
    STAGES: "nexora_v2_stages",
    LEADS: "nexora_v2_leads",
    ACTIVITIES: "nexora_v2_activities",
    SETTINGS: "nexora_v2_settings",
    TEMPLATES: "nexora_v2_templates",
    MESSAGES: "nexora_v2_messages",
    TICKETS: "nexora_v2_tickets",
    FEEDBACKS: "nexora_v2_feedbacks"
  };

  let supabaseClient = null;
  let mode = "demo";

  function getEnvConfig() {
    const cfg = window.NEXORA_CONFIG || {};
    return {
      url: String(cfg.SUPABASE_URL || "").trim(),
      key: String(cfg.SUPABASE_ANON_KEY || "").trim(),
      orgId: String(cfg.ORG_ID || "default_org").trim()
    };
  }

  function init() {
    const { url, key } = getEnvConfig();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try {
        supabaseClient = window.supabase.createClient(url, key);
        mode = "supabase";
      } catch (err) {
        console.error("Supabase init failed, using Demo Mode:", err);
        supabaseClient = null;
        mode = "demo";
      }
    } else {
      supabaseClient = null;
      mode = "demo";
      seedDemoData();
    }
    return mode;
  }

  function getMode() { return mode; }

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36);
  }

  function defaultSettings() {
    return {
      org_id: getEnvConfig().orgId,
      wp_phone_id: "",
      wp_access_token: "",
      wp_verify_token: "nexora_verify_123",
      wp_api_version: "v27.0",
      wp_waba_id: "",
      mail_provider: "gmail_smtp",
      gmail_user: "",
      gmail_app_password: "",
      mail_from_name: "NEXORA Team",
      mail_webhook_url: "",
      ai_provider: "gemini",
      ai_api_key: "",
      ai_model: "gemini-3.8-flash",
      ai_business_name: "NEXORA Solutions",
      ai_knowledge_base: "We provide AI-powered CRM, WhatsApp automation, and customer support solutions. Standard demo calls are free and take 20 minutes.",
      ai_tone: "Professional, concise, and helpful",
      ai_auto_reply: true,
      n8n_webhook_url: "",
      dynamic_variables: [
        { key: "company_name", value: "NEXORA Solutions", label: "Company Name" },
        { key: "support_phone", value: "+91 98765 43210", label: "Support Phone" },
        { key: "website_url", value: "https://nexoracrm.vercel.app", label: "Website URL" },
        { key: "booking_link", value: "https://cal.com/nexora-demo", label: "Demo Booking Link" }
      ]
    };
  }

  function seedDemoData() {
    if (localStorage.getItem(LS.STAGES)) return;
    const pid = "demo-pipeline-1";
    const now = new Date().toISOString();
    localStorage.setItem(LS.STAGES, JSON.stringify([
      { id: "st-new", pipeline_id: pid, name: "New Lead", position: 1, color: "#3b82f6" },
      { id: "st-contacted", pipeline_id: pid, name: "Contacted", position: 2, color: "#f59e0b" },
      { id: "st-qualified", pipeline_id: pid, name: "Qualified", position: 3, color: "#8b5cf6" },
      { id: "st-negotiation", pipeline_id: pid, name: "Negotiation", position: 4, color: "#ec4899" },
      { id: "st-won", pipeline_id: pid, name: "Won", position: 5, color: "#10b981" }
    ]));
    localStorage.setItem(LS.LEADS, JSON.stringify([
      { id: "lead-1", pipeline_id: pid, stage_id: "st-new", name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com", source: "Website Form", deal_value: 500000, priority: "High", assigned_to: "Sales Team", ai_mode: "hybrid", notes: "Looking for 3 BHK property", created_at: now, updated_at: now },
      { id: "lead-2", pipeline_id: pid, stage_id: "st-contacted", name: "Amit Patel", phone: "+919825012345", email: "amit@example.com", source: "WhatsApp", deal_value: 350000, priority: "Medium", assigned_to: "Sales Team", ai_mode: "ai", notes: "Requested brochure on WhatsApp", created_at: now, updated_at: now },
      { id: "lead-3", pipeline_id: pid, stage_id: "st-qualified", name: "Priya Shah", phone: "+919898054321", email: "priya@example.com", source: "Referral", deal_value: 750000, priority: "Urgent", assigned_to: "Manager", ai_mode: "human", notes: "Budget verified, ready for demo", created_at: now, updated_at: now }
    ]));
    localStorage.setItem(LS.ACTIVITIES, JSON.stringify([
      { id: "act-1", lead_id: "lead-1", type: "note", content: "Lead captured via Website Form.", created_at: now }
    ]));
    localStorage.setItem(LS.SETTINGS, JSON.stringify(defaultSettings()));
    localStorage.setItem(LS.TEMPLATES, JSON.stringify([
      { id: "tpl-1", channel: "whatsapp", category: "Welcome", name: "New Lead Welcome", waba_template_name: "welcome_lead", subject: "", body: "Hello {{customer_name}}, thank you for contacting {{company_name}}! Your Inquiry ID is {{lead_id}}. Book a call: {{booking_link}}" },
      { id: "tpl-2", channel: "whatsapp", category: "Follow-up", name: "24h Follow-up", waba_template_name: "lead_followup", subject: "", body: "Hi {{customer_name}}, following up on your inquiry ({{stage_name}}). Reply here or call {{support_phone}}." },
      { id: "tpl-3", channel: "email", category: "Welcome", name: "Welcome Email", waba_template_name: "", subject: "Thank you for contacting {{company_name}}", body: "Hi {{customer_name}},\n\nThank you for contacting {{company_name}}. We received your inquiry (ID: {{lead_id}}).\n\nBook a quick demo: {{booking_link}}\n\nRegards,\n{{assigned_to}}" },
      { id: "tpl-4", channel: "email", category: "Feedback", name: "CSAT Feedback Email", waba_template_name: "", subject: "Share your experience with {{company_name}}", body: "Hi {{customer_name}},\n\nPlease rate our service here: {{feedback_link}}\n\nThanks,\n{{company_name}}" }
    ]));
    localStorage.setItem(LS.MESSAGES, JSON.stringify([
      { id: "msg-1", lead_id: "lead-2", channel: "whatsapp", direction: "inbound", recipient: "+919825012345", subject: "", body: "Hi, can you share pricing details?", status: "received", is_ai: false, created_at: now },
      { id: "msg-2", lead_id: "lead-2", channel: "whatsapp", direction: "outbound", recipient: "+919825012345", subject: "", body: "Hello Amit Patel, thanks for reaching out to NEXORA Solutions! You can book a free 20-min demo at https://cal.com/nexora-demo.", status: "sent", is_ai: true, created_at: now }
    ]));
    localStorage.setItem(LS.TICKETS, JSON.stringify([
      { id: "tkt-1", ticket_code: "TKT-1001", lead_id: "lead-1", customer_name: "Rahul Sharma", contact: "+919876543210", category: "Billing", description: "Need updated invoice with GST number.", priority: "High", status: "Open", assigned_to: "Support Team", resolution_notes: "", created_at: now }
    ]));
    localStorage.setItem(LS.FEEDBACKS, JSON.stringify([
      { id: "fb-1", ticket_id: "tkt-1", lead_id: "lead-3", customer_name: "Priya Shah", rating: 5, comment: "Very fast response on WhatsApp!", created_at: now }
    ]));
  }

  function resetDemoData() {
    Object.values(LS).forEach((k) => localStorage.removeItem(k));
    seedDemoData();
  }

  async function testConnection() {
    if (mode !== "supabase" || !supabaseClient) {
      return { ok: false, message: "SUPABASE_URL / SUPABASE_ANON_KEY not set in Vercel Env Vars. Running in Demo Mode." };
    }
    const { error } = await supabaseClient.from("pipeline_stages").select("id").limit(1);
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: "Connected to Supabase V2 successfully!" };
  }

  // --- Stages & Leads ---
  async function fetchStages() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("pipeline_stages").select("*").order("position", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.STAGES) || "[]");
  }

  async function fetchLeads() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("leads").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.LEADS) || "[]");
  }

  async function createLead(payload) {
    const record = {
      org_id: getEnvConfig().orgId,
      pipeline_id: payload.pipeline_id || null,
      stage_id: payload.stage_id,
      name: payload.name.trim(),
      phone: (payload.phone || "").trim(),
      email: (payload.email || "").trim(),
      source: payload.source || "Manual",
      deal_value: Number(payload.deal_value) || 0,
      priority: payload.priority || "Medium",
      assigned_to: (payload.assigned_to || "Unassigned").trim(),
      ai_mode: payload.ai_mode || "hybrid",
      notes: (payload.notes || "").trim()
    };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("leads").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const leads = JSON.parse(localStorage.getItem(LS.LEADS) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    leads.unshift(created);
    localStorage.setItem(LS.LEADS, JSON.stringify(leads));
    return created;
  }

  async function updateLead(id, updates) {
    const patch = { ...updates, updated_at: new Date().toISOString() };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("leads").update(patch).eq("id", id).select().single();
      if (error) throw error;
      return data;
    }
    const leads = JSON.parse(localStorage.getItem(LS.LEADS) || "[]");
    const idx = leads.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error("Lead not found");
    leads[idx] = { ...leads[idx], ...patch };
    localStorage.setItem(LS.LEADS, JSON.stringify(leads));
    return leads[idx];
  }

  async function deleteLead(id) {
    if (mode === "supabase") {
      const { error } = await supabaseClient.from("leads").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    localStorage.setItem(LS.LEADS, JSON.stringify(JSON.parse(localStorage.getItem(LS.LEADS) || "[]").filter((l) => l.id !== id)));
    return true;
  }

  // --- Activities ---
  async function fetchActivities(leadId) {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("lead_activities").select("*").eq("lead_id", leadId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.ACTIVITIES) || "[]").filter((a) => a.lead_id === leadId);
  }

  async function addActivity(leadId, type, content) {
    const record = { org_id: getEnvConfig().orgId, lead_id: leadId, type: type || "note", content: content.trim() };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("lead_activities").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const acts = JSON.parse(localStorage.getItem(LS.ACTIVITIES) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString() };
    acts.unshift(created);
    localStorage.setItem(LS.ACTIVITIES, JSON.stringify(acts));
    return created;
  }

  // --- Workspace Settings & Dynamic Variables (V2) ---
  async function fetchSettings() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("workspace_settings").select("*").eq("org_id", getEnvConfig().orgId).maybeSingle();
      if (error) throw error;
      return data ? { ...defaultSettings(), ...data } : defaultSettings();
    }
    const raw = localStorage.getItem(LS.SETTINGS);
    return raw ? { ...defaultSettings(), ...JSON.parse(raw) } : defaultSettings();
  }

  async function saveSettings(updates) {
    const payload = { ...updates, org_id: getEnvConfig().orgId, updated_at: new Date().toISOString() };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("workspace_settings").upsert([payload], { onConflict: "org_id" }).select().single();
      if (error) throw error;
      return data;
    }
    const merged = { ...(await fetchSettings()), ...payload };
    localStorage.setItem(LS.SETTINGS, JSON.stringify(merged));
    return merged;
  }

  // --- Message Templates (WhatsApp & Email) ---
  async function fetchTemplates() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("message_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.TEMPLATES) || "[]");
  }

  async function saveTemplate(tpl) {
    const record = {
      org_id: getEnvConfig().orgId,
      channel: tpl.channel,
      category: tpl.category || "General",
      name: tpl.name.trim(),
      waba_template_name: (tpl.waba_template_name || "").trim(),
      subject: (tpl.subject || "").trim(),
      body: tpl.body.trim()
    };
    if (mode === "supabase") {
      if (tpl.id) {
        const { data, error } = await supabaseClient.from("message_templates").update(record).eq("id", tpl.id).select().single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabaseClient.from("message_templates").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const list = JSON.parse(localStorage.getItem(LS.TEMPLATES) || "[]");
    if (tpl.id) {
      const idx = list.findIndex((t) => t.id === tpl.id);
      if (idx !== -1) list[idx] = { ...list[idx], ...record };
    } else {
      list.unshift({ ...record, id: uuid(), created_at: new Date().toISOString() });
    }
    localStorage.setItem(LS.TEMPLATES, JSON.stringify(list));
    return list[0];
  }

  async function deleteTemplate(id) {
    if (mode === "supabase") {
      const { error } = await supabaseClient.from("message_templates").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    localStorage.setItem(LS.TEMPLATES, JSON.stringify(JSON.parse(localStorage.getItem(LS.TEMPLATES) || "[]").filter((t) => t.id !== id)));
    return true;
  }

  // --- Messages (WhatsApp & Email Inbox) ---
  async function fetchMessages(leadId = null) {
    if (mode === "supabase") {
      let q = supabaseClient.from("messages").select("*").order("created_at", { ascending: true });
      if (leadId) q = q.eq("lead_id", leadId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    }
    const all = JSON.parse(localStorage.getItem(LS.MESSAGES) || "[]");
    return leadId ? all.filter((m) => m.lead_id === leadId) : all;
  }

  async function logMessage(msg) {
    const record = {
      org_id: getEnvConfig().orgId,
      lead_id: msg.lead_id || null,
      channel: msg.channel,
      direction: msg.direction || "outbound",
      recipient: msg.recipient || "",
      subject: msg.subject || "",
      body: msg.body,
      status: msg.status || "sent",
      is_ai: Boolean(msg.is_ai)
    };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("messages").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const list = JSON.parse(localStorage.getItem(LS.MESSAGES) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString() };
    list.push(created);
    localStorage.setItem(LS.MESSAGES, JSON.stringify(list));
    return created;
  }

  // --- Tickets (Complaints) ---
  async function fetchTickets() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("tickets").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.TICKETS) || "[]");
  }

  async function createTicket(tkt) {
    const code = "TKT-" + Math.floor(1000 + Math.random() * 9000);
    const record = {
      org_id: getEnvConfig().orgId,
      ticket_code: code,
      lead_id: tkt.lead_id || null,
      customer_name: tkt.customer_name.trim(),
      contact: (tkt.contact || "").trim(),
      category: tkt.category || "General",
      description: tkt.description.trim(),
      priority: tkt.priority || "Medium",
      status: "Open",
      assigned_to: (tkt.assigned_to || "Support Team").trim(),
      resolution_notes: ""
    };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("tickets").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const list = JSON.parse(localStorage.getItem(LS.TICKETS) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString() };
    list.unshift(created);
    localStorage.setItem(LS.TICKETS, JSON.stringify(list));
    return created;
  }

  async function updateTicket(id, updates) {
    if (updates.status === "Resolved" && !updates.resolved_at) {
      updates.resolved_at = new Date().toISOString();
    }
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("tickets").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return data;
    }
    const list = JSON.parse(localStorage.getItem(LS.TICKETS) || "[]");
    const idx = list.findIndex((t) => t.id === id);
    if (idx !== -1) list[idx] = { ...list[idx], ...updates };
    localStorage.setItem(LS.TICKETS, JSON.stringify(list));
    return list[idx];
  }

  // --- Feedbacks (CSAT) ---
  async function fetchFeedbacks() {
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("feedbacks").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return JSON.parse(localStorage.getItem(LS.FEEDBACKS) || "[]");
  }

  async function createFeedback(fb) {
    const record = {
      org_id: getEnvConfig().orgId,
      ticket_id: fb.ticket_id || null,
      lead_id: fb.lead_id || null,
      customer_name: fb.customer_name.trim(),
      rating: Number(fb.rating),
      comment: (fb.comment || "").trim()
    };
    if (mode === "supabase") {
      const { data, error } = await supabaseClient.from("feedbacks").insert([record]).select().single();
      if (error) throw error;
      return data;
    }
    const list = JSON.parse(localStorage.getItem(LS.FEEDBACKS) || "[]");
    const created = { ...record, id: uuid(), created_at: new Date().toISOString() };
    list.unshift(created);
    localStorage.setItem(LS.FEEDBACKS, JSON.stringify(list));
    return created;
  }

  return {
    init, getMode, getEnvConfig, testConnection, resetDemoData,
    fetchStages, fetchLeads, createLead, updateLead, deleteLead,
    fetchActivities, addActivity,
    fetchSettings, saveSettings,
    fetchTemplates, saveTemplate, deleteTemplate,
    fetchMessages, logMessage,
    fetchTickets, createTicket, updateTicket,
    fetchFeedbacks, createFeedback
  };
})();
