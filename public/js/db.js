/* NexusCRM V8.0 — Unified Supabase + Demo Store Data Layer */
window.NexoraDB = (function () {
  const LS_KEY = "nexus_v8_demo_store";
  let sb = null, mode = "demo";
  const getEnv = () => {
    const cfg = window.NEXORA_CONFIG || {};
    return { url: String(cfg.SUPABASE_URL || "").trim(), key: String(cfg.SUPABASE_ANON_KEY || "").trim() };
  };
  const uuid = () => (crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : "id-" + Math.random().toString(36).slice(2, 11) + "-" + Date.now().toString(36);

  function init() {
    const { url, key } = getEnv();
    if (url && key && window.supabase && typeof window.supabase.createClient === "function") {
      try { sb = window.supabase.createClient(url, key); mode = "supabase"; }
      catch { sb = null; mode = "demo"; }
    } else {
      sb = null; mode = "demo"; ensureDemo();
    }
    return mode;
  }
  function getMode() { return mode; }

  function defaultIntegrations() {
    return {
      whatsapp: { on: true, name: "WhatsApp Business API", desc: "Official Meta WABA Cloud API messaging", color: "#25D366", letter: "W" },
      smtp: { on: true, name: "Gmail SMTP / IMAP", desc: "Transactional & campaign email sync", color: "#3b82f6", letter: "@" },
      slack: { on: false, name: "Slack", desc: "Get CRM alerts in Slack channels", color: "#611f69", letter: "S" },
      zapier: { on: false, name: "Zapier", desc: "Connect 5000+ apps via webhooks", color: "#ff4a00", letter: "Z" },
      google: { on: true, name: "Google Calendar", desc: "Sync meetings and follow-ups", color: "#ea4335", letter: "G" }
    };
  }

  function defaultSettingsObj(cid, name = "NexusCRM Workspace") {
    return {
      company_id: cid,
      wp_waba_id: "", wp_phone_id: "", wp_access_token: "", wp_verify_token: "nexora_verify_123", wp_api_version: "v27.0", auto_create_lead_on_wa: false,
      mail_provider: "gmail_smtp", gmail_user: "", gmail_app_password: "", mail_from_name: name + " Team", mail_webhook_url: "",
      ai_provider: "gemini", ai_api_key: "", ai_model: "gemini-2.5-flash-lite",
      ai_fallback_provider_1: "gemini", ai_fallback_model_1: "gemini-2.5-flash", ai_fallback_api_key_1: "",
      ai_fallback_provider_2: "openai", ai_fallback_model_2: "gpt-4o-mini", ai_fallback_api_key_2: "",
      ai_max_output_tokens: 250, ai_history_limit: 6, ai_kb_max_chars: 800, ai_memory_refresh_every: 2,
      ai_business_name: name,
      ai_knowledge_base: "We offer multi-product CRM solutions with fast onboarding and dedicated support.",
      ai_tone: "Professional, concise, and helpful", ai_auto_reply: true, round_robin_index: 0,
      currency: "INR", timezone: "Asia/Kolkata", language: "en-US", theme: "light", accent: "#6366f1",
      notifications: { email: true, whatsapp: true, deals: true, digest: false },
      integrations: defaultIntegrations(),
      dynamic_variables: [
        { key: "company_name", value: name, label: "Company Name" },
        { key: "booking_link", value: "https://cal.com/nexus-demo", label: "Booking Link" }
      ]
    };
  }

  function buildSeed() {
    const d = (n) => new Date(Date.now() - n * 86400000).toISOString();
    const c1 = "comp-1", p1 = "prod-1", p2 = "prod-2", pl1 = "pipe-1", pl2 = "pipe-2";
    return {
      companies: [{ id: c1, name: "NexusCRM Workspace", industry: "SaaS", plan: "Pro", created_at: d(90) }],
      users: [
        { id: "u-1", company_id: c1, name: "Aarav Mehta", email: "aarav@nexuscrm.io", department: "Sales", role: "Admin", active: true },
        { id: "u-2", company_id: c1, name: "Neha Kapoor", email: "neha@nexuscrm.io", department: "Sales", role: "Sales Manager", active: true },
        { id: "u-3", company_id: c1, name: "Diego Ruiz", email: "diego@nexuscrm.io", department: "Sales", role: "Sales Rep", active: true }
      ],
      products: [
        { id: p1, company_id: c1, name: "Starter CRM", category: "SaaS", description: "For small teams getting started with sales.", price: 2499, currency: "INR", color: "#6366f1", created_at: d(90) },
        { id: p2, company_id: c1, name: "Enterprise Suite", category: "SaaS", description: "For large organizations with complex sales processes.", price: 49999, currency: "INR", color: "#8b5cf6", created_at: d(45) }
      ],
      sources: [
        { id: "src-unk", company_id: c1, name: "Unknown", description: "Fallback source when attribution cannot be determined (protected).", utm_value: "unknown", color: "#64748b", active: true, is_system: true, created_at: d(90) },
        { id: "src-web", company_id: c1, name: "Website", description: "Direct website visitors and organic forms.", utm_value: "website", color: "#3b82f6", active: true, is_system: false, created_at: d(88) },
        { id: "src-gads", company_id: c1, name: "Google Ads", description: "Paid search and display campaigns.", utm_value: "google_ads", color: "#ef4444", active: true, is_system: false, created_at: d(86) },
        { id: "src-mads", company_id: c1, name: "Meta Ads", description: "Facebook and Instagram paid campaigns.", utm_value: "meta_ads", color: "#6366f1", active: true, is_system: false, created_at: d(84) },
        { id: "src-wa", company_id: c1, name: "WhatsApp", description: "Direct WhatsApp Business conversations.", utm_value: "whatsapp", color: "#25d366", active: true, is_system: false, created_at: d(82) },
        { id: "src-ref", company_id: c1, name: "Referral", description: "Word of mouth and partner referrals.", utm_value: "referral", color: "#10b981", active: true, is_system: false, created_at: d(80) },
        { id: "src-em", company_id: c1, name: "Email", description: "Inbound and outbound email replies.", utm_value: "email", color: "#f59e0b", active: true, is_system: false, created_at: d(78) },
        { id: "src-form", company_id: c1, name: "Form", description: "Lead capture form submissions.", utm_value: "form", color: "#8b5cf6", active: true, is_system: false, created_at: d(76) }
      ],
      marketing_campaigns: [
        { id: "mc-1", company_id: c1, name: "Q4 Paid Launch", source_ids: ["src-gads", "src-mads"], utm_campaign: "q4_launch", start_date: d(30).slice(0, 10), end_date: d(-30).slice(0, 10), budget: 150000, status: "ACTIVE", created_at: d(30) }
      ],
      ai_memories: [],
      pipelines: [
        { id: pl1, company_id: c1, product_id: p1, name: "Starter Sales", created_at: d(88) },
        { id: pl2, company_id: c1, product_id: p2, name: "Enterprise Sales", created_at: d(42) }
      ],
      stages: [
        { id: "st-1", company_id: c1, pipeline_id: pl1, name: "New", position: 1, color: "#3b82f6", stage_type: "open" },
        { id: "st-2", company_id: c1, pipeline_id: pl1, name: "Qualified", position: 2, color: "#8b5cf6", stage_type: "open" },
        { id: "st-3", company_id: c1, pipeline_id: pl1, name: "Proposal", position: 3, color: "#f59e0b", stage_type: "open" },
        { id: "st-4", company_id: c1, pipeline_id: pl1, name: "Closed Won", position: 4, color: "#10b981", stage_type: "won" },
        { id: "st-5", company_id: c1, pipeline_id: pl1, name: "Closed Lost", position: 5, color: "#ef4444", stage_type: "lost" },
        { id: "st-6", company_id: c1, pipeline_id: pl2, name: "Discovery", position: 1, color: "#3b82f6", stage_type: "open" },
        { id: "st-7", company_id: c1, pipeline_id: pl2, name: "Technical Review", position: 2, color: "#8b5cf6", stage_type: "open" },
        { id: "st-8", company_id: c1, pipeline_id: pl2, name: "Security Check", position: 3, color: "#f59e0b", stage_type: "open" },
        { id: "st-9", company_id: c1, pipeline_id: pl2, name: "Closed Won", position: 4, color: "#10b981", stage_type: "won" },
        { id: "st-10", company_id: c1, pipeline_id: pl2, name: "Closed Lost", position: 5, color: "#ef4444", stage_type: "lost" }
      ],
      leads: [
        { id: "lead-1", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-1", owner_id: "u-1", name: "BrightLoop — Starter", company: "BrightLoop", phone: "+919876543210", email: "rahul@brightloop.io", country: "IN", source: "WhatsApp", deal_value: 24000, assigned_name: "Aarav Mehta", last_inbound_wa_at: d(0.1), tags: ["vip"], created_at: d(28) },
        { id: "lead-2", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-2", owner_id: "u-3", name: "Orbit — Growth Plan", company: "Orbit", phone: "+971501234567", email: "sara@orbit.dev", country: "AE", source: "Website", deal_value: 15600, assigned_name: "Diego Ruiz", tags: ["startup"], created_at: d(14) },
        { id: "lead-3", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-3", owner_id: "u-2", name: "Kite — Annual Pro", company: "Kite", phone: "+491511234567", email: "lucas@kite.de", country: "DE", source: "Ads", deal_value: 28800, assigned_name: "Neha Kapoor", tags: [], created_at: d(9) },
        { id: "lead-4", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-4", owner_id: "u-1", name: "Zenith Labs — Starter", company: "Zenith Labs", phone: "+919812345678", email: "rahul@zenithlabs.in", country: "IN", source: "Referral", deal_value: 45000, assigned_name: "Aarav Mehta", tags: ["smb"], created_at: d(5) },
        { id: "lead-5", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-5", owner_id: "u-1", name: "Vertex — Trial", company: "Vertex", phone: "+919900112233", email: "priya@vertex.in", country: "IN", source: "Email", deal_value: 12000, assigned_name: "Aarav Mehta", tags: [], created_at: d(18) },
        { id: "lead-6", company_id: c1, product_id: p2, pipeline_id: pl2, stage_id: "st-6", owner_id: "u-2", name: "Northwind — Enterprise", company: "Northwind", phone: "+15551234567", email: "maria@northwind.co", country: "US", source: "Referral", deal_value: 178000, assigned_name: "Neha Kapoor", tags: ["enterprise"], created_at: d(22) },
        { id: "lead-7", company_id: c1, product_id: p2, pipeline_id: pl2, stage_id: "st-7", owner_id: "u-2", name: "Lumen — Multi-region", company: "Lumen", phone: "+8613800138000", email: "chen@lumen.io", country: "CN", source: "Event", deal_value: 212000, assigned_name: "Neha Kapoor", tags: ["vip"], created_at: d(12) },
        { id: "lead-8", company_id: c1, product_id: p2, pipeline_id: pl2, stage_id: "st-9", owner_id: "u-1", name: "Fathom — Rollout", company: "Fathom", phone: "+447700900123", email: "james@fathom.co", country: "GB", source: "Website", deal_value: 94000, assigned_name: "Aarav Mehta", tags: ["enterprise"], created_at: d(3) }
      ],
      forms: [
        {
          id: "form-1", company_id: c1, product_id: p1, pipeline_id: pl1, stage_id: "st-1", status: "live",
          name: "Starter Trial Signup", description: "Start your free trial — no credit card required.",
          settings: {
            btnText: "Start Free Trial", successMsg: "You're in! Our team will reach out shortly.",
            multiStep: true, showProgress: true, scoreEnabled: true,
            steps: [
              { id: "fs_1", title: "About you", description: "Basic contact info", fields: [
                { id: "ff1", type: "text", label: "Full Name", crm: "name", ph: "Your name", required: true, width: "half", opts: [] },
                { id: "ff2", type: "tel", label: "WhatsApp / Phone", crm: "phone", ph: "+91 98765 43210", required: true, width: "half", opts: [] },
                { id: "ff3", type: "email", label: "Work Email", crm: "email", ph: "you@company.com", required: true, width: "full", opts: [] }
              ]},
              { id: "fs_2", title: "Your company", description: "Help us tailor your onboarding", fields: [
                { id: "ff4", type: "select", label: "Company Size", crm: "", ph: "", required: true, width: "half", opts: ["1-10", "11-50", "51-200", "200+"] },
                { id: "ff5", type: "number", label: "Budget (₹)", crm: "amount", ph: "25000", required: false, width: "half", opts: [] },
                { id: "ff6", type: "textarea", label: "Use Case", crm: "notes", ph: "What will you use NexusCRM for?", required: false, width: "full", opts: [] }
              ]}
            ]
          },
          fields: [], created_at: d(14)
        }
      ],
      form_submissions: [],
      templates: [
        {
          id: "tpl-1", company_id: c1, product_id: p1, channel: "whatsapp",
          name: "starter_welcome", meta_template_name: "starter_welcome", meta_category: "MARKETING", meta_language: "en_US", approval_status: "APPROVED",
          header: { type: "text", text: "Welcome to {{product_name}} 🎉", mediaUrl: "" },
          body: "Hi {{customer_name}}, thanks for signing up for {{product_name}}! Reply here if you need help during your trial.",
          footer: "NexusCRM",
          buttons: [{ type: "QUICK_REPLY", text: "Talk to sales", value: "" }, { type: "URL", text: "Open CRM", value: "https://crm-sable-chi-20.vercel.app" }],
          list_message: { enabled: false, buttonText: "View options", title: "", description: "", sections: [] },
          carousel: { enabled: false, cards: [] },
          variables: [
            { key: "customer_name", source: "contact.name", default: "there" },
            { key: "product_name", source: "product.name", default: "Starter CRM" }
          ],
          created_at: d(20)
        },
        {
          id: "tpl-2", company_id: c1, product_id: p1, channel: "email",
          name: "trial_followup", approval_status: "APPROVED",
          subject: "How is {{product_name}} going, {{customer_name}}?", preheader: "Quick check-in from our team", from_name: "NexusCRM Team",
          body: "Hi {{customer_name}},\n\nYou signed up for {{product_name}} a few days ago. How is it going so far?\n\nCheers,\nNexusCRM Team",
          variables: [
            { key: "customer_name", source: "contact.name", default: "there" },
            { key: "product_name", source: "product.name", default: "Starter CRM" }
          ],
          created_at: d(15)
        }
      ],
      workflows: [
        {
          id: "wf-1", company_id: c1, product_id: p1, pipeline_id: pl1,
          name: "Starter Onboarding", trigger_type: "form_submitted", active: true,
          trigger_config: { formId: "form-1", pipeline_id: pl1 },
          steps: [],
          graph_data: {
            nodes: [
              { id: "n1", type: "trigger", subtype: "form_submitted", x: 70, y: 160, config: { formId: "form-1" } },
              { id: "n2", type: "action", subtype: "assign_lead", x: 370, y: 160, config: { ruleId: "ar-1" } },
              { id: "n3", type: "action", subtype: "send_whatsapp", x: 670, y: 160, config: { templateId: "tpl-1" } },
              { id: "n4", type: "delay", subtype: "wait", x: 970, y: 160, config: { amount: 3, unit: "days" } },
              { id: "n5", type: "action", subtype: "send_email", x: 1270, y: 160, config: { templateId: "tpl-2" } }
            ],
            edges: [
              { id: "e1", from: "n1", to: "n2" },
              { id: "e2", from: "n2", to: "n3" },
              { id: "e3", from: "n3", to: "n4" },
              { id: "e4", from: "n4", to: "n5" }
            ]
          },
          created_at: d(18)
        }
      ],
      workflow_runs: [],
      assignment_rules: [
        { id: "ar-1", company_id: c1, pipeline_id: pl1, name: "Round Robin — Starter Reps", active: true, priority: 1, rule_type: "round_robin", pointer: 0, config: { userIds: ["u-1", "u-2", "u-3"] }, conditions: { source: "", formId: "", minValue: 0, maxValue: 0 }, created_at: d(20) },
        { id: "ar-2", company_id: c1, pipeline_id: pl2, name: "Enterprise — Load Balanced", active: true, priority: 1, rule_type: "load_balanced", pointer: 0, config: { userIds: ["u-2", "u-1"] }, conditions: { source: "", formId: "", minValue: 0, maxValue: 0 }, created_at: d(18) },
        { id: "ar-3", company_id: c1, pipeline_id: pl1, name: "High-Value Manual (Admin)", active: true, priority: 2, rule_type: "manual", pointer: 0, config: { userId: "u-1" }, conditions: { source: "", formId: "", minValue: 50000, maxValue: 0 }, created_at: d(10) }
      ],
      assignment_log: [],
      waba_numbers: [
        { id: "wn-1", company_id: c1, label: "Sales Main", phone: "+91 90000 11111", waba_id: "WABA-8842", quality: "HIGH", status: "CONNECTED", created_at: d(60) }
      ],
      broadcasts: [
        { id: "br-1", company_id: c1, name: "Welcome Campaign", template_id: "tpl-1", audience: "All contacts", status: "SENT", sent: 120, delivered: 116, read_count: 84, failed: 4, created_at: d(7) }
      ],
      campaigns: [
        { id: "cp-1", company_id: c1, name: "Q4 Product Update", subject: "See what is new in NexusCRM", audience: "All contacts", status: "SENT", sent: 420, opened: 185, clicked: 62, bounced: 5, created_at: d(9) }
      ],
      custom_fields: [
        { id: "cf-1", company_id: c1, entity: "contact", label: "LinkedIn URL", field_type: "text", created_at: d(15) },
        { id: "cf-2", company_id: c1, entity: "deal", label: "Contract Length (months)", field_type: "number", created_at: d(12) }
      ],
      api_keys: [
        { id: "ak-1", company_id: c1, label: "Production Key", key_masked: "nxs_live_8f2a••••••••••••4c1d", created_at: d(45), last_used: d(1) }
      ],
      inquiries: [
        { id: "inq-1", company_id: c1, channel: "whatsapp", contact_name: "Priya Patel", phone: "+919825011223", last_message: "Hi, can you share pricing details?", status: "open", unread_count: 1, created_at: d(0.2), updated_at: d(0.2) }
      ],
      messages: [
        { id: "m-1", company_id: c1, lead_id: "lead-1", channel: "whatsapp", direction: "inbound", recipient: "+919876543210", body: "Hello! Interested in Starter CRM.", status: "received", is_ai: false, created_at: d(0.3) },
        { id: "m-2", company_id: c1, lead_id: "lead-1", channel: "whatsapp", direction: "outbound", recipient: "+919876543210", body: "Hey! Happy to help. Which team size are you planning for?", status: "read", is_ai: false, created_at: d(0.2) },
        { id: "m-3", company_id: c1, inquiry_id: "inq-1", channel: "whatsapp", direction: "inbound", recipient: "+919825011223", body: "Hi, can you share pricing details?", status: "received", is_ai: false, created_at: d(0.2) },
        { id: "m-4", company_id: c1, lead_id: "lead-6", channel: "email", direction: "outbound", recipient: "maria@northwind.co", subject: "Your Enterprise proposal", body: "Hi Maria, attached is your tailored proposal.", status: "sent", is_ai: false, created_at: d(2) }
      ],
      activities: [
        { id: "act-1", company_id: c1, lead_id: "lead-4", type: "deal", content: "Deal <b>Zenith Labs — Starter</b> marked as Closed Won", created_by: "System", created_at: d(2) },
        { id: "act-2", company_id: c1, lead_id: null, type: "broadcast", content: "Broadcast <b>Welcome Campaign</b> delivered to 116 contacts", created_by: "System", created_at: d(5) },
        { id: "act-3", company_id: c1, lead_id: null, type: "form", content: "Form <b>Starter Trial Signup</b> published and live", created_by: "System", created_at: d(7) }
      ],
      tickets: [], feedbacks: [], blocked: [],
      settings: { [c1]: defaultSettingsObj(c1) }
    };
  }

  function migrateDemo(store) {
    const s = buildSeed();
    const out = { ...s, ...store, settings: { ...s.settings, ...(store.settings || {}) } };
    if (!Array.isArray(out.sources) || !out.sources.length) out.sources = s.sources;
    if (!Array.isArray(out.marketing_campaigns)) out.marketing_campaigns = s.marketing_campaigns;
    if (!Array.isArray(out.ai_memories)) out.ai_memories = [];
    // Ensure protected Unknown source exists per company
    (out.companies || []).forEach((c) => {
      if (!out.sources.some((x) => x.company_id === c.id && (x.is_system || String(x.name || "").toLowerCase() === "unknown"))) {
        out.sources.push({ id: "src-unk-" + c.id, company_id: c.id, name: "Unknown", description: "Fallback source (protected).", utm_value: "unknown", color: "#64748b", active: true, is_system: true, created_at: new Date().toISOString() });
      }
    });
    // Backfill source_id on leads from text source
    (out.leads || []).forEach((l) => {
      if (!l.source_id && window.NexusSources) {
        const res = window.NexusSources.resolveSource(l.source, out.sources.filter((x) => x.company_id === l.company_id));
        l.source_id = res.source?.id || null;
      }
      if (l.campaign_id === undefined) l.campaign_id = null;
    });
    // Backfill attribution defaults on forms
    (out.forms || []).forEach((f) => {
      if (!f.source_mode) f.source_mode = "auto";
      if (f.source_id === undefined) f.source_id = null;
      if (!Array.isArray(f.source_ids)) f.source_ids = f.source_id ? [f.source_id] : [];
      if (f.fallback_source_id === undefined) f.fallback_source_id = out.sources.find((x) => x.company_id === f.company_id && x.is_system)?.id || null;
      if (f.campaign_id === undefined) f.campaign_id = null;
    });
    return out;
  }

  function ensureDemo() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try {
        const migrated = migrateDemo(JSON.parse(raw));
        localStorage.setItem(LS_KEY, JSON.stringify(migrated));
        return migrated;
      } catch {}
    }
    const store = buildSeed();
    localStorage.setItem(LS_KEY, JSON.stringify(store));
    return store;
  }
  const saveDemo = (s) => localStorage.setItem(LS_KEY, JSON.stringify(s));

  // Helper to gracefully tolerate missing optional V8 tables in Supabase
  async function safeSelect(table, cid, orderCol = "created_at", asc = false) {
    if (mode !== "supabase") return null;
    try {
      let q = sb.from(table).select("*").eq("company_id", cid);
      if (orderCol) q = q.order(orderCol, { ascending: asc });
      const { data, error } = await q;
      if (error) return [];
      return data || [];
    } catch { return []; }
  }

  // Companies (cached 60s in sessionStorage for snappy page switches)
  async function fetchCompanies() {
    if (mode === "supabase") {
      try {
        const hit = JSON.parse(sessionStorage.getItem("nexus_comps_cache") || "null");
        if (hit && Date.now() - hit.ts < 60000 && Array.isArray(hit.data) && hit.data.length) return hit.data;
      } catch {}
      const { data, error } = await sb.from("nexora_companies").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      try { sessionStorage.setItem("nexus_comps_cache", JSON.stringify({ ts: Date.now(), data: data || [] })); } catch {}
      return data || [];
    }
    return ensureDemo().companies;
  }
  async function createCompany({ name, industry, plan }) {
    if (mode === "supabase") {
      const { data: c, error } = await sb.from("nexora_companies").insert([{ name, industry, plan }]).select().single();
      if (error) throw error;
      await sb.from("nexora_settings").insert([{ company_id: c.id, ai_business_name: name }]);
      return c;
    }
    const s = ensureDemo(), c = { id: uuid(), name, industry: industry || "Universal", plan: plan || "Pro", created_at: new Date().toISOString() };
    s.companies.unshift(c); s.settings[c.id] = defaultSettingsObj(c.id, name); saveDemo(s); return c;
  }

  // Users (never return password or password_hash to frontend)
  async function fetchUsers(cid) {
    if (mode === "supabase") {
      try {
        const { data, error } = await sb.from("nexora_users")
          .select("id,company_id,name,email,department,designation,role,skills,active,created_at,password_updated_at,last_login_at")
          .eq("company_id", cid);
        return error ? [] : (data || []);
      } catch { return []; }
    }
    return ensureDemo().users.filter((u) => u.company_id === cid).map(({ password, password_hash, ...safe }) => safe);
  }
  async function createUser(cid, p) {
    const rec = { company_id: cid, name: p.name.trim(), email: p.email.trim(), department: p.department || "Sales", role: p.role || "Sales Rep", skills: p.skills || "", active: true };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.users.push(c); saveDemo(s); return c;
  }
  async function updateUser(id, u) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_users").update(u).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.users.findIndex((x) => x.id === id); if (i !== -1) s.users[i] = { ...s.users[i], ...u }; saveDemo(s); return s.users[i];
  }
  async function deleteUser(id) {
    if (mode === "supabase") { await sb.from("nexora_users").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.users = s.users.filter((u) => u.id !== id); saveDemo(s); return true;
  }

  // Products (Anchor entity)
  async function fetchProducts(cid) { return mode === "supabase" ? await safeSelect("nexora_products", cid, "created_at", false) : ensureDemo().products.filter((p) => p.company_id === cid); }
  async function createProduct(cid, p) {
    const rec = { company_id: cid, name: p.name.trim(), category: p.category || "General", price: Number(p.price || 0), currency: p.currency || "INR", color: p.color || "#6366f1", description: (p.description || "").trim() };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.products.push(c); saveDemo(s); return c;
  }
  async function updateProduct(id, u) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_products").update(u).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.products.findIndex((x) => x.id === id); if (i !== -1) s.products[i] = { ...s.products[i], ...u }; saveDemo(s); return s.products[i];
  }
  async function deleteProduct(id) {
    if (mode === "supabase") { const { error } = await sb.from("nexora_products").delete().eq("id", id); if (error) throw error; return true; }
    const s = ensureDemo(); s.products = s.products.filter((p) => p.id !== id); saveDemo(s); return true;
  }
  async function cascadeDeleteProduct(id, { deleteLeads = false } = {}) {
    if (mode === "supabase") {
      const { data: pPipes } = await sb.from("nexora_pipelines").select("id").eq("product_id", id);
      const pipeIds = (pPipes || []).map((p) => p.id);
      if (deleteLeads) {
        await sb.from("nexora_leads").delete().eq("product_id", id);
        if (pipeIds.length) await sb.from("nexora_leads").delete().in("pipeline_id", pipeIds);
      } else {
        await sb.from("nexora_leads").update({ product_id: null, pipeline_id: null, stage_id: null }).eq("product_id", id);
        if (pipeIds.length) await sb.from("nexora_leads").update({ pipeline_id: null, stage_id: null }).in("pipeline_id", pipeIds);
      }
      await sb.from("nexora_workflows").delete().eq("product_id", id);
      await sb.from("nexora_forms").delete().eq("product_id", id);
      await sb.from("nexora_templates").delete().eq("product_id", id);
      if (pipeIds.length) await sb.from("nexora_assignment_rules").delete().in("pipeline_id", pipeIds);
      await sb.from("nexora_assignment_rules").delete().eq("product_id", id);
      await sb.from("nexora_pipelines").delete().eq("product_id", id);
      const { error } = await sb.from("nexora_products").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemo();
    const pipeIds = new Set(s.pipelines.filter((p) => p.product_id === id).map((p) => p.id));
    if (deleteLeads) {
      s.leads = s.leads.filter((l) => l.product_id !== id && !pipeIds.has(l.pipeline_id));
    } else {
      s.leads = s.leads.map((l) => (l.product_id === id || pipeIds.has(l.pipeline_id))
        ? { ...l, product_id: l.product_id === id ? null : l.product_id, pipeline_id: pipeIds.has(l.pipeline_id) ? null : l.pipeline_id, stage_id: pipeIds.has(l.pipeline_id) ? null : l.stage_id }
        : l);
    }
    s.workflows = s.workflows.filter((w) => w.product_id !== id);
    s.forms = s.forms.filter((f) => f.product_id !== id);
    s.templates = s.templates.filter((t) => t.product_id !== id);
    s.assignment_rules = (s.assignment_rules || []).filter((r) => r.product_id !== id && !pipeIds.has(r.pipeline_id));
    s.stages = s.stages.filter((st) => !pipeIds.has(st.pipeline_id));
    s.pipelines = s.pipelines.filter((p) => p.product_id !== id);
    s.products = s.products.filter((p) => p.id !== id);
    saveDemo(s);
    return true;
  }

  // Pipelines & Stages
  async function fetchPipelines(cid) { return mode === "supabase" ? await safeSelect("nexora_pipelines", cid, "created_at", true) : ensureDemo().pipelines.filter((p) => p.company_id === cid); }
  async function fetchStages(cid) { return mode === "supabase" ? await safeSelect("nexora_stages", cid, "position", true) : ensureDemo().stages.filter((st) => st.company_id === cid).sort((a, b) => (a.position || 0) - (b.position || 0)); }
  async function createPipeline(cid, { name, product_id, stagesList }) {
    const defaultStages = [
      { name: "New", color: "#3b82f6", stage_type: "open" },
      { name: "Qualified", color: "#8b5cf6", stage_type: "open" },
      { name: "Proposal", color: "#f59e0b", stage_type: "open" },
      { name: "Closed Won", color: "#10b981", stage_type: "won" },
      { name: "Closed Lost", color: "#ef4444", stage_type: "lost" }
    ];
    const items = (Array.isArray(stagesList) && stagesList.length)
      ? stagesList.map((st, i) => typeof st === "string"
        ? { name: st.trim(), color: defaultStages[i % defaultStages.length].color, stage_type: /won/i.test(st) ? "won" : /lost/i.test(st) ? "lost" : "open" }
        : st)
      : defaultStages;
    if (mode === "supabase") {
      const { data: pipe, error } = await sb.from("nexora_pipelines").insert([{ company_id: cid, product_id: product_id || null, name: name.trim() }]).select().single();
      if (error) throw error;
      await sb.from("nexora_stages").insert(items.map((st, i) => ({ company_id: cid, pipeline_id: pipe.id, name: st.name, position: i + 1, color: st.color || "#6366f1", stage_type: st.stage_type || "open" })));
      return pipe;
    }
    const s = ensureDemo(), pipe = { id: uuid(), company_id: cid, product_id: product_id || null, name: name.trim(), created_at: new Date().toISOString() };
    s.pipelines.push(pipe);
    items.forEach((st, i) => s.stages.push({ id: uuid(), company_id: cid, pipeline_id: pipe.id, name: st.name, position: i + 1, color: st.color || "#6366f1", stage_type: st.stage_type || "open" }));
    saveDemo(s); return pipe;
  }
  async function deletePipeline(id, { deleteLeads = false } = {}) {
    if (mode === "supabase") {
      if (deleteLeads) {
        await sb.from("nexora_leads").delete().eq("pipeline_id", id);
      } else {
        await sb.from("nexora_leads").update({ pipeline_id: null, stage_id: null }).eq("pipeline_id", id);
      }
      const { error } = await sb.from("nexora_pipelines").delete().eq("id", id);
      if (error) throw error;
      return true;
    }
    const s = ensureDemo();
    if (deleteLeads) s.leads = s.leads.filter((l) => l.pipeline_id !== id);
    else s.leads = s.leads.map((l) => (l.pipeline_id === id ? { ...l, pipeline_id: null, stage_id: null } : l));
    s.forms = s.forms.map((f) => (f.pipeline_id === id ? { ...f, pipeline_id: null, stage_id: null } : f));
    s.assignment_rules = (s.assignment_rules || []).filter((r) => r.pipeline_id !== id);
    s.pipelines = s.pipelines.filter((p) => p.id !== id);
    s.stages = s.stages.filter((st) => st.pipeline_id !== id);
    saveDemo(s);
    return true;
  }
  async function addStage(cid, pipelineId, name, color = "#64748b", stage_type = "open") {
    const pos = (await fetchStages(cid)).filter((x) => x.pipeline_id === pipelineId).length + 1;
    const rec = { company_id: cid, pipeline_id: pipelineId, name: name.trim(), position: pos, color, stage_type };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid() }; s.stages.push(c); saveDemo(s); return c;
  }
  async function updateStage(id, u) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_stages").update(u).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.stages.findIndex((x) => x.id === id); if (i !== -1) s.stages[i] = { ...s.stages[i], ...u }; saveDemo(s); return s.stages[i];
  }
  async function deleteStage(id) {
    if (mode === "supabase") { await sb.from("nexora_stages").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.stages = s.stages.filter((x) => x.id !== id); saveDemo(s); return true;
  }

  // Forms
  async function fetchForms(cid) { return mode === "supabase" ? await safeSelect("nexora_forms", cid, "created_at", false) : ensureDemo().forms.filter((f) => f.company_id === cid); }
  async function fetchFormById(fid) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_forms").select("*").eq("id", fid).maybeSingle(); if (error) throw error; return data; }
    return ensureDemo().forms.find((f) => f.id === fid) || null;
  }
  async function saveForm(cid, p) {
    const rec = {
      company_id: cid, product_id: p.product_id || null, pipeline_id: p.pipeline_id || null,
      stage_id: p.stage_id || null, name: p.name.trim(), description: (p.description || "").trim(),
      fields: Array.isArray(p.fields) ? p.fields : [], status: p.status || "draft", settings: p.settings || {},
      source_mode: p.source_mode || "auto", source_id: p.source_id || null,
      source_ids: Array.isArray(p.source_ids) ? p.source_ids : (p.source_id ? [p.source_id] : []),
      fallback_source_id: p.fallback_source_id || null, campaign_id: p.campaign_id || null
    };
    if (mode === "supabase") {
      const { data, error } = p.id
        ? await sb.from("nexora_forms").update(rec).eq("id", p.id).select().single()
        : await sb.from("nexora_forms").insert([rec]).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo();
    if (p.id) { const i = s.forms.findIndex((x) => x.id === p.id); if (i !== -1) { s.forms[i] = { ...s.forms[i], ...rec }; saveDemo(s); return s.forms[i]; } }
    const c = { ...rec, id: p.id || uuid(), created_at: new Date().toISOString() }; s.forms.unshift(c); saveDemo(s); return c;
  }
  async function deleteForm(id) {
    if (mode === "supabase") { await sb.from("nexora_forms").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.forms = s.forms.filter((f) => f.id !== id); saveDemo(s); return true;
  }
  async function fetchFormSubmissions(formId) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_form_submissions").select("*").eq("form_id", formId).order("created_at", { ascending: false }).limit(100); return error ? [] : (data || []); }
    const s = ensureDemo(); s.form_submissions = s.form_submissions || [];
    return s.form_submissions.filter((x) => x.form_id === formId).sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }
  async function saveFormSubmission(cid, { form_id, lead_id = null, payload = {} }) {
    const rec = { company_id: cid, form_id, lead_id, payload };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_form_submissions").insert([rec]).select().single(); return error ? null : data; }
    const s = ensureDemo(); s.form_submissions = s.form_submissions || [];
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.form_submissions.unshift(c); saveDemo(s); return c;
  }

  // Leads / Deals
  async function fetchLeads(cid) { return mode === "supabase" ? await safeSelect("nexora_leads", cid, "created_at", false) : ensureDemo().leads.filter((l) => l.company_id === cid); }
  async function createLead(cid, p) {
    const rec = {
      company_id: cid, product_id: p.product_id || null, product_name: p.product_name || "",
      pipeline_id: p.pipeline_id || null, stage_id: p.stage_id || null, form_id: p.form_id || null,
      owner_id: p.owner_id || null, name: p.name.trim(), phone: (p.phone || "").trim(), email: (p.email || "").trim(),
      company: (p.company || "").trim(), country: (p.country || "").trim(), source: p.source || "Manual",
      source_id: p.source_id || null, campaign_id: p.campaign_id || null,
      deal_value: Number(p.deal_value || 0), priority: p.priority || "Medium",
      assigned_type: p.assigned_type || (p.owner_id ? "employee" : "ai"),
      assigned_name: p.assigned_name || "Unassigned", ai_mode: p.ai_mode || "hybrid",
      notes: p.notes || "", due_date: p.due_date || null, tags: Array.isArray(p.tags) ? p.tags : [],
      custom_fields: p.custom_fields || {}, is_hidden: false
    };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.leads.unshift(c); saveDemo(s); return c;
  }
  async function updateLead(id, u) {
    const patch = { ...u, updated_at: new Date().toISOString() };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_leads").update(patch).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.leads.findIndex((l) => l.id === id); if (i !== -1) s.leads[i] = { ...s.leads[i], ...patch }; saveDemo(s); return s.leads[i];
  }
  async function deleteLead(id) {
    if (mode === "supabase") { const { error } = await sb.from("nexora_leads").delete().eq("id", id); if (error) throw error; return true; }
    const s = ensureDemo(); s.leads = s.leads.filter((l) => l.id !== id); saveDemo(s); return true;
  }

  // Inquiries & Messages
  async function fetchInquiries(cid) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_inquiries").select("*").eq("company_id", cid).eq("status", "open").order("updated_at", { ascending: false }); return error ? [] : (data || []); }
    return ensureDemo().inquiries.filter((i) => i.company_id === cid && i.status === "open");
  }
  async function dismissInquiry(id) {
    if (mode === "supabase") { await sb.from("nexora_inquiries").update({ status: "dismissed" }).eq("id", id); return true; }
    const s = ensureDemo(), i = s.inquiries.find((x) => x.id === id); if (i) i.status = "dismissed"; saveDemo(s); return true;
  }
  async function fetchMessages(leadId, inquiryId = null, channel = null) {
    if (mode === "supabase") {
      let q = sb.from("nexora_messages").select("*").order("created_at", { ascending: true });
      if (leadId) q = q.eq("lead_id", leadId);
      else if (inquiryId) q = q.eq("inquiry_id", inquiryId);
      if (channel) q = q.eq("channel", channel);
      const { data, error } = await q; if (error) return []; return data || [];
    }
    return ensureDemo().messages.filter((m) => (leadId ? m.lead_id === leadId : inquiryId ? m.inquiry_id === inquiryId : true) && (!channel || m.channel === channel));
  }
  async function logMessage(cid, m) {
    const rec = { company_id: cid, lead_id: m.lead_id || null, inquiry_id: m.inquiry_id || null, channel: m.channel, direction: m.direction || "outbound", recipient: m.recipient || "", subject: m.subject || "", body: m.body, status: m.status || "sent", is_ai: Boolean(m.is_ai) };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_messages").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.messages.push(c); saveDemo(s); return c;
  }

  // Templates (rich WABA + Email + named variables)
  async function fetchTemplates(cid) { return mode === "supabase" ? await safeSelect("nexora_templates", cid, "created_at", false) : ensureDemo().templates.filter((t) => t.company_id === cid); }
  async function saveTemplate(cid, t) {
    const rec = {
      company_id: cid, product_id: t.product_id || null, channel: t.channel || "whatsapp",
      name: t.name.trim(), subject: (t.subject || "").trim(), preheader: (t.preheader || "").trim(),
      from_name: (t.from_name || "").trim(), body: t.body || "",
      meta_template_name: t.meta_template_name || (t.channel === "whatsapp" ? t.name.toLowerCase().replace(/[^a-z0-9_]+/g, "_") : null),
      meta_category: t.meta_category || "MARKETING", meta_language: t.meta_language || "en_US",
      approval_status: t.approval_status || "DRAFT",
      header: t.header || { type: "none", text: "", mediaUrl: "" },
      footer: t.footer || "", buttons: Array.isArray(t.buttons) ? t.buttons : [],
      list_message: t.list_message || { enabled: false, buttonText: "View options", title: "", description: "", sections: [] },
      carousel: t.carousel || { enabled: false, cards: [] },
      variables: Array.isArray(t.variables) ? t.variables : [],
      param_map: Array.isArray(t.param_map) ? t.param_map : []
    };
    if (mode === "supabase") {
      const { data, error } = t.id
        ? await sb.from("nexora_templates").update(rec).eq("id", t.id).select().single()
        : await sb.from("nexora_templates").insert([rec]).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo();
    if (t.id) { const i = s.templates.findIndex((x) => x.id === t.id); if (i !== -1) { s.templates[i] = { ...s.templates[i], ...rec }; saveDemo(s); return s.templates[i]; } }
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.templates.unshift(c); saveDemo(s); return c;
  }
  async function deleteTemplate(id) {
    if (mode === "supabase") { await sb.from("nexora_templates").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.templates = s.templates.filter((t) => t.id !== id); saveDemo(s); return true;
  }

  // Workflows (product-scoped graph_data: { nodes, edges })
  async function fetchWorkflows(cid) { return mode === "supabase" ? await safeSelect("nexora_workflows", cid, "created_at", false) : ensureDemo().workflows.filter((w) => w.company_id === cid); }
  async function saveWorkflow(cid, wf) {
    const rec = {
      company_id: cid, product_id: wf.product_id || null, pipeline_id: wf.pipeline_id || null,
      name: wf.name.trim(), trigger_type: wf.trigger_type || "new_lead",
      trigger_config: wf.trigger_config || {}, steps: Array.isArray(wf.steps) ? wf.steps : [],
      graph_data: wf.graph_data || { nodes: [], edges: [] }, active: wf.active === true
    };
    if (mode === "supabase") {
      const { data, error } = wf.id
        ? await sb.from("nexora_workflows").update(rec).eq("id", wf.id).select().single()
        : await sb.from("nexora_workflows").insert([rec]).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo();
    if (wf.id) { const i = s.workflows.findIndex((x) => x.id === wf.id); if (i !== -1) { s.workflows[i] = { ...s.workflows[i], ...rec }; saveDemo(s); return s.workflows[i]; } }
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.workflows.unshift(c); saveDemo(s); return c;
  }
  async function deleteWorkflow(id) {
    if (mode === "supabase") { await sb.from("nexora_workflows").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.workflows = s.workflows.filter((w) => w.id !== id); saveDemo(s); return true;
  }

  // Lead Assignment Rules & Logs
  async function fetchAssignmentRules(cid) {
    if (mode === "supabase") return await safeSelect("nexora_assignment_rules", cid, "priority", true);
    const s = ensureDemo(); s.assignment_rules = s.assignment_rules || [];
    return s.assignment_rules.filter((r) => r.company_id === cid).sort((a, b) => (a.priority || 99) - (b.priority || 99));
  }
  async function saveAssignmentRule(cid, r) {
    const rec = {
      company_id: cid, pipeline_id: r.pipeline_id, name: r.name.trim(),
      active: r.active !== false, priority: Number(r.priority || 1),
      priority_order: Number(r.priority || 1),
      rule_type: r.rule_type || "round_robin",
      strategy: r.rule_type || "round_robin",
      target_user_id: r.config?.userId || null,
      pointer: Number(r.pointer || 0),
      config: r.config || {}, conditions: r.conditions || {}
    };
    if (mode === "supabase") {
      const { data, error } = r.id
        ? await sb.from("nexora_assignment_rules").update(rec).eq("id", r.id).select().single()
        : await sb.from("nexora_assignment_rules").insert([rec]).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo(); s.assignment_rules = s.assignment_rules || [];
    if (r.id) { const i = s.assignment_rules.findIndex((x) => x.id === r.id); if (i !== -1) { s.assignment_rules[i] = { ...s.assignment_rules[i], ...rec }; saveDemo(s); return s.assignment_rules[i]; } }
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.assignment_rules.push(c); saveDemo(s); return c;
  }
  async function updateAssignmentRule(id, patch) {
    if (mode === "supabase") { await sb.from("nexora_assignment_rules").update(patch).eq("id", id); return true; }
    const s = ensureDemo(); const i = (s.assignment_rules || []).findIndex((x) => x.id === id);
    if (i !== -1) s.assignment_rules[i] = { ...s.assignment_rules[i], ...patch }; saveDemo(s); return true;
  }
  async function deleteAssignmentRule(id) {
    if (mode === "supabase") { await sb.from("nexora_assignment_rules").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.assignment_rules = (s.assignment_rules || []).filter((x) => x.id !== id); saveDemo(s); return true;
  }
  async function fetchAssignmentLog(cid) {
    if (mode === "supabase") return await safeSelect("nexora_assignment_log", cid, "created_at", false);
    const s = ensureDemo(); s.assignment_log = s.assignment_log || [];
    return s.assignment_log.filter((x) => x.company_id === cid).slice(0, 50);
  }
  async function logAssignment(cid, l) {
    const rec = { company_id: cid, ...l };
    if (mode === "supabase") { await sb.from("nexora_assignment_log").insert([rec]); return rec; }
    const s = ensureDemo(); s.assignment_log = s.assignment_log || [];
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.assignment_log.unshift(c); s.assignment_log = s.assignment_log.slice(0, 100); saveDemo(s); return c;
  }

  // WABA Numbers, Broadcasts, Campaigns
  async function fetchWabaNumbers(cid) { return mode === "supabase" ? await safeSelect("nexora_waba_numbers", cid) : (ensureDemo().waba_numbers || []).filter((x) => x.company_id === cid); }
  async function addWabaNumber(cid, p) {
    const rec = { company_id: cid, label: p.label, phone: p.phone, waba_id: p.waba_id || "", quality: p.quality || "HIGH", status: p.status || "PENDING" };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_waba_numbers").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.waba_numbers = s.waba_numbers || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.waba_numbers.unshift(c); saveDemo(s); return c;
  }
  async function deleteWabaNumber(id) {
    if (mode === "supabase") { await sb.from("nexora_waba_numbers").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.waba_numbers = (s.waba_numbers || []).filter((x) => x.id !== id); saveDemo(s); return true;
  }
  async function fetchBroadcasts(cid) { return mode === "supabase" ? await safeSelect("nexora_broadcasts", cid) : (ensureDemo().broadcasts || []).filter((x) => x.company_id === cid); }
  async function createBroadcast(cid, b) {
    const rec = { company_id: cid, ...b };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_broadcasts").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.broadcasts = s.broadcasts || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.broadcasts.unshift(c); saveDemo(s); return c;
  }
  async function fetchCampaigns(cid) { return mode === "supabase" ? await safeSelect("nexora_campaigns", cid) : (ensureDemo().campaigns || []).filter((x) => x.company_id === cid); }
  async function createCampaign(cid, cp) {
    const rec = { company_id: cid, ...cp };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_campaigns").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.campaigns = s.campaigns || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.campaigns.unshift(c); saveDemo(s); return c;
  }

  // Custom Fields & API Keys
  async function fetchCustomFields(cid) { return mode === "supabase" ? await safeSelect("nexora_custom_fields", cid) : (ensureDemo().custom_fields || []).filter((x) => x.company_id === cid); }
  async function addCustomField(cid, f) {
    const rec = { company_id: cid, entity: f.entity, label: f.label, field_type: f.field_type };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_custom_fields").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.custom_fields = s.custom_fields || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.custom_fields.push(c); saveDemo(s); return c;
  }
  async function deleteCustomField(id) {
    if (mode === "supabase") { await sb.from("nexora_custom_fields").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.custom_fields = (s.custom_fields || []).filter((x) => x.id !== id); saveDemo(s); return true;
  }
  async function fetchApiKeys(cid) { return mode === "supabase" ? await safeSelect("nexora_api_keys", cid) : (ensureDemo().api_keys || []).filter((x) => x.company_id === cid); }
  async function addApiKey(cid, k) {
    const rec = { company_id: cid, label: k.label, key_masked: k.key_masked, last_used: new Date().toISOString() };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_api_keys").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.api_keys = s.api_keys || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.api_keys.unshift(c); saveDemo(s); return c;
  }
  async function deleteApiKey(id) {
    if (mode === "supabase") { await sb.from("nexora_api_keys").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.api_keys = (s.api_keys || []).filter((x) => x.id !== id); saveDemo(s); return true;
  }

  // Settings, Activities, Tickets, Feedbacks, Blocked
  async function fetchSettings(cid) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").select("*").eq("company_id", cid).maybeSingle(); if (error) return defaultSettingsObj(cid); return data ? { ...defaultSettingsObj(cid), ...data } : defaultSettingsObj(cid); }
    const s = ensureDemo(); return s.settings[cid] ? { ...defaultSettingsObj(cid), ...s.settings[cid] } : defaultSettingsObj(cid);
  }
  async function saveSettings(cid, u) {
    const p = { ...u, company_id: cid, updated_at: new Date().toISOString() };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_settings").upsert([p], { onConflict: "company_id" }).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.settings[cid] = { ...(s.settings[cid] || defaultSettingsObj(cid)), ...p }; saveDemo(s); return s.settings[cid];
  }
  async function fetchActivities(cid) { return mode === "supabase" ? await safeSelect("nexora_activities", cid, "created_at", false) : ensureDemo().activities.filter((a) => a.company_id === cid); }
  async function addActivity(cid, leadId, type, content, by = "System") {
    const rec = { company_id: cid, lead_id: leadId, type, content, created_by: by };
    if (mode === "supabase") { const { data } = await sb.from("nexora_activities").insert([rec]).select().single(); return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.activities.unshift(c); s.activities = s.activities.slice(0, 60); saveDemo(s); return c;
  }
  async function fetchTickets(cid) { return mode === "supabase" ? await safeSelect("nexora_tickets", cid) : ensureDemo().tickets.filter((t) => t.company_id === cid); }
  async function createTicket(cid, t) {
    const rec = { company_id: cid, ticket_code: "TKT-" + Math.floor(1000 + Math.random() * 9000), customer_name: t.customer_name.trim(), contact: t.contact || "", category: t.category || "General", description: t.description.trim(), priority: t.priority || "Medium", status: "Open" };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_tickets").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.tickets.unshift(c); saveDemo(s); return c;
  }
  async function updateTicket(id, u) {
    if (mode === "supabase") { await sb.from("nexora_tickets").update(u).eq("id", id); return true; }
    const s = ensureDemo(), i = s.tickets.findIndex((t) => t.id === id); if (i !== -1) s.tickets[i] = { ...s.tickets[i], ...u }; saveDemo(s); return true;
  }
  async function fetchFeedbacks(cid) { return mode === "supabase" ? await safeSelect("nexora_feedbacks", cid) : ensureDemo().feedbacks.filter((f) => f.company_id === cid); }
  async function createFeedback(cid, f) {
    const rec = { company_id: cid, ticket_id: f.ticket_id || null, lead_id: f.lead_id || null, customer_name: f.customer_name.trim(), rating: Number(f.rating), comment: f.comment || "" };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_feedbacks").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.feedbacks.unshift(c); saveDemo(s); return c;
  }
  async function fetchBlockedContacts(cid) { return mode === "supabase" ? await safeSelect("nexora_blocked_contacts", cid) : (ensureDemo().blocked || []).filter((b) => b.company_id === cid); }
  async function blockContact(cid, { channel = "whatsapp", contact_value, reason = "Blocked by user" }) {
    const clean = channel === "email" ? String(contact_value || "").trim().toLowerCase() : String(contact_value || "").replace(/[^0-9]/g, "");
    if (!clean) return null;
    const rec = { company_id: cid, channel, contact_value: clean, reason };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_blocked_contacts").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(); s.blocked = s.blocked || []; const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.blocked.unshift(c); saveDemo(s); return c;
  }
  async function unblockContact(id) {
    if (mode === "supabase") { await sb.from("nexora_blocked_contacts").delete().eq("id", id); return true; }
    const s = ensureDemo(); s.blocked = (s.blocked || []).filter((b) => b.id !== id); saveDemo(s); return true;
  }
  const setLeadHidden = (id, h = true) => updateLead(id, { is_hidden: !!h });
  async function setInquiryHidden(id, h = true) {
    if (mode === "supabase") { await sb.from("nexora_inquiries").update({ is_hidden: !!h }).eq("id", id); return true; }
    const s = ensureDemo(); const i = s.inquiries.find((x) => x.id === id); if (i) i.is_hidden = !!h; saveDemo(s); return true;
  }
  async function fetchWorkflowRuns(cid) { return mode === "supabase" ? await safeSelect("nexora_workflow_runs", cid) : (ensureDemo().workflow_runs || []).filter((r) => r.company_id === cid); }

  // Sources (Custom Lead Sources + protected Unknown)
  async function fetchSources(cid) {
    if (mode === "supabase") {
      const rows = await safeSelect("nexora_sources", cid, "created_at", true);
      return rows;
    }
    return ensureDemo().sources.filter((x) => x.company_id === cid);
  }
  async function createSource(cid, p) {
    const rec = {
      company_id: cid, name: p.name.trim(), description: (p.description || "").trim(),
      utm_value: (p.utm_value || "").trim().toLowerCase().replace(/\s+/g, "_"),
      color: p.color || "#6366f1", active: p.active !== false, is_system: false
    };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_sources").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.sources.push(c); saveDemo(s); return c;
  }
  async function updateSource(id, u) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_sources").update(u).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.sources.findIndex((x) => x.id === id); if (i !== -1) s.sources[i] = { ...s.sources[i], ...u }; saveDemo(s); return s.sources[i];
  }
  async function deleteSource(id) {
    if (mode === "supabase") { const { error } = await sb.from("nexora_sources").delete().eq("id", id); if (error) throw error; return true; }
    const s = ensureDemo(); s.sources = s.sources.filter((x) => x.id !== id); saveDemo(s); return true;
  }

  // Marketing / Attribution Campaigns (separate from Email nexora_campaigns)
  async function fetchMarketingCampaigns(cid) {
    if (mode === "supabase") return await safeSelect("nexora_marketing_campaigns", cid, "created_at", false);
    return ensureDemo().marketing_campaigns.filter((x) => x.company_id === cid);
  }
  async function createMarketingCampaign(cid, p) {
    const rec = {
      company_id: cid, name: p.name.trim(),
      source_ids: Array.isArray(p.source_ids) ? p.source_ids : [],
      utm_campaign: (p.utm_campaign || "").trim().toLowerCase().replace(/\s+/g, "_"),
      start_date: p.start_date || null, end_date: p.end_date || null,
      budget: Number(p.budget || 0), status: p.status || "ACTIVE"
    };
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_marketing_campaigns").insert([rec]).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.marketing_campaigns.unshift(c); saveDemo(s); return c;
  }
  async function updateMarketingCampaign(id, u) {
    if (mode === "supabase") { const { data, error } = await sb.from("nexora_marketing_campaigns").update(u).eq("id", id).select().single(); if (error) throw error; return data; }
    const s = ensureDemo(), i = s.marketing_campaigns.findIndex((x) => x.id === id); if (i !== -1) s.marketing_campaigns[i] = { ...s.marketing_campaigns[i], ...u }; saveDemo(s); return s.marketing_campaigns[i];
  }
  async function deleteMarketingCampaign(id) {
    if (mode === "supabase") { const { error } = await sb.from("nexora_marketing_campaigns").delete().eq("id", id); if (error) throw error; return true; }
    const s = ensureDemo(); s.marketing_campaigns = s.marketing_campaigns.filter((x) => x.id !== id); saveDemo(s); return true;
  }

  // Per-Contact Isolated AI Memory
  function normKey(channel, val) {
    return channel === "email" ? String(val || "").trim().toLowerCase() : String(val || "").replace(/[^0-9]/g, "");
  }
  async function fetchAiMemory(cid, channel, contactValue) {
    const key = normKey(channel, contactValue);
    if (!key) return null;
    if (mode === "supabase") {
      try {
        const { data, error } = await sb.from("nexora_ai_memories").select("*").eq("company_id", cid).eq("channel", channel).eq("contact_key", key).maybeSingle();
        return error ? null : data;
      } catch { return null; }
    }
    return (ensureDemo().ai_memories || []).find((m) => m.company_id === cid && m.channel === channel && m.contact_key === key) || null;
  }
  async function saveAiMemory(cid, mem) {
    const channel = mem.channel || "whatsapp";
    const key = normKey(channel, mem.contact_key);
    if (!key) return null;
    const rec = {
      company_id: cid, channel, contact_key: key,
      lead_id: mem.lead_id || null, inquiry_id: mem.inquiry_id || null,
      summary: String(mem.summary || ""), facts: mem.facts || {},
      last_user_message: String(mem.last_user_message || ""), last_ai_reply: String(mem.last_ai_reply || ""),
      turn_count: Number(mem.turn_count || 0), updated_at: new Date().toISOString()
    };
    if (mode === "supabase") {
      const { data, error } = await sb.from("nexora_ai_memories").upsert([rec], { onConflict: "company_id,channel,contact_key" }).select().single();
      if (error) throw error; return data;
    }
    const s = ensureDemo(); s.ai_memories = s.ai_memories || [];
    const i = s.ai_memories.findIndex((m) => m.company_id === cid && m.channel === channel && m.contact_key === key);
    if (i !== -1) { s.ai_memories[i] = { ...s.ai_memories[i], ...rec }; saveDemo(s); return s.ai_memories[i]; }
    const c = { ...rec, id: uuid(), created_at: new Date().toISOString() }; s.ai_memories.push(c); saveDemo(s); return c;
  }
  async function deleteAiMemory(cid, channel, contactValue) {
    const key = normKey(channel, contactValue);
    if (!key) return true;
    if (mode === "supabase") {
      await sb.from("nexora_ai_memories").delete().eq("company_id", cid).eq("channel", channel).eq("contact_key", key);
      return true;
    }
    const s = ensureDemo();
    s.ai_memories = (s.ai_memories || []).filter((m) => !(m.company_id === cid && m.channel === channel && m.contact_key === key));
    saveDemo(s); return true;
  }

  // Demo export / import / reset
  function exportDemoStore() { return JSON.stringify(ensureDemo(), null, 2); }
  function importDemoStore(json) { const parsed = JSON.parse(json); saveDemo({ ...buildSeed(), ...parsed }); return true; }
  function resetDemoStore() { localStorage.removeItem(LS_KEY); ensureDemo(); return true; }

  return {
    init, getMode, getEnv, defaultIntegrations,
    fetchCompanies, createCompany,
    fetchUsers, createUser, updateUser, deleteUser,
    fetchProducts, createProduct, updateProduct, deleteProduct, cascadeDeleteProduct,
    fetchPipelines, deletePipeline, fetchStages, createPipeline, addStage, updateStage, deleteStage,
    fetchForms, fetchFormById, saveForm, deleteForm, fetchFormSubmissions, saveFormSubmission,
    fetchLeads, createLead, updateLead, deleteLead,
    fetchInquiries, dismissInquiry, fetchMessages, logMessage,
    fetchSettings, saveSettings,
    fetchTemplates, saveTemplate, deleteTemplate,
    fetchWorkflows, saveWorkflow, deleteWorkflow, fetchWorkflowRuns,
    fetchAssignmentRules, saveAssignmentRule, updateAssignmentRule, deleteAssignmentRule, fetchAssignmentLog, logAssignment,
    fetchWabaNumbers, addWabaNumber, deleteWabaNumber, fetchBroadcasts, createBroadcast, fetchCampaigns, createCampaign,
    fetchCustomFields, addCustomField, deleteCustomField, fetchApiKeys, addApiKey, deleteApiKey,
    fetchActivities, addActivity, fetchTickets, createTicket, updateTicket, fetchFeedbacks, createFeedback,
    fetchBlockedContacts, blockContact, unblockContact, setLeadHidden, setInquiryHidden,
    fetchSources, createSource, updateSource, deleteSource,
    fetchMarketingCampaigns, createMarketingCampaign, updateMarketingCampaign, deleteMarketingCampaign,
    fetchAiMemory, saveAiMemory, deleteAiMemory,
    exportDemoStore, importDemoStore, resetDemoStore
  };
})();
