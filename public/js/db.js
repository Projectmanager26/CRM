/**
 * NEXORA CRM V3.0 — Multi-Tenant Data Layer + Dynamic Assignment Engine
 * Supports Supabase PostgreSQL (via Vercel Env Vars) + Instant Local Demo Fallback.
 */
window.NexoraDB = (function () {
  const LS_KEY = "nexora_v3_demo_store";
  let sb = null;
  let mode = "demo";

  function getEnv() {
    const cfg = window.NEXORA_CONFIG || {};
    return {
      url: String(cfg.SUPABASE_URL || "").trim(),
      key: String(cfg.SUPABASE_ANON_KEY || "").trim()
    };
  }

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36);
  }

  function init() {
    const { url, key } = getEnv();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try {
        sb = window.supabase.createClient(url, key);
        mode = "supabase";
      } catch (e) {
        console.error("Supabase init failed, using Demo Mode:", e);
        sb = null;
        mode = "demo";
      }
    } else {
      sb = null;
      mode = "demo";
      ensureDemoStore();
    }
    return mode;
  }

  function getMode() { return mode; }

  function defaultSettingsObj(companyId, companyName = "NEXORA Solutions") {
    return {
      company_id: companyId,
      wp_phone_id: "",
      wp_access_token: "",
      wp_verify_token: "nexora_verify_123",
      wp_api_version: "v26.0",
      mail_provider: "gmail_smtp",
      gmail_user: "",
      gmail_app_password: "",
      mail_from_name: companyName + " Team",
      mail_webhook_url: "",
      ai_provider: "gemini",
      ai_api_key: "",
      ai_model: "gemini-4-hydrogen",
      ai_business_name: companyName,
      ai_knowledge_base: "We offer multi-product solutions with fast onboarding and dedicated support.",
      ai_tone: "Professional, modern, and concise",
      ai_auto_reply: true,
      n8n_webhook_url: "",
      round_robin_index: 0,
      dynamic_variables: [
        { key: "company_name", value: companyName, label: "Company Name" },
        { key: "support_phone", value: "+91 98765 43210", label: "Support Phone" },
        { key: "booking_link", value: "https://cal.com/nexora-demo", label: "Booking Link" }
      ]
    };
  }

  function ensureDemoStore() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
    const now = new Date().toISOString();
    const c1 = "comp-demo-1";
    const uAdmin = "user-admin-1";
    const uEmp1 = "user-emp-1";
    const uEmp2 = "user-emp-2";
    const p1 = "prod-1";
    const p2 = "prod-2";
    const pipe1 = "pipe-1";
    const pipe2 = "pipe-2";
    const f1 = "form-1";
    const f2 = "form-2";

    const store = {
      companies: [
        { id: c1, name: "NEXORA Demo Corp", industry: "Real Estate & SaaS", plan: "Enterprise", status: "Active", created_at: now }
      ],
      users: [
        { id: "user-super-1", company_id: null, name: "Platform Super Admin", email: "super@nexora.io", password: "admin123", role: "super_admin", department: "Platform", designation: "Super Admin", skills: "All", active: true, created_at: now },
        { id: uAdmin, company_id: c1, name: "Pranav Patel", email: "admin@nexora.io", password: "admin123", role: "company_admin", department: "Management", designation: "Company Admin", skills: "Management", active: true, created_at: now },
        { id: uEmp1, company_id: c1, name: "Aarav Mehta", email: "aarav@nexora.io", password: "emp123", role: "employee", department: "Sales", designation: "Senior Sales Exec", skills: "Real Estate, High-Ticket", active: true, created_at: now },
        { id: uEmp2, company_id: c1, name: "Neha Desai", email: "neha@nexora.io", password: "emp123", role: "employee", department: "Sales", designation: "SaaS Specialist", skills: "SaaS, Demos", active: true, created_at: now }
      ],
      products: [
        { id: p1, company_id: c1, name: "Skyline 3BHK Residences", category: "Real Estate", price: 6500000, color: "#6366f1", description: "Luxury 3 BHK apartments", created_at: now },
        { id: p2, company_id: c1, name: "Nexora Cloud SaaS", category: "Software", price: 48000, color: "#06b6d4", description: "Annual CRM automation suite", created_at: now }
      ],
      pipelines: [
        { id: pipe1, company_id: c1, product_id: p1, name: "Real Estate Sales Pipeline", description: "Site visits to booking", created_at: now },
        { id: pipe2, company_id: c1, product_id: p2, name: "SaaS Demo Pipeline", description: "Inbound demo to subscription", created_at: now }
      ],
      stages: [
        { id: "st-1", company_id: c1, pipeline_id: pipe1, name: "New Inquiry", position: 1, color: "#3b82f6" },
        { id: "st-2", company_id: c1, pipeline_id: pipe1, name: "Site Visit", position: 2, color: "#f59e0b" },
        { id: "st-3", company_id: c1, pipeline_id: pipe1, name: "Budget Verified", position: 3, color: "#8b5cf6" },
        { id: "st-4", company_id: c1, pipeline_id: pipe1, name: "Negotiation", position: 4, color: "#ec4899" },
        { id: "st-5", company_id: c1, pipeline_id: pipe1, name: "Booked / Won", position: 5, color: "#10b981" },
        { id: "st-6", company_id: c1, pipeline_id: pipe2, name: "New Signup", position: 1, color: "#06b6d4" },
        { id: "st-7", company_id: c1, pipeline_id: pipe2, name: "AI Qualified", position: 2, color: "#8b5cf6" },
        { id: "st-8", company_id: c1, pipeline_id: pipe2, name: "Live Demo", position: 3, color: "#f59e0b" },
        { id: "st-9", company_id: c1, pipeline_id: pipe2, name: "Subscribed", position: 4, color: "#10b981" }
      ],
      forms: [
        {
          id: f1, company_id: c1, product_id: p1, pipeline_id: pipe1,
          name: "Property Site Visit Form", description: "Book a private tour of Skyline 3BHK Residences.",
          accent_color: "#6366f1", submit_label: "Book Site Visit", submissions_count: 2,
          fields: [
            { key: "bhk_type", label: "Preferred Configuration", type: "select", placeholder: "Select BHK", options: "2 BHK, 3 BHK, 4 BHK Penthouse", required: true },
            { key: "preferred_area", label: "Preferred Location", type: "text", placeholder: "e.g. Alkapuri, Gotri", required: true },
            { key: "visit_date", label: "Preferred Visit Date", type: "date", placeholder: "", required: false }
          ],
          created_at: now
        },
        {
          id: f2, company_id: c1, product_id: p2, pipeline_id: pipe2,
          name: "SaaS Enterprise Demo Form", description: "Request a personalized walkthrough of Nexora Cloud.",
          accent_color: "#06b6d4", submit_label: "Request Live Demo", submissions_count: 1,
          fields: [
            { key: "company_size", label: "Team Size", type: "select", placeholder: "Select size", options: "1-10, 11-50, 51-200, 200+", required: true },
            { key: "current_crm", label: "Current Tool / CRM", type: "text", placeholder: "e.g. Excel, Zoho, HubSpot", required: false },
            { key: "use_case", label: "Primary Goal", type: "textarea", placeholder: "WhatsApp automation, lead tracking...", required: false }
          ],
          created_at: now
        }
      ],
      assignment_rules: [
        { id: "rule-1", company_id: c1, name: "High-Value Property -> Senior Exec", priority_order: 1, product_id: p1, min_deal_value: 5000000, source_match: "", strategy: "specific_employee", target_user_id: uEmp1, active: true },
        { id: "rule-2", company_id: c1, name: "SaaS Inquiries -> AI Agent First", priority_order: 2, product_id: p2, min_deal_value: 0, source_match: "", strategy: "ai_agent", target_user_id: null, active: true },
        { id: "rule-3", company_id: c1, name: "Default Fallback -> Round Robin", priority_order: 3, product_id: null, min_deal_value: 0, source_match: "", strategy: "round_robin", target_user_id: null, active: true }
      ],
      leads: [
        { id: "lead-1", company_id: c1, product_id: p1, pipeline_id: pipe1, stage_id: "st-1", form_id: f1, name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com", source: "Property Site Visit Form", deal_value: 6500000, priority: "High", assigned_type: "employee", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", ai_mode: "hybrid", notes: "Interested in west-facing unit", custom_fields: { bhk_type: "3 BHK", preferred_area: "Gotri", visit_date: "2026-12-22" }, created_at: now, updated_at: now },
        { id: "lead-2", company_id: c1, product_id: p1, pipeline_id: pipe1, stage_id: "st-3", form_id: f1, name: "Priya Shah", phone: "+919898054321", email: "priya@example.com", source: "Property Site Visit Form", deal_value: 8200000, priority: "Urgent", assigned_type: "employee", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", ai_mode: "human", notes: "Ready for final pricing", custom_fields: { bhk_type: "4 BHK Penthouse", preferred_area: "Alkapuri", visit_date: "2026-12-24" }, created_at: now, updated_at: now },
        { id: "lead-3", company_id: c1, product_id: p2, pipeline_id: pipe2, stage_id: "st-6", form_id: f2, name: "Vikram Joshi", phone: "+919825099887", email: "vikram@techcorp.in", source: "SaaS Enterprise Demo Form", deal_value: 48000, priority: "Medium", assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai", notes: "Wants WhatsApp + Gmail sync", custom_fields: { company_size: "11-50", current_crm: "Excel", use_case: "WhatsApp AI auto-reply" }, created_at: now, updated_at: now }
      ],
      activities: [
        { id: "act-1", company_id: c1, lead_id: "lead-1", type: "note", content: "Captured via Property Site Visit Form. Auto-assigned to Aarav Mehta.", created_by: "Assignment Engine", created_at: now }
      ],
      settings: { [c1]: defaultSettingsObj(c1, "NEXORA Demo Corp") },
      templates: [
        { id: "tpl-1", company_id: c1, channel: "whatsapp", category: "Welcome", name: "Product Welcome", waba_template_name: "welcome_lead", subject: "", body: "Hello {{customer_name}}, thanks for your interest in {{product_name}} at {{company_name}}! Book a quick call: {{booking_link}}" },
        { id: "tpl-2", company_id: c1, channel: "email", category: "Welcome", name: "Personalized Follow-up", waba_template_name: "", subject: "Regarding {{product_name}} — {{company_name}}", body: "Hi {{customer_name}},\n\nThank you for reaching out about {{product_name}} (Stage: {{stage_name}}).\n\nBook a demo: {{booking_link}}\n\nBest,\n{{assigned_to}}" }
      ],
      messages: [
        { id: "msg-1", company_id: c1, lead_id: "lead-3", channel: "whatsapp", direction: "inbound", recipient: "+919825099887", subject: "", body: "Hi, does Nexora support multiple pipelines?", status: "received", is_ai: false, created_at: now },
        { id: "msg-2", company_id: c1, lead_id: "lead-3", channel: "whatsapp", direction: "outbound", recipient: "+919825099887", subject: "", body: "Hi Vikram! Yes, Nexora Cloud supports unlimited product pipelines and dynamic forms. Want to book a quick demo at https://cal.com/nexora-demo?", status: "sent", is_ai: true, created_at: now }
      ],
      tickets: [
        { id: "tkt-1", company_id: c1, ticket_code: "TKT-1042", lead_id: "lead-1", customer_name: "Rahul Sharma", contact: "+919876543210", category: "Documents", description: "Need floor plan PDF on WhatsApp.", priority: "High", status: "Open", assigned_user_id: uEmp1, assigned_name: "Aarav Mehta", created_at: now }
      ],
      feedbacks: [
        { id: "fb-1", company_id: c1, ticket_id: "tkt-1", lead_id: "lead-2", customer_name: "Priya Shah", rating: 5, comment: "Super smooth onboarding and instant WhatsApp response!", created_at: now }
      ]
    };
    localStorage.setItem(LS_KEY, JSON.stringify(store));
    return store;
  }

  function saveDemo(store) { localStorage.setItem(LS_KEY, JSON.stringify(store)); }
  function resetDemoData() { localStorage.removeItem(LS_KEY); ensureDemoStore(); }

  // ==================== AUTH & COMPANIES ====================
  async function login(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "").trim();
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_users").select("*").ilike("email", cleanEmail).eq("password", cleanPass).eq("active", true).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Invalid email or password.");
      return data;
    }
    const s = ensureDemoStore();
    const u = s.users.find((x) => x.email.toLowerCase() === cleanEmail && x.password === cleanPass && x.active);
    if (!u) throw new Error("Invalid email or password.");
    return u;
  }

  async function fetchCompanies() {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_companies").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().companies;
  }

  async function createCompanyWithAdmin({ name, industry, plan, adminName, adminEmail, adminPassword }) {
    if (mode === "supabase") {
      const { data: comp, error: e1 } = await sb.from("nexora_companies").insert([{ name, industry, plan }]).select().single();
      if (e1) throw e1;
      await sb.from("nexora_settings").insert([{ company_id: comp.id, ai_business_name: name }]);
      const { error: e2 } = await sb.from("nexora_users").insert([{
        company_id: comp.id, name: adminName, email: adminEmail.toLowerCase(), password: adminPassword,
        role: "company_admin", department: "Management", designation: "Company Admin"
      }]);
      if (e2) throw e2;
      // Create 1 default product + pipeline
      const { data: prod } = await sb.from("nexora_products").insert([{ company_id: comp.id, name: "Core Offering", category: industry, price: 25000, color: "#6366f1" }]).select().single();
      const { data: pipe } = await sb.from("nexora_pipelines").insert([{ company_id: comp.id, product_id: prod?.id || null, name: "Main Sales Pipeline" }]).select().single();
      if (pipe?.id) {
        await sb.from("nexora_stages").insert([
          { company_id: comp.id, pipeline_id: pipe.id, name: "New Lead", position: 1, color: "#3b82f6" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Qualified", position: 2, color: "#8b5cf6" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Proposal", position: 3, color: "#f59e0b" },
          { company_id: comp.id, pipeline_id: pipe.id, name: "Won", position: 4, color: "#10b981" }
        ]);
      }
      return comp;
    }
    const s = ensureDemoStore();
    const comp = { id: uuid(), name, industry, plan, status: "Active", created_at: new Date().toISOString() };
    s.companies.unshift(comp);
    s.settings[comp.id] = defaultSettingsObj(comp.id, name);
    s.users.push({ id: uuid(), company_id: comp.id, name: adminName, email: adminEmail.toLowerCase(), password: adminPassword, role: "company_admin", department: "Management", designation: "Company Admin", skills: "", active: true, created_at: new Date().toISOString() });
    const prod = { id: uuid(), company_id: comp.id, name: "Core Offering", category: industry, price: 25000, color: "#6366f1", description: "", created_at: new Date().toISOString() };
    const pipe = { id: uuid(), company_id: comp.id, product_id: prod.id, name: "Main Sales Pipeline", description: "", created_at: new Date().toISOString() };
    s.products.push(prod);
    s.pipelines.push(pipe);
    ["New Lead|#3b82f6", "Qualified|#8b5cf6", "Proposal|#f59e0b", "Won|#10b981"].forEach((x, idx) => {
      const [n, c] = x.split("|");
      s.stages.push({ id: uuid(), company_id: comp.id, pipeline_id: pipe.id, name: n, position: idx + 1, color: c });
    });
    saveDemo(s);
    return comp;
  }

  // ==================== USERS / EMPLOYEES ====================
  async function fetchUsers(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_users").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().users.filter((u) => u.company_id === companyId);
  }

  async function createUser(companyId, payload) {
    const rec = {
      company_id: companyId,
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password.trim(),
      role: payload.role || "employee",
      department: payload.department || "Sales",
      designation: payload.designation || "Executive",
      skills: payload.skills || "",
      active: true
    };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_users").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    if (s.users.some((u) => u.email === rec.email)) throw new Error("Email already exists.");
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.users.unshift(created);
    saveDemo(s);
    return created;
  }

  async function deleteUser(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_users").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.users = s.users.filter((u) => u.id !== id);
    saveDemo(s);
    return true;
  }

  // ==================== PRODUCTS ====================
  async function fetchProducts(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_products").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().products.filter((p) => p.company_id === companyId);
  }

  async function createProduct(companyId, payload) {
    const rec = {
      company_id: companyId,
      name: payload.name.trim(),
      category: payload.category || "General",
      price: Number(payload.price || 0),
      color: payload.color || "#6366f1",
      description: (payload.description || "").trim()
    };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_products").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.products.unshift(created);
    saveDemo(s);
    return created;
  }

  async function deleteProduct(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_products").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.products = s.products.filter((p) => p.id !== id);
    saveDemo(s);
    return true;
  }

  // ==================== MULTIPLE PIPELINES & STAGES ====================
  async function fetchPipelines(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_pipelines").select("*").eq("company_id", companyId).order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().pipelines.filter((p) => p.company_id === companyId);
  }

  async function fetchStages(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_stages").select("*").eq("company_id", companyId).order("position", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().stages.filter((st) => st.company_id === companyId).sort((a, b) => a.position - b.position);
  }

  async function createPipeline(companyId, { name, product_id, description, stagesList }) {
    const stageNames = (stagesList && stagesList.length) ? stagesList : ["New Lead", "Contacted", "Qualified", "Negotiation", "Won"];
    const colors = ["#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#10b981", "#06b6d4"];
    if (mode === "supabase") {
      const { data: pipe, error } = await sb.from("nexora_pipelines").insert([{ company_id: companyId, product_id: product_id || null, name: name.trim(), description: description || "" }]).select().single();
      if (error) throw error;
      const rows = stageNames.map((n, idx) => ({ company_id: companyId, pipeline_id: pipe.id, name: n.trim(), position: idx + 1, color: colors[idx % colors.length] }));
      await sb.from("nexora_stages").insert(rows);
      return pipe;
    }
    const s = ensureDemoStore();
    const pipe = { id: uuid(), company_id: companyId, product_id: product_id || null, name: name.trim(), description: description || "", created_at: new Date().toISOString() };
    s.pipelines.push(pipe);
    stageNames.forEach((n, idx) => {
      s.stages.push({ id: uuid(), company_id: companyId, pipeline_id: pipe.id, name: n.trim(), position: idx + 1, color: colors[idx % colors.length] });
    });
    saveDemo(s);
    return pipe;
  }

  async function addStage(companyId, pipelineId, name, color) {
    const existing = (await fetchStages(companyId)).filter((x) => x.pipeline_id === pipelineId);
    const pos = existing.length + 1;
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_stages").insert([{ company_id: companyId, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#6366f1" }]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { id: uuid(), company_id: companyId, pipeline_id: pipelineId, name: name.trim(), position: pos, color: color || "#6366f1" };
    s.stages.push(created);
    saveDemo(s);
    return created;
  }

  async function deleteStage(stageId) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_stages").delete().eq("id", stageId);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.stages = s.stages.filter((st) => st.id !== stageId);
    saveDemo(s);
    return true;
  }

  // ==================== MULTIPLE DYNAMIC FORMS ====================
  async function fetchForms(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_forms").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().forms.filter((f) => f.company_id === companyId);
  }

  async function fetchFormById(formId) {
    if (mode === "supabase") {
      const q = formId ? sb.from("nexora_forms").select("*").eq("id", formId).maybeSingle() : sb.from("nexora_forms").select("*").limit(1).maybeSingle();
      const { data, error } = await q;
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    return formId ? s.forms.find((f) => f.id === formId) : s.forms[0];
  }

  async function saveForm(companyId, payload) {
    const rec = {
      company_id: companyId,
      product_id: payload.product_id || null,
      pipeline_id: payload.pipeline_id || null,
      name: payload.name.trim(),
      description: (payload.description || "").trim(),
      accent_color: payload.accent_color || "#6366f1",
      submit_label: (payload.submit_label || "Submit Inquiry").trim(),
      fields: Array.isArray(payload.fields) ? payload.fields : []
    };
    if (mode === "supabase") {
      if (payload.id) {
        const { data, error } = await sb.from("nexora_forms").update(rec).eq("id", payload.id).select().single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await sb.from("nexora_forms").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    if (payload.id) {
      const idx = s.forms.findIndex((f) => f.id === payload.id);
      if (idx !== -1) s.forms[idx] = { ...s.forms[idx], ...rec };
      saveDemo(s);
      return s.forms[idx];
    }
    const created = { ...rec, id: uuid(), submissions_count: 0, created_at: new Date().toISOString() };
    s.forms.unshift(created);
    saveDemo(s);
    return created;
  }

  async function deleteForm(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_forms").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.forms = s.forms.filter((f) => f.id !== id);
    saveDemo(s);
    return true;
  }

  // ==================== ASSIGNMENT RULES & ENGINE ====================
  async function fetchAssignmentRules(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_assignment_rules").select("*").eq("company_id", companyId).order("priority_order", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().assignment_rules.filter((r) => r.company_id === companyId).sort((a, b) => a.priority_order - b.priority_order);
  }

  async function createAssignmentRule(companyId, payload) {
    const rec = {
      company_id: companyId,
      name: payload.name.trim(),
      priority_order: Number(payload.priority_order || 1),
      product_id: payload.product_id || null,
      min_deal_value: Number(payload.min_deal_value || 0),
      source_match: (payload.source_match || "").trim(),
      strategy: payload.strategy,
      target_user_id: payload.target_user_id || null,
      active: true
    };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_assignment_rules").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.assignment_rules.push(created);
    saveDemo(s);
    return created;
  }

  async function deleteAssignmentRule(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_assignment_rules").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.assignment_rules = s.assignment_rules.filter((r) => r.id !== id);
    saveDemo(s);
    return true;
  }

  /**
   * Dynamic AI & Employee Assignment Engine
   * Evaluates active rules in priority order -> assigns to AI Agent or Employee (Specific / Round Robin / Least Loaded).
   */
  async function resolveAssignment(companyId, leadData) {
    const [rules, users, leads, settings] = await Promise.all([
      fetchAssignmentRules(companyId),
      fetchUsers(companyId),
      fetchLeads(companyId),
      fetchSettings(companyId)
    ]);
    const activeEmployees = users.filter((u) => u.active && (u.role === "employee" || u.role === "company_admin"));
    const activeRules = rules.filter((r) => r.active);

    let matched = null;
    for (const r of activeRules) {
      const prodOk = !r.product_id || r.product_id === leadData.product_id;
      const valOk = Number(leadData.deal_value || 0) >= Number(r.min_deal_value || 0);
      const srcOk = !r.source_match || String(leadData.source || "").toLowerCase().includes(r.source_match.toLowerCase());
      if (prodOk && valOk && srcOk) {
        matched = r;
        break;
      }
    }

    if (!matched) {
      return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "hybrid", rule_name: "Default AI Hybrid" };
    }

    if (matched.strategy === "ai_agent") {
      return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai", rule_name: matched.name };
    }

    if (matched.strategy === "specific_employee" && matched.target_user_id) {
      const emp = activeEmployees.find((u) => u.id === matched.target_user_id);
      if (emp) return { assigned_type: "employee", assigned_user_id: emp.id, assigned_name: emp.name, ai_mode: "hybrid", rule_name: matched.name };
    }

    if (!activeEmployees.length) {
      return { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai", rule_name: matched.name + " (No employees -> AI)" };
    }

    if (matched.strategy === "least_loaded") {
      const counts = {};
      activeEmployees.forEach((e) => { counts[e.id] = 0; });
      leads.forEach((l) => { if (l.assigned_user_id && counts[l.assigned_user_id] !== undefined) counts[l.assigned_user_id]++; });
      activeEmployees.sort((a, b) => counts[a.id] - counts[b.id]);
      const chosen = activeEmployees[0];
      return { assigned_type: "employee", assigned_user_id: chosen.id, assigned_name: chosen.name, ai_mode: "hybrid", rule_name: matched.name };
    }

    // Round Robin
    const idx = Number(settings.round_robin_index || 0) % activeEmployees.length;
    const chosen = activeEmployees[idx];
    await saveSettings(companyId, { round_robin_index: idx + 1 });
    return { assigned_type: "employee", assigned_user_id: chosen.id, assigned_name: chosen.name, ai_mode: "hybrid", rule_name: matched.name };
  }

  // ==================== LEADS (SEPARATE DYNAMIC LEAD DB) ====================
  async function fetchLeads(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_leads").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().leads.filter((l) => l.company_id === companyId);
  }

  async function createLead(companyId, payload, runAutoAssign = true) {
    let assignInfo = {
      assigned_type: payload.assigned_type || "unassigned",
      assigned_user_id: payload.assigned_user_id || null,
      assigned_name: payload.assigned_name || "Unassigned",
      ai_mode: payload.ai_mode || "hybrid",
      rule_name: null
    };

    if (runAutoAssign && (!payload.assigned_type || payload.assigned_type === "auto")) {
      assignInfo = await resolveAssignment(companyId, payload);
    }

    const rec = {
      company_id: companyId,
      product_id: payload.product_id || null,
      pipeline_id: payload.pipeline_id || null,
      stage_id: payload.stage_id || null,
      form_id: payload.form_id || null,
      name: payload.name.trim(),
      phone: (payload.phone || "").trim(),
      email: (payload.email || "").trim(),
      source: payload.source || "Manual",
      deal_value: Number(payload.deal_value || 0),
      priority: payload.priority || "Medium",
      assigned_type: assignInfo.assigned_type,
      assigned_user_id: assignInfo.assigned_user_id,
      assigned_name: assignInfo.assigned_name,
      ai_mode: assignInfo.ai_mode,
      notes: (payload.notes || "").trim(),
      custom_fields: payload.custom_fields || {}
    };

    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_leads").insert([rec]).select().single();
      if (error) throw error;
      if (payload.form_id) {
        const f = await fetchFormById(payload.form_id);
        if (f) await sb.from("nexora_forms").update({ submissions_count: Number(f.submissions_count || 0) + 1 }).eq("id", f.id);
      }
      return { lead: data, rule_name: assignInfo.rule_name };
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    s.leads.unshift(created);
    if (payload.form_id) {
      const f = s.forms.find((x) => x.id === payload.form_id);
      if (f) f.submissions_count = Number(f.submissions_count || 0) + 1;
    }
    saveDemo(s);
    return { lead: created, rule_name: assignInfo.rule_name };
  }

  async function updateLead(id, updates) {
    const patch = { ...updates, updated_at: new Date().toISOString() };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_leads").update(patch).eq("id", id).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const idx = s.leads.findIndex((l) => l.id === id);
    if (idx !== -1) s.leads[idx] = { ...s.leads[idx], ...patch };
    saveDemo(s);
    return s.leads[idx];
  }

  async function deleteLead(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_leads").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.leads = s.leads.filter((l) => l.id !== id);
    saveDemo(s);
    return true;
  }

  // ==================== ACTIVITIES, SETTINGS, TEMPLATES, MESSAGES, TICKETS, FEEDBACKS ====================
  async function fetchActivities(leadId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_activities").select("*").eq("lead_id", leadId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().activities.filter((a) => a.lead_id === leadId);
  }

  async function addActivity(companyId, leadId, type, content, createdBy = "System") {
    const rec = { company_id: companyId, lead_id: leadId, type: type || "note", content: content.trim(), created_by: createdBy };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_activities").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.activities.unshift(created);
    saveDemo(s);
    return created;
  }

  async function fetchSettings(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_settings").select("*").eq("company_id", companyId).maybeSingle();
      if (error) throw error;
      return data ? { ...defaultSettingsObj(companyId), ...data } : defaultSettingsObj(companyId);
    }
    const s = ensureDemoStore();
    return s.settings[companyId] ? { ...defaultSettingsObj(companyId), ...s.settings[companyId] } : defaultSettingsObj(companyId);
  }

  async function saveSettings(companyId, updates) {
    const payload = { ...updates, company_id: companyId, updated_at: new Date().toISOString() };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_settings").upsert([payload], { onConflict: "company_id" }).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    s.settings[companyId] = { ...(s.settings[companyId] || defaultSettingsObj(companyId)), ...payload };
    saveDemo(s);
    return s.settings[companyId];
  }

  async function fetchTemplates(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_templates").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().templates.filter((t) => t.company_id === companyId);
  }

  async function saveTemplate(companyId, tpl) {
    const rec = { company_id: companyId, channel: tpl.channel, category: tpl.category || "General", name: tpl.name.trim(), waba_template_name: (tpl.waba_template_name || "").trim(), subject: (tpl.subject || "").trim(), body: tpl.body.trim() };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_templates").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.templates.unshift(created);
    saveDemo(s);
    return created;
  }

  async function deleteTemplate(id) {
    if (mode === "supabase") {
      const { error } = await sb.from("nexora_templates").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemoStore();
    s.templates = s.templates.filter((t) => t.id !== id);
    saveDemo(s);
    return true;
  }

  async function fetchMessages(leadId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_messages").select("*").eq("lead_id", leadId).order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().messages.filter((m) => m.lead_id === leadId);
  }

  async function logMessage(companyId, msg) {
    const rec = { company_id: companyId, lead_id: msg.lead_id, channel: msg.channel, direction: msg.direction || "outbound", recipient: msg.recipient || "", subject: msg.subject || "", body: msg.body, status: msg.status || "sent", is_ai: Boolean(msg.is_ai) };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_messages").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.messages.push(created);
    saveDemo(s);
    return created;
  }

  async function fetchTickets(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_tickets").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().tickets.filter((t) => t.company_id === companyId);
  }

  async function createTicket(companyId, tkt) {
    const rec = { company_id: companyId, ticket_code: "TKT-" + Math.floor(1000 + Math.random() * 9000), lead_id: tkt.lead_id || null, customer_name: tkt.customer_name.trim(), contact: (tkt.contact || "").trim(), category: tkt.category || "General", description: tkt.description.trim(), priority: tkt.priority || "Medium", status: "Open", assigned_user_id: tkt.assigned_user_id || null, assigned_name: tkt.assigned_name || "Support Team" };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_tickets").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.tickets.unshift(created);
    saveDemo(s);
    return created;
  }

  async function updateTicket(id, updates) {
    if (updates.status === "Resolved" && !updates.resolved_at) updates.resolved_at = new Date().toISOString();
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_tickets").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const idx = s.tickets.findIndex((t) => t.id === id);
    if (idx !== -1) s.tickets[idx] = { ...s.tickets[idx], ...updates };
    saveDemo(s);
    return s.tickets[idx];
  }

  async function fetchFeedbacks(companyId) {
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_feedbacks").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    }
    return ensureDemoStore().feedbacks.filter((f) => f.company_id === companyId);
  }

  async function createFeedback(companyId, fb) {
    const rec = { company_id: companyId, ticket_id: fb.ticket_id || null, lead_id: fb.lead_id || null, customer_name: fb.customer_name.trim(), rating: Number(fb.rating), comment: (fb.comment || "").trim() };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_feedbacks").insert([rec]).select().single();
      if (error) throw error;
      return data;
    }
    const s = ensureDemoStore();
    const created = { ...rec, id: uuid(), created_at: new Date().toISOString() };
    s.feedbacks.unshift(created);
    saveDemo(s);
    return created;
  }

  return {
    init, getMode, getEnv, resetDemoData,
    login, fetchCompanies, createCompanyWithAdmin,
    fetchUsers, createUser, deleteUser,
    fetchProducts, createProduct, deleteProduct,
    fetchPipelines, fetchStages, createPipeline, addStage, deleteStage,
    fetchForms, fetchFormById, saveForm, deleteForm,
    fetchAssignmentRules, createAssignmentRule, deleteAssignmentRule, resolveAssignment,
    fetchLeads, createLead, updateLead, deleteLead,
    fetchActivities, addActivity,
    fetchSettings, saveSettings,
    fetchTemplates, saveTemplate, deleteTemplate,
    fetchMessages, logMessage,
    fetchTickets, createTicket, updateTicket,
    fetchFeedbacks, createFeedback
  };
})();
