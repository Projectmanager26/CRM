window.NexoraDB = (function () {
  const LS_KEY = "nexus_v7_demo_store";
  let sb = null, mode = "demo";
  function getEnv() { const cfg = window.NEXORA_CONFIG || {}; return { url: String(cfg.SUPABASE_URL || "").trim(), key: String(cfg.SUPABASE_ANON_KEY || "").trim() }; }
  function uuid() { return (crypto && crypto.randomUUID) ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36); }
  function init() {
    const { url, key } = getEnv();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try { sb = window.supabase.createClient(url, key); mode = "supabase"; } catch { sb = null; mode = "demo"; }
    } else { sb = null; mode = "demo"; ensureDemo(); }
    return mode;
  }
  function getMode() { return mode; }
  function defaultSettingsObj(cid, name = "NexusCRM Workspace") {
    return {
      company_id: cid, wp_waba_id: "", wp_phone_id: "", wp_access_token: "", wp_verify_token: "nexora_verify_123", wp_api_version: "v26.0", auto_create_lead_on_wa: false,
      mail_provider: "gmail_smtp", gmail_user: "", gmail_app_password: "", mail_from_name: name + " Team", mail_webhook_url: "",
      ai_provider: "gemini", ai_api_key: "", ai_model: "gemini-3.5-flash-lite", ai_business_name: name,
      ai_knowledge_base: "We offer multi-product solutions with fast onboarding and dedicated support.",
      ai_tone: "Professional, concise, and helpful", ai_auto_reply: true, round_robin_index: 0,
      dynamic_variables: [
        { key: "company_name", value: name, label: "Company Name" },
        { key: "booking_link", value: "https://cal.com/nexus-demo", label: "Booking Link" }
      ]
    };
  }
  function ensureDemo() {
    const raw = localStorage.getItem(LS_KEY); if (raw) return JSON.parse(raw);
    const now = new Date().toISOString(), c1 = "comp-1", p1 = "prod-1", pipe1 = "pipe-1";
    const store = {
      companies: [{ id: c1, name: "NexusCRM Workspace", industry: "Universal", plan: "Pro", created_at: now }],
      users: [{ id: "u-1", company_id: c1, name: "Aarav Mehta", email: "aarav@nexuscrm.io", department: "Sales", skills: "Enterprise", active: true }],
      products: [{ id: p1, company_id: c1, name: "NexusCRM Pro", category: "SaaS", price: 2499, color: "#6366f1" }],
      pipelines: [{ id: pipe1, company_id: c1, product_id: p1, name: "Main Sales Pipeline" }],
      stages: [
        { id: "st-1", company_id: c1, pipeline_id: pipe1, name: "Lead Capture", position: 1, color: "#f59e0b" },
        { id: "st-2", company_id: c1, pipeline_id: pipe1, name: "Qualification", position: 2, color: "#818cf8" },
        { id: "st-3", company_id: c1, pipeline_id: pipe1, name: "Proposal", position: 3, color: "#a855f7" },
        { id: "st-4", company_id: c1, pipeline_id: pipe1, name: "Closed Won", position: 4, color: "#10b981" }
      ],
      forms: [], assignment_rules: [],
      leads: [
        { id: "lead-1", company_id: c1, product_id: p1, pipeline_id: pipe1, stage_id: "st-1", name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com", source: "Meta WABA", deal_value: 45000, priority: "High", assigned_type: "ai", assigned_name: "AI Agent", ai_mode: "hybrid", last_inbound_wa_at: now, custom_fields: {}, created_at: now }
      ],
      inquiries: [
        { id: "inq-1", company_id: c1, channel: "whatsapp", contact_name: "Priya Patel", phone: "+919825011223", last_message: "Hi, can you share pricing details?", status: "open", unread_count: 1, created_at: now, updated_at: now }
      ],
      activities: [{ id: "act-1", company_id: c1, lead_id: "lead-1", type: "note", content: "Rahul Sharma created via Meta WABA", created_by: "System", created_at: now }],
      settings: { [c1]: defaultSettingsObj(c1) },
      templates: [
        { id: "tpl-1", company_id: c1, channel: "whatsapp", name: "Welcome Utility", meta_template_name: "welcome_utility", meta_category: "UTILITY", meta_language: "en_US", approval_status: "APPROVED", body: "Hi {{1}}, thanks for contacting NexusCRM! Your request for {{2}} is confirmed.", param_map: ["customer_name", "product_name"] },
        { id: "tpl-2", company_id: c1, channel: "email", name: "Proposal Follow-up", subject: "Proposal for {{product_name}}", body: "Hi {{customer_name}},\n\nFollowing up on your inquiry." }
      ],
      messages: [
        { id: "m-1", company_id: c1, lead_id: "lead-1", channel: "whatsapp", direction: "inbound", recipient: "+919876543210", body: "Hello! Interested in NexusCRM Pro.", status: "received", is_ai: false, created_at: now },
        { id: "m-2", company_id: c1, inquiry_id: "inq-1", channel: "whatsapp", direction: "inbound", recipient: "+919825011223", body: "Hi, can you share pricing details?", status: "received", is_ai: false, created_at: now }
      ],
      tickets: [], feedbacks: [], workflows: [], workflow_runs: []
    };
    localStorage.setItem(LS_KEY, JSON.stringify(store)); return store;
  }
  function saveDemo(s) { localStorage.setItem(LS_KEY, JSON.stringify(s)); }

  async function fetchCompanies() { if (mode === "supabase") { const { data, error } = await sb.from("nexora_companies").select("*").order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemo().companies; }
  async function createCompany({ name, industry, plan }) {
    if (mode === "supabase") { const { data: c, error } = await sb.from("nexora_companies").insert([{ name, industry, plan }]).select().single(); if (error) throw error; await sb.from("nexora_settings").insert([{ company_id: c.id, ai_business_name: name }]); return c; }
    const s = ensureDemo(), c = { id: uuid(), name, industry, plan, created_at: new Date().toISOString() }; s.companies.unshift(c); s.settings[c.id] = defaultSettingsObj(c.id, name); saveDemo(s); return c;
  }
  async function fetchUsers(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").select("*").eq("company_id", cid); if (error) throw error; return data || []; } return ensureDemo().users.filter((u) => u.company_id === cid); }
  async function createUser(cid, p) { const rec = { company_id: cid, name: p.name.trim(), email: p.email.trim(), department: p.department || "Sales", skills: p.skills || "", active: true }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid() }; s.users.unshift(c); saveDemo(s); return c; }
  async function deleteUser(id) { if (mode === "supabase") { await sb.from("nexora_users").delete().eq("id", id); return true; } const s = ensureDemo(); s.users = s.users.filter((u) => u.id !== id); saveDemo(s); return true; }
  async function fetchProducts(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").select("*").eq("company_id", cid); if (error) throw error; return data || []; } return ensureDemo().products.filter((p) => p.company_id === cid); }
  async function createProduct(cid, p) { const rec = { company_id: cid, name: p.name.trim(), category: p.category || "General", price: Number(p.price || 0), color: p.color || "#6366f1", description: (p.description || "").trim() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid() }; s.products.unshift(c); saveDemo(s); return c; }
  async function deleteProduct(id) { if (mode === "supabase") { await sb.from("nexora_products").delete().eq("id", id); return true; } const s = ensureDemo(); s.products = s.products.filter((p) => p.id !== id); saveDemo(s); return true; }
  async function fetchPipelines(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_pipelines").select("*").eq("company_id", cid).order("created_at", { ascending: true }); if (error) throw error; return data || []; } return ensureDemo().pipelines.filter((p) => p.company_id === cid); }
  async function fetchStages(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").select("*").eq("company_id", cid).order("position", { ascending: true }); if (error) throw error; return data || []; } return ensureDemo().stages.filter((st) => st.company_id === cid).sort((a, b) => a.position - b.position); }
  async function createPipeline(cid, { name, product_id, stagesList }) {
    const names = (stagesList && stagesList.length) ? stagesList : ["Lead Capture", "Qualification", "Proposal", "Closed Won"];
    const colors = ["#f59e0b", "#818cf8", "#a855f7", "#10b981"];
    if (mode === "supabase") { const { data: pipe, error } = await sb.from("nexora_pipelines").insert([{ company_id: cid, product_id: product_id || null, name: name.trim() }]).select().single(); if (error) throw error; await sb.from("nexora_stages").insert(names.map((n, i) => ({ company_id: cid, pipeline_id: pipe.id, name: n.trim(), position: i + 1, color: colors[i % colors.length] }))); return pipe; }
    const s = ensureDemo(), pipe = { id: uuid(), company_id: cid, product_id: product_id || null, name: name.trim() }; s.pipelines.push(pipe); names.forEach((n, i) => s.stages.push({ id: uuid(), company_id: cid, pipeline_id: pipe.id, name: n.trim(), position: i + 1, color: colors[i % colors.length] })); saveDemo(s); return pipe;
  }
  async function addStage(cid, pipelineId, name, color) {
    const pos = (await fetchStages(cid)).filter((x) => x.pipeline_id === pipelineId).length + 1;
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").insert([{ company_id: cid, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#a855f7" }]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { id: uuid(), company_id: cid, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#a855f7" }; s.stages.push(c); saveDemo(s); return c;
  }
  async function fetchForms(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_forms").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemo().forms.filter((f) => f.company_id === cid); }
  async function fetchFormById(fid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_forms").select("*").eq("id", fid).maybeSingle(); if (error) throw error; return data; } return ensureDemo().forms.find((f) => f.id === fid); }
  async function saveForm(cid, p) { const rec = { company_id: cid, product_id: p.product_id || null, pipeline_id: p.pipeline_id || null, name: p.name.trim(), description: (p.description || "").trim(), fields: Array.isArray(p.fields) ? p.fields : [], stage_id: p.stage_id || null, status: p.status || "draft", settings: p.settings || {} }; if (mode === "supabase") { const { data, error } = p.id ? await sb.from("nexora_forms").update(rec).eq("id", p.id).select().single() : await sb.from("nexora_forms").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: p.id || uuid() }; s.forms.unshift(c); saveDemo(s); return c; }
  async function deleteForm(id) { if (mode === "supabase") { await sb.from("nexora_forms").delete().eq("id", id); return true; } const s = ensureDemo(); s.forms = s.forms.filter((f) => f.id !== id); saveDemo(s); return true; }
  async function fetchLeads(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemo().leads.filter((l) => l.company_id === cid); }
  async function createLead(cid, p) { const rec = { company_id: cid, product_id: p.product_id || null, pipeline_id: p.pipeline_id || null, stage_id: p.stage_id || null, form_id: p.form_id || null, name: p.name.trim(), phone: (p.phone || "").trim(), email: (p.email || "").trim(), source: p.source || "Manual", deal_value: Number(p.deal_value || 0), priority: p.priority || "Medium", assigned_type: "ai", assigned_name: "AI Agent", ai_mode: "hybrid", notes: p.notes || "", custom_fields: p.custom_fields || {} }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.leads.unshift(c); saveDemo(s); return c; }
  async function updateLead(id, u) { const patch = { ...u, updated_at: new Date().toISOString() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").update(patch).eq("id", id).select().single(); if (error) throw error; return data; } const s = ensureDemo(), i = s.leads.findIndex((l) => l.id === id); if (i !== -1) s.leads[i] = { ...s.leads[i], ...patch }; saveDemo(s); return s.leads[i]; }
  async function deleteLead(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_leads").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemo(); s.leads = s.leads.filter((l) => l.id !== id); saveDemo(s); return true; }
  async function fetchInquiries(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_inquiries").select("*").eq("company_id", cid).eq("status", "open").order("updated_at", { ascending: false }); if (error) return []; return data || []; } return ensureDemo().inquiries.filter((i) => i.company_id === cid && i.status === "open"); }
  async function dismissInquiry(id) { if (mode === "supabase") { await sb.from("nexora_inquiries").update({ status: "dismissed" }).eq("id", id); return true; } const s = ensureDemo(), i = s.inquiries.find((x) => x.id === id); if (i) i.status = "dismissed"; saveDemo(s); return true; }
  async function fetchMessages(leadId, inquiryId = null, channel = null) {
    if (mode === "supabase") {
      let q = sb.from("nexora_messages").select("*").order("created_at", { ascending: true });
      if (leadId) q = q.eq("lead_id", leadId);
      else if (inquiryId) q = q.eq("inquiry_id", inquiryId);
      if (channel) q = q.eq("channel", channel);
      const { data, error } = await q; if (error) throw error; return data || [];
    }
    return ensureDemo().messages.filter((m) => (leadId ? m.lead_id === leadId : m.inquiry_id === inquiryId) && (!channel || m.channel === channel));
  }
  async function logMessage(cid, m) { const rec = { company_id: cid, lead_id: m.lead_id || null, inquiry_id: m.inquiry_id || null, channel: m.channel, direction: m.direction || "outbound", recipient: m.recipient || "", subject: m.subject || "", body: m.body, status: m.status || "sent", is_ai: Boolean(m.is_ai) }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_messages").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.messages.push(c); saveDemo(s); return c; }
  async function fetchSettings(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").select("*").eq("company_id", cid).maybeSingle(); if (error) throw error; return data ? { ...defaultSettingsObj(cid), ...data } : defaultSettingsObj(cid); } const s = ensureDemo(); return s.settings[cid] ? { ...defaultSettingsObj(cid), ...s.settings[cid] } : defaultSettingsObj(cid); }
  async function saveSettings(cid, u) { const p = { ...u, company_id: cid, updated_at: new Date().toISOString() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").upsert([p], { onConflict: "company_id" }).select().single(); if (error) throw error; return data; } const s = ensureDemo(); s.settings[cid] = { ...(s.settings[cid] || defaultSettingsObj(cid)), ...p }; saveDemo(s); return s.settings[cid]; }
  async function fetchTemplates(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_templates").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemo().templates.filter((t) => t.company_id === cid); }
  async function saveTemplate(cid, t) { const rec = { company_id: cid, channel: t.channel, name: t.name.trim(), subject: (t.subject || "").trim(), body: t.body.trim(), meta_template_name: t.meta_template_name || null, meta_category: t.meta_category || "UTILITY", meta_language: t.meta_language || "en_US", approval_status: t.approval_status || (t.channel === "whatsapp" ? "DRAFT" : "APPROVED"), param_map: t.param_map || [] }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_templates").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid() }; s.templates.unshift(c); saveDemo(s); return c; }
  async function deleteTemplate(id) { if (mode === "supabase") { await sb.from("nexora_templates").delete().eq("id", id); return true; } const s = ensureDemo(); s.templates = s.templates.filter((t) => t.id !== id); saveDemo(s); return true; }
  async function fetchActivities(cid) { if (mode === "supabase") { const { data } = await sb.from("nexora_activities").select("*").eq("company_id", cid).order("created_at", { ascending: false }).limit(25); return data || []; } return ensureDemo().activities.filter((a) => a.company_id === cid); }
  async function addActivity(cid, leadId, type, content, by = "System") { const rec = { company_id: cid, lead_id: leadId, type, content, created_by: by }; if (mode === "supabase") { const { data } = await sb.from("nexora_activities").insert([rec]).select().single(); return data; } const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.activities.unshift(c); saveDemo(s); return c; }
  async function fetchTickets(cid) { if (mode === "supabase") { const { data } = await sb.from("nexora_tickets").select("*").eq("company_id", cid).order("created_at", { ascending: false }); return data || []; } return ensureDemo().tickets.filter((t) => t.company_id === cid); }
  async function createTicket(cid, t) { const rec = { company_id: cid, ticket_code: "TKT-" + Math.floor(1000 + Math.random() * 9000), customer_name: t.customer_name.trim(), contact: t.contact || "", category: t.category || "General", description: t.description.trim(), priority: t.priority || "Medium", status: "Open" }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_tickets").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.tickets.unshift(c); saveDemo(s); return c; }
  async function updateTicket(id, u) { if (mode === "supabase") { await sb.from("nexora_tickets").update(u).eq("id", id); return true; } const s = ensureDemo(), i = s.tickets.findIndex((t) => t.id === id); if (i !== -1) s.tickets[i] = { ...s.tickets[i], ...u }; saveDemo(s); return true; }
  async function fetchFeedbacks(cid) { if (mode === "supabase") { const { data } = await sb.from("nexora_feedbacks").select("*").eq("company_id", cid).order("created_at", { ascending: false }); return data || []; } return ensureDemo().feedbacks.filter((f) => f.company_id === cid); }
  async function createFeedback(cid, f) { const rec = { company_id: cid, ticket_id: f.ticket_id || null, lead_id: f.lead_id || null, customer_name: f.customer_name.trim(), rating: Number(f.rating), comment: f.comment || "" }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_feedbacks").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.feedbacks.unshift(c); saveDemo(s); return c; }
  async function fetchWorkflows(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_workflows").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemo().workflows.filter((w) => w.company_id === cid); }
  async function saveWorkflow(cid, wf) {
    const rec = { company_id: cid, name: wf.name.trim(), trigger_type: wf.trigger_type || "new_lead", trigger_config: wf.trigger_config || {}, steps: Array.isArray(wf.steps) ? wf.steps : [], graph_data: wf.graph_data || {}, pipeline_id: wf.pipeline_id || null, active: wf.active !== false };
    if (mode === "supabase") {
      const { data, error } = wf.id ? await sb.from("nexora_workflows").update(rec).eq("id", wf.id).select().single() : await sb.from("nexora_workflows").insert([rec]).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo(); if (wf.id) { const i = s.workflows.findIndex((x) => x.id === wf.id); if (i !== -1) s.workflows[i] = { ...s.workflows[i], ...rec }; saveDemo(s); return s.workflows[i]; }
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.workflows.unshift(c); saveDemo(s); return c;
  }
  async function deleteWorkflow(id) { if (mode === "supabase") { await sb.from("nexora_workflows").delete().eq("id", id); return true; } const s = ensureDemo(); s.workflows = s.workflows.filter((w) => w.id !== id); saveDemo(s); return true; }
  async function fetchWorkflowRuns(cid) { if (mode === "supabase") { const { data } = await sb.from("nexora_workflow_runs").select("*").eq("company_id", cid).order("created_at", { ascending: false }).limit(20); return data || []; } return ensureDemo().workflow_runs.filter((r) => r.company_id === cid); }


  async function fetchBlockedContacts(cid) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_blocked_contacts").select("*").eq("company_id", cid).order("created_at", { ascending: false });
      if (error) return [];
      return data || [];
    }
    const s = ensureDemo(); s.blocked = s.blocked || [];
    return s.blocked.filter((b) => b.company_id === cid);
  }
  async function blockContact(cid, { channel = "whatsapp", contact_value, reason = "Blocked by user" }) {
    const clean = channel === "email" ? String(contact_value || "").trim().toLowerCase() : String(contact_value || "").replace(/[^0-9]/g, "");
    if (!clean) return null;
    const rec = { company_id: cid, channel, contact_value: clean, reason };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_blocked_contacts").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemo(); s.blocked = s.blocked || [];
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.blocked.unshift(c); saveDemo(s); return c;
  }
  async function unblockContact(id) {
    if (mode === "supabase") { await sb.from("nexora_blocked_contacts").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.blocked = (s.blocked || []).filter((b) => b.id !== id); saveDemo(s); return true;
  }
  async function setLeadHidden(id, isHidden = true) {
    return updateLead(id, { is_hidden: !!isHidden });
  }
  async function setInquiryHidden(id, isHidden = true) {
    if (mode === "supabase") { await sb.from("nexora_inquiries").update({ is_hidden: !!isHidden }).eq("id", id); return true; }
    const s = ensureDemo(); const i = s.inquiries.find((x) => x.id === id); if (i) i.is_hidden = !!isHidden; saveDemo(s); return true;
  }
  async function fetchFormSubmissions(formId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_form_submissions").select("*").eq("form_id", formId).order("created_at", { ascending: false }).limit(100);
      if (error) return [];
      return data || [];
    }
    const s = ensureDemo(); s.form_submissions = s.form_submissions || [];
    return s.form_submissions.filter((x) => x.form_id === formId);
  }
  async function saveFormSubmission(cid, { form_id, lead_id = null, payload = {} }) {
    const rec = { company_id: cid, form_id, lead_id, payload };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_form_submissions").insert([rec]).select().single();
      if (error) return null;
      return data;
    }
    const s = ensureDemo(); s.form_submissions = s.form_submissions || [];
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.form_submissions.unshift(c); saveDemo(s); return c;
  }

  return {
    init, fetchBlockedContacts, blockContact, unblockContact, setLeadHidden, setInquiryHidden, fetchFormSubmissions, saveFormSubmission, getMode, getEnv, fetchCompanies, createCompany, fetchUsers, createUser, deleteUser,
    fetchProducts, createProduct, deleteProduct, fetchPipelines, fetchStages, createPipeline, addStage,
    fetchForms, fetchFormById, saveForm, deleteForm, fetchLeads, createLead, updateLead, deleteLead,
    fetchInquiries, dismissInquiry, fetchMessages, logMessage, fetchSettings, saveSettings,
    fetchTemplates, saveTemplate, deleteTemplate, fetchActivities, addActivity,
    fetchTickets, createTicket, updateTicket, fetchFeedbacks, createFeedback,
    fetchWorkflows, saveWorkflow, deleteWorkflow, fetchWorkflowRuns
  };
})();
