/**
 * NexusCRM V4 — Resilient Multi-Tenant Data Layer + Dynamic AI/Employee Assignment Engine
 */
window.NexoraDB = (function () {
  const LS_KEY = "nexus_v4_demo_store";
  let sb = null;
  let mode = "demo";

  function getEnv() {
    const cfg = window.NEXORA_CONFIG || {};
    return { url: String(cfg.SUPABASE_URL || "").trim(), key: String(cfg.SUPABASE_ANON_KEY || "").trim() };
  }

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36);
  }

  function init() {
    const { url, key } = getEnv();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try { sb = window.supabase.createClient(url, key); mode = "supabase"; }
      catch (e) { console.error("Supabase init failed -> Demo Mode:", e); sb = null; mode = "demo"; }
    } else {
      sb = null; mode = "demo"; ensureDemoStore();
    }
    return mode;
  }

  function getMode() { return mode; }

  function defaultSettingsObj(companyId, companyName = "NexusCRM Corp") {
    return {
      company_id: companyId, wp_phone_id: "", wp_access_token: "", wp_verify_token: "nexora_verify_123", wp_api_version: "v26.0",
      mail_provider: "gmail_smtp", gmail_user: "", gmail_app_password: "", mail_from_name: companyName + " Team", mail_webhook_url: "",
      ai_provider: "gemini", ai_api_key: "", ai_model: "gemini-4-hydrogen", ai_business_name: companyName,
      ai_knowledge_base: "We offer multi-product solutions with fast onboarding and dedicated support.",
      ai_tone: "Professional, modern, and concise", ai_auto_reply: true, n8n_webhook_url: "", round_robin_index: 0,
      dynamic_variables: [
        { key: "company_name", value: companyName, label: "Company Name" },
        { key: "support_phone", value: "+91 98765 43210", label: "Support Phone" },
        { key: "booking_link", value: "https://cal.com/nexus-demo", label: "Booking Link" }
      ]
    };
  }

  function ensureDemoStore() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
    const now = new Date().toISOString();
    const c1 = "comp-demo-1", uAdmin = "user-admin-1", uEmp1 = "user-emp-1", uEmp2 = "user-emp-2";
    const p1 = "prod-1", p2 = "prod-2", pipe1 = "pipe-1", pipe2 = "pipe-2", f1 = "form-1", f2 = "form-2";
    const store = {
      companies: [{ id: c1, name: "NexusCRM Demo Corp", industry: "Real Estate & SaaS", plan: "Enterprise", status: "Active", created_at: now }],
      users: [
        { id: "user-super-1", company_id: null, name: "Platform Super Admin", email: "super@nexora.io", password: "admin123", role: "super_admin", department: "Platform", designation: "Super Admin", skills: "All", active: true, created_at: now },
        { id: uAdmin, company_id: c1, name: "Pranav Patel", email: "admin@nexora.io", password: "admin123", role: "company_admin", department: "Management", designation: "Company Admin", skills: "Management", active: true, created_at: now },
        { id: uEmp1, company_id: c1, name: "Aarav Mehta", email: "aarav@nexora.io", password: "emp123", role: "employee", department: "Sales", designation: "Senior Sales Exec", skills: "Real Estate", active: true, created_at: now },
        { id: uEmp2, company_id: c1, name: "Neha Desai", email: "neha@nexora.io", password: "emp123", role: "employee", department: "Sales", designation: "SaaS Specialist", skills: "SaaS", active: true, created_at: now }
      ],
      products: [
        { id: p1, company_id: c1, name: "Skyline 3BHK Residences", category: "Real Estate", price: 6500000, color: "#6366f1", description: "Luxury 3 BHK apartments", created_at: now },
        { id: p2, company_id: c1, name: "Nexus Cloud SaaS", category: "Software", price: 48000, color: "#a855f7", description: "Annual CRM automation suite", created_at: now }
      ],
      pipelines: [
        { id: pipe1, company_id: c1, product_id: p1, name: "Real Estate Pipeline", description: "Site visit to booking", created_at: now },
        { id: pipe2, company_id: c1, product_id: p2, name: "SaaS Demo Pipeline", description: "Inbound demo to subscription", created_at: now }
      ],
      stages: [
        { id: "st-1", company_id: c1, pipeline_id: pipe1, name: "New Inquiry", position: 1, color: "#6366f1" },
        { id: "st-2", company_id: c1, pipeline_id: pipe1, name: "Site Visit", position: 2, color: "#8b5cf6" },
        { id: "st-3", company_id: c1, pipeline_id: pipe1, name: "Proposal", position: 3, color: "#a855f7" },
        { id: "st-4", company_id: c1, pipeline_id: pipe1, name: "Negotiation", position: 4, color: "#f59e0b" },
        { id: "st-5", company_id: c1, pipeline_id: pipe1, name: "Closed Won", position: 5, color: "#34d399" },
        { id: "st-6", company_id: c1, pipeline_id: pipe2, name: "New Signup", position: 1, color: "#6366f1" },
        { id: "st-7", company_id: c1, pipeline_id: pipe2, name: "AI Qualified", position: 2, color: "#a855f7" },
        { id: "st-8", company_id: c1, pipeline_id: pipe2, name: "Live Demo", position: 3, color: "#f59e0b" },
        { id: "st-9", company_id: c1, pipeline_id: pipe2, name: "Subscribed", position: 4, color: "#34d399" }
      ],
      forms: [
        { id: f1, company_id: c1, product_id: p1, pipeline_id: pipe1, name: "Property Site Visit Form", description: "Book a private tour.", accent_color: "#6366f1", submit_label: "Book Site Visit", submissions_count: 2, fields: [
          { key: "bhk_type", label: "BHK Type", type: "select", placeholder: "Select BHK", options: "2 BHK, 3 BHK, 4 BHK", required: true },
          { key: "preferred_area", label: "Preferred Area", type: "text", placeholder: "e.g. Gotri, Alkapuri", required: true }
        ], created_at: now },
        { id: f2, company_id: c1, product_id: p2, pipeline_id: pipe2, name: "SaaS Demo Form", description: "Request a live walkthrough.", accent_color: "#a855f7", submit_label: "Request Demo", submissions_count: 1, fields: [
          { key: "team_size", label: "Team Size", type: "select", placeholder: "Select size", options: "1-10, 11-50, 51+", required: true },
          { key: "current_tool", label: "Current CRM", type: "text", placeholder: "e.g. Excel, Zoho", required: false }
        ], created_at: now }
      ],
      assignment_rules: [
        { id: "rule-1", company_id: c1, name: "High-Value Property -> Aarav", priority_order: 1, product_id: p1, min_deal_value: 5000000, source_match: "", strategy: "specific_employee", target_user_id: uEmp1, active: true },
        { id: "rule-2", company_id: c1, name: "SaaS Inquiries -> AI Agent", priority_order: 2, product_id: p2, min_deal_value: 0, source_match: "", strategy: "ai_agent", target_user_id: null, active: true }
      ],
      leads: [
        { id: "lead-1", company_id: c1, product_id: p1, pipeline_id: pipe1, stage_id: "st-1", form_id: f1, name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com", source: "Property Site Visit Form", deal_value: 6500000, priority: "High", assigned_type: "employee", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", ai_mode: "hybrid", notes: "Interested in 3 BHK", custom_fields: { bhk_type: "3 BHK", preferred_area: "Gotri" }, created_at: now, updated_at: now },
        { id: "lead-2", company_id: c1, product_id: p1, pipeline_id: pipe1, stage_id: "st-3", form_id: f1, name: "Priya Shah", phone: "+919898054321", email: "priya@example.com", source: "Property Site Visit Form", deal_value: 8200000, priority: "Urgent", assigned_type: "employee", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", ai_mode: "human", notes: "Budget verified", custom_fields: { bhk_type: "4 BHK", preferred_area: "Alkapuri" }, created_at: now, updated_at: now },
        { id: "lead-3", company_id: c1, product_id: p2, pipeline_id: pipe2, stage_id: "st-6", form_id: f2, name: "Vikram Joshi", phone: "+919825099887", email: "vikram@techcorp.in", source: "SaaS Demo Form", deal_value: 48000, priority: "Medium", assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai", notes: "Needs WhatsApp automation", custom_fields: { team_size: "11-50", current_tool: "Excel" }, created_at: now, updated_at: now }
      ],
      activities: [{ id: "act-1", company_id: c1, lead_id: "lead-1", type: "note", content: "Rahul Sharma submitted Property Site Visit Form", created_by: "Form Engine", created_at: now }],
      settings: { [c1]: defaultSettingsObj(c1, "NexusCRM Demo Corp") },
      templates: [
        { id: "tpl-1", company_id: c1, channel: "whatsapp", category: "Welcome", name: "Product Welcome", waba_template_name: "welcome_lead", subject: "", body: "Hi {{customer_name}}, thanks for inquiring about {{product_name}} at {{company_name}}! Book here: {{booking_link}}" },
        { id: "tpl-2", company_id: c1, channel: "email", category: "Welcome", name: "Welcome Email", waba_template_name: "", subject: "Regarding {{product_name}} — {{company_name}}", body: "Hi {{customer_name}},\n\nThanks for reaching out about {{product_name}}.\nBook a quick demo: {{booking_link}}\n\nBest,\n{{assigned_to}}" }
      ],
      messages: [
        { id: "msg-1", company_id: c1, lead_id: "lead-3", channel: "whatsapp", direction: "inbound", recipient: "+919825099887", subject: "", body: "Hi! Does NexusCRM support multiple product pipelines?", status: "received", is_ai: false, created_at: now },
        { id: "msg-2", company_id: c1, lead_id: "lead-3", channel: "whatsapp", direction: "outbound", recipient: "+919825099887", subject: "", body: "Yes Vikram! Unlimited pipelines & dynamic forms per product. Want a demo?", status: "sent", is_ai: true, created_at: now }
      ],
      tickets: [{ id: "tkt-1", company_id: c1, ticket_code: "TKT-1042", lead_id: "lead-1", customer_name: "Rahul Sharma", contact: "+919876543210", category: "Documents", description: "Need floor plan PDF on WhatsApp.", priority: "High", status: "Open", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", created_at: now }],
      feedbacks: [{ id: "fb-1", company_id: c1, ticket_id: "tkt-1", lead_id: "lead-2", customer_name: "Priya Shah", rating: 5, comment: "Instant WhatsApp response and super smooth demo!", created_at: now }]
    };
    localStorage.setItem(LS_KEY, JSON.stringify(store));
    return store;
  }

  function saveDemo(store) { localStorage.setItem(LS_KEY, JSON.stringify(store)); }

  async function login(email, password) {
    const ce = String(email || "").trim().toLowerCase(), cp = String(password || "").trim();
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_users").select("*").ilike("email", ce).eq("password", cp).eq("active", true).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Invalid email or password.");
      return data;
    }
    const u = ensureDemoStore().users.find((x) => x.email.toLowerCase() === ce && x.password === cp && x.active);
    if (!u) throw new Error("Invalid email or password.");
    return u;
  }

  async function fetchCompanies() {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_companies").select("*").order("created_at", { ascending: false }); if (error) throw error; return data || []; }
    return ensureDemoStore().companies;
  }

  async function createCompanyWithAdmin({ name, industry, plan, adminName, adminEmail, adminPassword }) {
    if (mode === "supabase") {
      const { data: comp, error: e1 } = await sb.from("nexora_companies").insert([{ name, industry, plan }]).select().single(); if (e1) throw e1;
      await sb.from("nexora_settings").insert([{ company_id: comp.id, ai_business_name: name }]);
      const { error: e2 } = await sb.from("nexora_users").insert([{ company_id: comp.id, name: adminName, email: adminEmail.toLowerCase(), password: adminPassword, role: "company_admin", department: "Management", designation: "Company Admin" }]); if (e2) throw e2;
      const { data: prod } = await sb.from("nexora_products").insert([{ company_id: comp.id, name: "Core Product", category: industry || "General", price: 25000, color: "#6366f1" }]).select().single();
      const { data: pipe } = await sb.from("nexora_pipelines").insert([{ company_id: comp.id, product_id: prod?.id || null, name: "Main Sales Pipeline" }]).select().single();
      if (pipe?.id) {
        await sb.from("nexora_stages").insert([
          { company_id: comp.id, pipeline_id: pipe.id, name: "New Inquiry", position: 1, color: "#6366f1" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Qualified", position: 2, color: "#a855f7" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Proposal", position: 3, color: "#f59e0b" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Closed Won", position: 4, color: "#34d399" }
        ]);
      }
      return comp;
    }
    const s = ensureDemoStore();
    const comp = { id: uuid(), name, industry, plan, status: "Active", created_at: new Date().toISOString() };
    s.companies.unshift(comp); s.settings[comp.id] = defaultSettingsObj(comp.id, name);
    s.users.push({ id: uuid(), company_id: comp.id, name: adminName, email: adminEmail.toLowerCase(), password: adminPassword, role: "company_admin", department: "Management", designation: "Company Admin", skills: "", active: true, created_at: new Date().toISOString() });
    const prod = { id: uuid(), company_id: comp.id, name: "Core Product", category: industry || "General", price: 25000, color: "#6366f1", description: "", created_at: new Date().toISOString() };
    const pipe = { id: uuid(), company_id: comp.id, product_id: prod.id, name: "Main Sales Pipeline", description: "", created_at: new Date().toISOString() };
    s.products.push(prod); s.pipelines.push(pipe);
    ["New Inquiry|#6366f1", "Qualified|#a855f7", "Proposal|#f59e0b", "Closed Won|#34d399"].forEach((x, i) => { const [n, c] = x.split("|"); s.stages.push({ id: uuid(), company_id: comp.id, pipeline_id: pipe.id, name: n, position: i + 1, color: c }); });
    saveDemo(s); return comp;
  }

  async function fetchUsers(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().users.filter((u) => u.company_id === cid); }
  async function createUser(cid, p) { const rec = { company_id: cid, name: p.name.trim(), email: p.email.trim().toLowerCase(), password: p.password.trim(), role: p.role || "employee", department: p.department || "Sales", designation: p.designation || "Executive", skills: p.skills || "", active: true }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(); if (s.users.some((u) => u.email === rec.email)) throw new Error("Email already exists."); const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.users.unshift(c); saveDemo(s); return c; }
  async function deleteUser(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_users").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.users = s.users.filter((u) => u.id !== id); saveDemo(s); return true; }

  async function fetchProducts(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().products.filter((p) => p.company_id === cid); }
  async function createProduct(cid, p) { const rec = { company_id: cid, name: p.name.trim(), category: p.category || "General", price: Number(p.price || 0), color: p.color || "#6366f1", description: (p.description || "").trim() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(); const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.products.unshift(c); saveDemo(s); return c; }
  async function deleteProduct(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_products").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.products = s.products.filter((p) => p.id !== id); saveDemo(s); return true; }

  async function fetchPipelines(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_pipelines").select("*").eq("company_id", cid).order("created_at", { ascending: true }); if (error) throw error; return data || []; } return ensureDemoStore().pipelines.filter((p) => p.company_id === cid); }
  async function fetchStages(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").select("*").eq("company_id", cid).order("position", { ascending: true }); if (error) throw error; return data || []; } return ensureDemoStore().stages.filter((st) => st.company_id === cid).sort((a, b) => a.position - b.position); }
  async function createPipeline(cid, { name, product_id, stagesList }) {
    const names = (stagesList && stagesList.length) ? stagesList : ["New Inquiry", "Qualified", "Proposal", "Negotiation", "Closed Won"];
    const colors = ["#6366f1", "#8b5cf6", "#a855f7", "#f59e0b", "#34d399", "#06b6d4"];
    if (mode === "supabase") {
      const { data: pipe, error } = await sb.from("nexora_pipelines").insert([{ company_id: cid, product_id: product_id || null, name: name.trim() }]).select().single(); if (error) throw error;
      await sb.from("nexora_stages").insert(names.map((n, i) => ({ company_id: cid, pipeline_id: pipe.id, name: n.trim(), position: i + 1, color: colors[i % colors.length] })));
      return pipe;
    }
    const s = ensureDemoStore(), pipe = { id: uuid(), company_id: cid, product_id: product_id || null, name: name.trim(), created_at: new Date().toISOString() };
    s.pipelines.push(pipe); names.forEach((n, i) => s.stages.push({ id: uuid(), company_id: cid, pipeline_id: pipe.id, name: n.trim(), position: i + 1, color: colors[i % colors.length] }));
    saveDemo(s); return pipe;
  }
  async function addStage(cid, pipelineId, name, color) {
    const pos = (await fetchStages(cid)).filter((x) => x.pipeline_id === pipelineId).length + 1;
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").insert([{ company_id: cid, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#a855f7" }]).select().single(); if (error) throw error; return data; }
    const s = ensureDemoStore(), c = { id: uuid(), company_id: cid, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#a855f7" }; s.stages.push(c); saveDemo(s); return c;
  }

  async function fetchForms(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_forms").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().forms.filter((f) => f.company_id === cid); }
  async function fetchFormById(formId) { if (mode === "supabase") { const q = formId ? sb.from("nexora_forms").select("*").eq("id", formId).maybeSingle() : sb.from("nexora_forms").select("*").limit(1).maybeSingle(); const { data, error } = await q; if (error) throw error; return data; } const s = ensureDemoStore(); return formId ? s.forms.find((f) => f.id === formId) : s.forms[0]; }
  async function saveForm(cid, p) {
    const rec = { company_id: cid, product_id: p.product_id || null, pipeline_id: p.pipeline_id || null, name: p.name.trim(), description: (p.description || "").trim(), accent_color: p.accent_color || "#6366f1", submit_label: (p.submit_label || "Submit Inquiry").trim(), fields: Array.isArray(p.fields) ? p.fields : [] };
    if (mode === "supabase") { if (p.id) { const { data, error } = await sb.from("nexora_forms").update(rec).eq("id", p.id).select().single(); if (error) throw error; return data; } const { data, error } = await sb.from("nexora_forms").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemoStore(); if (p.id) { const i = s.forms.findIndex((f) => f.id === p.id); if (i !== -1) s.forms[i] = { ...s.forms[i], ...rec }; saveDemo(s); return s.forms[i]; }
    const c = { ...rec, id: uuid(), submissions_count: 0, created_at: new Date().toISOString() }; s.forms.unshift(c); saveDemo(s); return c;
  }
  async function deleteForm(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_forms").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.forms = s.forms.filter((f) => f.id !== id); saveDemo(s); return true; }

  async function fetchAssignmentRules(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_assignment_rules").select("*").eq("company_id", cid).order("priority_order", { ascending: true }); if (error) throw error; return data || []; } return ensureDemoStore().assignment_rules.filter((r) => r.company_id === cid).sort((a, b) => a.priority_order - b.priority_order); }
  async function createAssignmentRule(cid, p) { const rec = { company_id: cid, name: p.name.trim(), priority_order: Number(p.priority_order || 1), product_id: p.product_id || null, min_deal_value: Number(p.min_deal_value || 0), source_match: (p.source_match || "").trim(), strategy: p.strategy, target_user_id: p.target_user_id || null, active: true }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_assignment_rules").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.assignment_rules.push(c); saveDemo(s); return c; }
  async function deleteAssignmentRule(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_assignment_rules").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.assignment_rules = s.assignment_rules.filter((r) => r.id !== id); saveDemo(s); return true; }

  async function resolveAssignment(cid, leadData) {
    const [rules, users, leads, settings] = await Promise.all([
      fetchAssignmentRules(cid).catch(() => []), fetchUsers(cid).catch(() => []),
      fetchLeads(cid).catch(() => []), fetchSettings(cid).catch(() => defaultSettingsObj(cid))
    ]);
    const emps = users.filter((u) => u.active && (u.role === "employee" || u.role === "company_admin"));
    const matched = rules.filter((r) => r.active).find((r) => (!r.product_id || r.product_id === leadData.product_id) && Number(leadData.deal_value || 0) >= Number(r.min_deal_value || 0) && (!r.source_match || String(leadData.source || "").toLowerCase().includes(r.source_match.toLowerCase())));
    if (!matched || matched.strategy === "ai_agent") return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: matched ? "ai" : "hybrid", rule_name: matched?.name || "Default AI" };
    if (matched.strategy === "specific_employee" && matched.target_user_id) { const e = emps.find((u) => u.id === matched.target_user_id); if (e) return { assigned_type: "employee", assigned_user_id: e.id, assigned_name: e.name, ai_mode: "hybrid", rule_name: matched.name }; }
    if (!emps.length) return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai", rule_name: matched.name };
    if (matched.strategy === "least_loaded") {
      const cnt = {}; emps.forEach((e) => { cnt[e.id] = 0; }); leads.forEach((l) => { if (l.assigned_user_id && cnt[l.assigned_user_id] !== undefined) cnt[l.assigned_user_id]++; });
      emps.sort((a, b) => cnt[a.id] - cnt[b.id]);
      return { assigned_type: "employee", assigned_user_id: emps[0].id, assigned_name: emps[0].name, ai_mode: "hybrid", rule_name: matched.name };
    }
    const idx = Number(settings.round_robin_index || 0) % emps.length;
    await saveSettings(cid, { round_robin_index: idx + 1 }).catch(() => {});
    return { assigned_type: "employee", assigned_user_id: emps[idx].id, assigned_name: emps[idx].name, ai_mode: "hybrid", rule_name: matched.name };
  }

  async function fetchLeads(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().leads.filter((l) => l.company_id === cid); }
  async function createLead(cid, p, runAuto = true) {
    let a = { assigned_type: p.assigned_type || "unassigned", assigned_user_id: p.assigned_user_id || null, assigned_name: p.assigned_name || "Unassigned", ai_mode: p.ai_mode || "hybrid", rule_name: null };
    if (runAuto && (!p.assigned_type || p.assigned_type === "auto")) a = await resolveAssignment(cid, p);
    const rec = { company_id: cid, product_id: p.product_id || null, pipeline_id: p.pipeline_id || null, stage_id: p.stage_id || null, form_id: p.form_id || null, name: p.name.trim(), phone: (p.phone || "").trim(), email: (p.email || "").trim(), source: p.source || "Manual", deal_value: Number(p.deal_value || 0), priority: p.priority || "Medium", assigned_type: a.assigned_type, assigned_user_id: a.assigned_user_id, assigned_name: a.assigned_name, ai_mode: a.ai_mode, notes: (p.notes || "").trim(), custom_fields: p.custom_fields || {} };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_leads").insert([rec]).select().single(); if (error) throw error;
      if (p.form_id) { const f = await fetchFormById(p.form_id).catch(() => null); if (f) await sb.from("nexora_forms").update({ submissions_count: Number(f.submissions_count || 0) + 1 }).eq("id", f.id); }
      return { lead: data, rule_name: a.rule_name };
    }
    const s = ensureDemoStore(), created = { ...rec, id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    s.leads.unshift(created); if (p.form_id) { const f = s.forms.find((x) => x.id === p.form_id); if (f) f.submissions_count = Number(f.submissions_count || 0) + 1; }
    saveDemo(s); return { lead: created, rule_name: a.rule_name };
  }
  async function updateLead(id, u) { const patch = { ...u, updated_at: new Date().toISOString() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").update(patch).eq("id", id).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), i = s.leads.findIndex((l) => l.id === id); if (i !== -1) s.leads[i] = { ...s.leads[i], ...patch }; saveDemo(s); return s.leads[i]; }
  async function deleteLead(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_leads").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.leads = s.leads.filter((l) => l.id !== id); saveDemo(s); return true; }

  async function fetchActivities(cid, leadId = null) { if (mode === "supabase") { let q = sb.from("nexora_activities").select("*").eq("company_id", cid).order("created_at", { ascending: false }).limit(30); if (leadId) q = q.eq("lead_id", leadId); const { data, error } = await q; if (error) throw error; return data || []; } const all = ensureDemoStore().activities.filter((a) => a.company_id === cid); return leadId ? all.filter((a) => a.lead_id === leadId) : all.slice(0, 30); }
  async function addActivity(cid, leadId, type, content, by = "System") { const rec = { company_id: cid, lead_id: leadId, type: type || "note", content: content.trim(), created_by: by }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_activities").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.activities.unshift(c); saveDemo(s); return c; }

  async function fetchSettings(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").select("*").eq("company_id", cid).maybeSingle(); if (error) throw error; return data ? { ...defaultSettingsObj(cid), ...data } : defaultSettingsObj(cid); } const s = ensureDemoStore(); return s.settings[cid] ? { ...defaultSettingsObj(cid), ...s.settings[cid] } : defaultSettingsObj(cid); }
  async function saveSettings(cid, u) { const p = { ...u, company_id: cid, updated_at: new Date().toISOString() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").upsert([p], { onConflict: "company_id" }).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(); s.settings[cid] = { ...(s.settings[cid] || defaultSettingsObj(cid)), ...p }; saveDemo(s); return s.settings[cid]; }

  async function fetchTemplates(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_templates").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().templates.filter((t) => t.company_id === cid); }
  async function saveTemplate(cid, t) { const rec = { company_id: cid, channel: t.channel, category: t.category || "General", name: t.name.trim(), waba_template_name: (t.waba_template_name || "").trim(), subject: (t.subject || "").trim(), body: t.body.trim() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_templates").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.templates.unshift(c); saveDemo(s); return c; }
  async function deleteTemplate(id) { if (mode === "supabase") { const { error } = await sb.from("nexora_templates").delete().eq("id", id); if (error) throw error; return true; } const s = ensureDemoStore(); s.templates = s.templates.filter((t) => t.id !== id); saveDemo(s); return true; }

  async function fetchMessages(leadId) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_messages").select("*").eq("lead_id", leadId).order("created_at", { ascending: true }); if (error) throw error; return data || []; } return ensureDemoStore().messages.filter((m) => m.lead_id === leadId); }
  async function logMessage(cid, m) { const rec = { company_id: cid, lead_id: m.lead_id || null, channel: m.channel, direction: m.direction || "outbound", recipient: m.recipient || "", subject: m.subject || "", body: m.body, status: m.status || "sent", is_ai: Boolean(m.is_ai) }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_messages").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.messages.push(c); saveDemo(s); return c; }

  async function fetchTickets(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_tickets").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().tickets.filter((t) => t.company_id === cid); }
  async function createTicket(cid, t) { const rec = { company_id: cid, ticket_code: "TKT-" + Math.floor(1000 + Math.random() * 9000), lead_id: t.lead_id || null, customer_name: t.customer_name.trim(), contact: (t.contact || "").trim(), category: t.category || "General", description: t.description.trim(), priority: t.priority || "Medium", status: "Open", assigned_user_id: t.assigned_user_id || null, assigned_name: t.assigned_name || "Support Team" }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_tickets").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.tickets.unshift(c); saveDemo(s); return c; }
  async function updateTicket(id, u) { if (u.status === "Resolved" && !u.resolved_at) u.resolved_at = new Date().toISOString(); if (mode === "supabase") { const { data, error } = await sb.from("nexora_tickets").update(u).eq("id", id).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), i = s.tickets.findIndex((t) => t.id === id); if (i !== -1) s.tickets[i] = { ...s.tickets[i], ...u }; saveDemo(s); return s.tickets[i]; }

  async function fetchFeedbacks(cid) { if (mode === "supabase") { const { data, error } = await sb.from("nexora_feedbacks").select("*").eq("company_id", cid).order("created_at", { ascending: false }); if (error) throw error; return data || []; } return ensureDemoStore().feedbacks.filter((f) => f.company_id === cid); }
  async function createFeedback(cid, f) { const rec = { company_id: cid, ticket_id: f.ticket_id || null, lead_id: f.lead_id || null, customer_name: f.customer_name.trim(), rating: Number(f.rating), comment: (f.comment || "").trim() }; if (mode === "supabase") { const { data, error } = await sb.from("nexora_feedbacks").insert([rec]).select().single(); if (error) throw error; return data; } const s = ensureDemoStore(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.feedbacks.unshift(c); saveDemo(s); return c; }

  return {
    init, getMode, getEnv, login, fetchCompanies, createCompanyWithAdmin,
    fetchUsers, createUser, deleteUser, fetchProducts, createProduct, deleteProduct,
    fetchPipelines, fetchStages, createPipeline, addStage, fetchForms, fetchFormById, saveForm, deleteForm,
    fetchAssignmentRules, createAssignmentRule, deleteAssignmentRule, resolveAssignment,
    fetchLeads, createLead, updateLead, deleteLead, fetchActivities, addActivity,
    fetchSettings, saveSettings, fetchTemplates, saveTemplate, deleteTemplate,
    fetchMessages, logMessage, fetchTickets, createTicket, updateTicket, fetchFeedbacks, createFeedback
  };
})();
