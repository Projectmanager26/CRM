/**
 * NexusCRM V5.1 — Bulletproof Controller
 * Fixes: Hobby-safe Vercel deploy, guaranteed UUID workspace boot, full try/catch error reporting, default Light Mode + Dark Mode toggle.
 */
(function () {
  const THEME_KEY = "nexus_v51_theme";
  const S = {
    companyId: null, companies: [], users: [], products: [], pipelines: [], stages: [],
    forms: [], rules: [], leads: [], activities: [], settings: null, templates: [],
    tickets: [], feedbacks: [], workflows: [], workflowRuns: [],
    page: "dashboard", settingsTab: "vars", activePipeId: null, pipeFilter: "all",
    inboxChannel: "whatsapp", inboxLeadId: null, activeWfId: null, fbFields: []
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (str) => String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => ((window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹") + Number(n || 0).toLocaleString("en-IN");
  const baseUrl = () => window.location.origin + window.location.pathname.replace(/index\.html$/, "");
  const initials = (n) => String(n || "NX").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; } };
  const prodName = (id) => S.products.find((p) => p.id === id)?.name || "General";
  const stageName = (id) => S.stages.find((s) => s.id === id)?.name || "New";

  const SYS_VARS = [
    { key: "customer_name", label: "Lead Name" }, { key: "product_name", label: "Product" },
    { key: "stage_name", label: "Stage" }, { key: "deal_value", label: "Deal Value" },
    { key: "assigned_to", label: "Assigned To" }, { key: "feedback_link", label: "Feedback Link" }
  ];

  function toast(msg, type = "ok") {
    const el = document.createElement("div"); el.className = "toast " + type; el.textContent = msg;
    $("#toasts").appendChild(el); setTimeout(() => el.remove(), 4000);
  }
  function openModal(html) { $("#modal").innerHTML = html; $("#overlay").classList.add("on"); }
  function closeModal() { $("#overlay").classList.remove("on"); }
  window.closeModal = closeModal;

  function getVarMap(lead = null) {
    const map = {};
    (S.settings?.dynamic_variables || []).forEach((v) => { if (v?.key) map[v.key.trim()] = v.value || ""; });
    const l = lead || S.leads[0] || { id: "LEAD-1", name: "Rahul Sharma", deal_value: 500000, assigned_name: "Sales Team" };
    map.customer_name = l.name || "Customer";
    map.product_name = prodName(l.product_id);
    map.stage_name = stageName(l.stage_id);
    map.deal_value = money(l.deal_value);
    map.assigned_to = l.assigned_name || "Sales Team";
    map.feedback_link = `${baseUrl()}feedback.html?company_id=${encodeURIComponent(S.companyId || "")}&lead_id=${encodeURIComponent(l.id || "")}&name=${encodeURIComponent(l.name || "")}`;
    return map;
  }

  function resolveVars(text, lead = null) {
    if (!text) return "";
    const map = getVarMap(lead);
    return String(text).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m));
  }

  function renderChips(container, target) {
    if (!container) return;
    const cust = Array.isArray(S.settings?.dynamic_variables) ? S.settings.dynamic_variables : [];
    container.innerHTML =
      SYS_VARS.map((v) => `<button type="button" class="vchip" data-v="{{${v.key}}}">{{${v.key}}}</button>`).join("") +
      cust.map((v) => `<button type="button" class="vchip cust" data-v="{{${esc(v.key)}}}">{{${esc(v.key)}}}</button>`).join("");
    container.querySelectorAll(".vchip").forEach((c) => {
      c.onclick = () => {
        const st = target.selectionStart || target.value.length, en = target.selectionEnd || target.value.length;
        target.value = target.value.slice(0, st) + c.dataset.v + target.value.slice(en);
        target.focus(); target.dispatchEvent(new Event("input"));
      };
    });
  }

  // ==================== WORKFLOW ENGINE ====================
  function delayToMs(val, unit) {
    const n = Math.max(1, Number(val || 1));
    return n * (unit === "weeks" ? 7 * 86400000 : unit === "days" ? 86400000 : unit === "hours" ? 3600000 : 60000);
  }

  async function fireWorkflowTrigger(triggerType, lead, extra = {}) {
    const matching = S.workflows.filter((w) => {
      if (!w.active || w.trigger_type !== triggerType) return false;
      if (triggerType === "stage_change" && w.trigger_config?.stage_name) {
        return String(extra.stageName || "").toLowerCase() === String(w.trigger_config.stage_name).toLowerCase();
      }
      return true;
    });
    for (const wf of matching) {
      await executeWorkflowFromStep(wf, lead, 0, [`Triggered by ${triggerType}`]);
    }
  }

  async function executeWorkflowFromStep(wf, lead, startIdx = 0, logs = []) {
    const steps = Array.isArray(wf.steps) ? wf.steps : [];
    let idx = startIdx, status = "completed", nextRunAt = null;
    while (idx < steps.length) {
      const step = steps[idx];
      if (step.type === "delay") {
        nextRunAt = new Date(Date.now() + delayToMs(step.delay_value, step.delay_unit)).toISOString();
        logs.push(`⏳ Waiting ${step.delay_value} ${step.delay_unit} (next: ${fmtTime(nextRunAt)})`);
        idx++; status = "waiting"; break;
      }
      try {
        if (step.type === "assign" && lead?.id) {
          const a = await window.NexoraDB.resolveAssignment(S.companyId, lead);
          await window.NexoraDB.updateLead(lead.id, { assigned_type: a.assigned_type, assigned_user_id: a.assigned_user_id, assigned_name: a.assigned_name });
          lead.assigned_name = a.assigned_name; logs.push(`👤 Assigned to ${a.assigned_name}`);
        } else if (step.type === "whatsapp" && lead?.phone) {
          const body = resolveVars(step.message || "", lead);
          const r = await fetch("/api/send-whatsapp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: S.companyId, to: lead.phone, message: body }) });
          const d = await r.json().catch(() => ({}));
          await window.NexoraDB.logMessage(S.companyId, { lead_id: lead.id, channel: "whatsapp", direction: "outbound", recipient: lead.phone, body, status: d.ok ? "sent" : "logged" });
          logs.push(`💬 WhatsApp ${d.ok ? "sent" : "logged"}`);
        } else if (step.type === "email" && lead?.email) {
          const body = resolveVars(step.message || "", lead), subj = resolveVars(step.subject || "Update", lead);
          const r = await fetch("/api/send-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: S.companyId, to: lead.email, subject: subj, body }) });
          const d = await r.json().catch(() => ({}));
          await window.NexoraDB.logMessage(S.companyId, { lead_id: lead.id, channel: "email", direction: "outbound", recipient: lead.email, subject: subj, body, status: d.ok ? "sent" : "logged" });
          logs.push(`📧 Email ${d.ok ? "sent" : "logged"}`);
        } else if (step.type === "ai_reply" && lead?.id) {
          const r = await fetch("/api/ai-reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: S.companyId, channel: step.channel || "whatsapp", lead: { ...lead, product_name: prodName(lead.product_id), stage_name: stageName(lead.stage_id) }, dynamicVars: getVarMap(lead) }) });
          const d = await r.json().catch(() => ({}));
          if (d.ok && d.reply) {
            await window.NexoraDB.logMessage(S.companyId, { lead_id: lead.id, channel: step.channel || "whatsapp", direction: "outbound", recipient: lead.phone || lead.email, body: d.reply, is_ai: true });
            logs.push(`🤖 AI Reply sent/logged`);
          } else { logs.push(`🤖 AI skipped (${d.error || "API key not set"})`); }
        } else if (step.type === "move_stage" && step.stage_id && lead?.id) {
          await window.NexoraDB.updateLead(lead.id, { stage_id: step.stage_id });
          logs.push(`📊 Moved to stage ${stageName(step.stage_id)}`);
        } else if (step.type === "webhook" && step.webhook_url) {
          fetch(step.webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workflow: wf.name, lead }) }).catch(() => {});
          logs.push(`🔗 Webhook fired`);
        }
      } catch (err) { logs.push(`⚠️ ${err.message}`); }
      idx++;
    }
    await window.NexoraDB.createWorkflowRun(S.companyId, {
      workflow_id: wf.id, workflow_name: wf.name, lead_id: lead?.id || null, lead_name: lead?.name || "Test Lead",
      current_step: idx, status, next_run_at: nextRunAt || new Date().toISOString(), logs
    }).catch(() => {});
    if (lead?.id) await window.NexoraDB.addActivity(S.companyId, lead.id, "note", `Workflow "${wf.name}" (${status}): ${logs[logs.length - 1] || "done"}`, "Automation").catch(() => {});
  }

  // ==================== BOOT (UUID SAFE) ====================
  async function boot() {
    const mode = window.NexoraDB.init();
    $("#dbModeBadge").className = "mode-pill " + (mode === "supabase" ? "live" : "demo");
    $("#dbModeBadge").textContent = mode === "supabase" ? "Live Supabase" : "Demo Mode";

    try {
      S.companies = await window.NexoraDB.fetchCompanies();
      if (!S.companies.length) {
        const c = await window.NexoraDB.createCompany({ name: "NexusCRM Workspace", industry: "Universal", plan: "Pro" });
        if (c) S.companies = [c];
      }
      S.companyId = S.companies[0]?.id || null;
    } catch (err) {
      toast("Supabase setup needed: " + (err.message || err) + " — Run supabase/schema_v5.sql", "err");
      S.companyId = null;
    }

    await loadAll(false);
    go("dashboard");
  }

  async function loadAll(showToast = false) {
    if (!S.companyId) { renderCurrent(); return; }
    const cid = S.companyId;
    const tasks = [
      ["users", window.NexoraDB.fetchUsers(cid)], ["products", window.NexoraDB.fetchProducts(cid)],
      ["pipelines", window.NexoraDB.fetchPipelines(cid)], ["stages", window.NexoraDB.fetchStages(cid)],
      ["forms", window.NexoraDB.fetchForms(cid)], ["rules", window.NexoraDB.fetchAssignmentRules(cid)],
      ["leads", window.NexoraDB.fetchLeads(cid)], ["activities", window.NexoraDB.fetchActivities(cid)],
      ["settings", window.NexoraDB.fetchSettings(cid)], ["templates", window.NexoraDB.fetchTemplates(cid)],
      ["tickets", window.NexoraDB.fetchTickets(cid)], ["feedbacks", window.NexoraDB.fetchFeedbacks(cid)],
      ["workflows", window.NexoraDB.fetchWorkflows(cid)], ["workflowRuns", window.NexoraDB.fetchWorkflowRuns(cid)]
    ];
    const res = await Promise.allSettled(tasks.map((t) => t[1]));
    res.forEach((r, i) => { if (r.status === "fulfilled") S[tasks[i][0]] = r.value; });

    if (!S.activePipeId || !S.pipelines.some((p) => p.id === S.activePipeId)) S.activePipeId = S.pipelines[0]?.id || null;
    if (!S.activeWfId || !S.workflows.some((w) => w.id === S.activeWfId)) S.activeWfId = S.workflows[0]?.id || null;

    const comp = S.companies.find((c) => c.id === cid);
    $("#compBadge").textContent = comp ? comp.name : "Workspace";
    renderCurrent();
    if (showToast) toast("Synced!");
  }

  function go(page) {
    S.page = page;
    $$(".nav-item").forEach((n) => n.classList.toggle("on", n.dataset.page === page));
    $$(".page").forEach((p) => p.classList.toggle("hide", p.id !== "pg-" + page));
    const titles = { dashboard: "Dashboard", pipeline: "Pipelines", leaddb: "Lead DB", inbox: "Inbox", workflows: "Workflows", support: "Support", settings: "Settings" };
    $("#pageTitle").textContent = titles[page] || "NexusCRM";
    renderCurrent();
  }

  function renderCurrent() {
    if (S.page === "dashboard") renderDash();
    if (S.page === "pipeline") renderPipeline();
    if (S.page === "leaddb") renderLeadDB();
    if (S.page === "inbox") renderInbox();
    if (S.page === "workflows") renderWorkflows();
    if (S.page === "support") renderSupport();
    if (S.page === "settings") renderSettings();
  }

  function renderDash() {
    const totalVal = S.leads.reduce((a, l) => a + Number(l.deal_value || 0), 0);
    const activeWfs = S.workflows.filter((w) => w.active).length;
    const waitingRuns = S.workflowRuns.filter((r) => r.status === "waiting").length;
    const avgCsat = S.feedbacks.length ? (S.feedbacks.reduce((a, f) => a + Number(f.rating), 0) / S.feedbacks.length).toFixed(1) + "/5" : "—";

    $("#kpis").innerHTML = [
      { l: "Pipeline Value", v: money(totalVal), d: `${S.leads.length} total leads`, ic: "fa-chart-pie", c: "#6366f1", bg: "#6366f120" },
      { l: "Active Workflows", v: activeWfs, d: `${waitingRuns} delayed run(s) queued`, ic: "fa-project-diagram", c: "#a855f7", bg: "#a855f720" },
      { l: "Products / Pipelines", v: `${S.products.length} / ${S.pipelines.length}`, d: `${S.forms.length} live product forms`, ic: "fa-box-open", c: "#10b981", bg: "#10b98120" },
      { l: "CSAT / Support", v: avgCsat, d: `${S.tickets.filter((t) => !["Resolved", "Closed"].includes(t.status)).length} open tickets`, ic: "fa-star", c: "#f59e0b", bg: "#f59e0b20" }
    ].map((k) => `<div class="kpi"><div class="kpi-top"><span class="kpi-lbl">${k.l}</span><span class="kpi-ic" style="background:${k.bg};color:${k.c}"><i class="fas ${k.ic}"></i></span></div><div class="kpi-val">${k.v}</div><div class="kpi-d">${k.d}</div></div>`).join("");

    const pStages = S.stages.filter((s) => s.pipeline_id === S.activePipeId);
    const maxCnt = Math.max(...pStages.map((st) => S.leads.filter((l) => l.stage_id === st.id).length), 1);
    $("#stageBars").innerHTML = pStages.length ? pStages.map((st) => {
      const ds = S.leads.filter((l) => l.stage_id === st.id), sum = ds.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<div class="sb"><span class="sb-name">${esc(st.name)}</span><div class="sb-track"><div class="sb-fill" style="width:${Math.max((ds.length / maxCnt) * 100, 16)}%;background:linear-gradient(90deg,${st.color || "#6366f1"},#a855f7)">${money(sum)}</div></div><span class="sb-count">${ds.length}</span></div>`;
    }).join("") : '<div class="empty">Create a pipeline in Pipelines tab.</div>';

    $("#actList").innerHTML = S.activities.length ? S.activities.slice(0, 12).map((a) => `<div class="act"><div class="act-ic" style="background:#6366f120;color:#6366f1"><i class="fas fa-bolt"></i></div><div><div class="act-txt">${esc(a.content)}</div><div class="act-time">${esc(a.created_by || "System")} · ${fmtTime(a.created_at)}</div></div></div>`).join("") : '<div class="empty">No activity yet.</div>';
  }

  function renderPipeline() {
    const sel = $("#pipeSelect");
    sel.innerHTML = S.pipelines.length
      ? S.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(prodName(p.product_id))})</option>`).join("")
      : '<option value="">No Pipelines Yet</option>';
    if (S.activePipeId) sel.value = S.activePipeId;

    $("#pipeTools").innerHTML = ["all", "Urgent", "High", "Medium", "Low"].map((f) => `<div class="chip ${S.pipeFilter === f ? "on" : ""}" data-pf="${f}">${f === "all" ? "All Priorities" : f}</div>`).join("");
    $$("[data-pf]").forEach((c) => { c.onclick = () => { S.pipeFilter = c.dataset.pf; renderPipeline(); }; });

    const q = ($("#globalSearch").value || "").toLowerCase().trim();
    const pStages = S.stages.filter((s) => s.pipeline_id === S.activePipeId);
    const pLeads = S.leads.filter((l) => l.pipeline_id === S.activePipeId && (S.pipeFilter === "all" || l.priority === S.pipeFilter) && (!q || [l.name, l.phone, l.email].some((x) => String(x || "").toLowerCase().includes(q))));

    if (!pStages.length) { $("#kanban").innerHTML = '<div class="empty" style="width:100%">Click "+ New Pipeline" above to create your first pipeline.</div>'; return; }

    $("#kanban").innerHTML = pStages.map((st) => {
      const ds = pLeads.filter((l) => l.stage_id === st.id), sum = ds.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<div class="kcol" data-stage="${st.id}">
        <div class="kcol-h"><span class="st"><span class="dot" style="background:${st.color || "#6366f1"}"></span>${esc(st.name)}</span><span class="num">${ds.length}</span></div>
        <div class="kcol-sum">${money(sum)} total</div>
        ${ds.map((l) => `<div class="kcard" draggable="true" data-id="${l.id}">
          <div class="kc-top"><div><div class="kc-title" data-open-lead="${l.id}">${esc(l.name)}</div><div class="kc-co">${esc(prodName(l.product_id))}</div></div><span class="prio p-${esc(l.priority).toLowerCase()}">${esc(l.priority)}</span></div>
          <div class="kc-amt">${money(l.deal_value)}</div>
          <div class="kc-foot">
            <div style="display:flex;align-items:center;gap:6px"><div class="kc-av">${l.assigned_type === "ai" ? "AI" : initials(l.assigned_name)}</div><span style="font-size:11px;color:var(--muted)">${esc(l.assigned_name)}</span></div>
            <div style="display:flex;gap:4px">
              <button class="ic-btn" data-qmsg="whatsapp|${l.id}"><i class="fab fa-whatsapp"></i></button>
              <button class="ic-btn" data-qmsg="email|${l.id}"><i class="fas fa-envelope"></i></button>
            </div>
          </div>
        </div>`).join("")}
      </div>`;
    }).join("");

    let dragId = null;
    $$(".kcard").forEach((c) => { c.ondragstart = () => { dragId = c.dataset.id; c.classList.add("dragging"); }; c.ondragend = () => { c.classList.remove("dragging"); dragId = null; }; });
    $$(".kcol").forEach((col) => {
      col.ondragover = (e) => { e.preventDefault(); col.classList.add("drag-over"); };
      col.ondragleave = () => col.classList.remove("drag-over");
      col.ondrop = async (e) => {
        e.preventDefault(); col.classList.remove("drag-over");
        const l = S.leads.find((x) => x.id === dragId);
        if (!l || l.stage_id === col.dataset.stage) return;
        const newN = stageName(col.dataset.stage);
        l.stage_id = col.dataset.stage; renderPipeline();
        try {
          await window.NexoraDB.updateLead(l.id, { stage_id: col.dataset.stage });
          await fireWorkflowTrigger("stage_change", l, { stageName: newN });
          toast(`Moved ${l.name} → ${newN}`);
          loadAll();
        } catch (err) { toast(err.message, "err"); }
      };
    });
    $$("[data-open-lead]").forEach((el) => { el.onclick = () => openLeadDetails(el.dataset.openLead); });
    $$("[data-qmsg]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [ch, id] = b.dataset.qmsg.split("|"); openQuickMsg(ch, id); }; });
  }

  function renderLeadDB() {
    const fp = $("#dbFilterProd"), ff = $("#dbFilterForm"), fa = $("#dbFilterAssign");
    const pv = fp.value, fv = ff.value, av = fa.value;
    fp.innerHTML = '<option value="">All Products</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    ff.innerHTML = '<option value="">All Forms (Auto Columns)</option>' + S.forms.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
    fa.innerHTML = '<option value="">All Assignees</option><option value="ai">🤖 AI Agent</option>' + S.users.map((u) => `<option value="${u.id}">👤 ${esc(u.name)}</option>`).join("");
    fp.value = pv; ff.value = fv; fa.value = av;

    const q = ($("#globalSearch").value || "").toLowerCase().trim();
    const list = S.leads.filter((l) => (!fp.value || l.product_id === fp.value) && (!ff.value || l.form_id === ff.value) && (!fa.value || (fa.value === "ai" ? l.assigned_type === "ai" : l.assigned_user_id === fa.value)) && (!q || [l.name, l.phone, l.email, JSON.stringify(l.custom_fields || {})].some((x) => String(x || "").toLowerCase().includes(q))));
    $("#leadDbCount").textContent = `${list.length} leads · Cyan columns auto-generated from Form Builder fields.`;

    const targetForms = ff.value ? S.forms.filter((f) => f.id === ff.value) : S.forms;
    const dynCols = [], seen = new Set();
    targetForms.forEach((f) => (f.fields || []).forEach((fld) => { if (fld.key && !seen.has(fld.key)) { seen.add(fld.key); dynCols.push(fld); } }));

    $("#leadDbHead").innerHTML = `<tr><th>Lead</th><th>Product / Stage</th><th>Assigned</th><th>Value</th>${dynCols.map((c) => `<th class="dyn">${esc(c.label)}</th>`).join("")}<th>Actions</th></tr>`;
    $("#leadDbBody").innerHTML = list.length ? list.map((l) => `<tr>
      <td><strong style="cursor:pointer;color:var(--brand)" data-open-lead="${l.id}">${esc(l.name)}</strong><div style="font-size:11px;color:var(--muted)">${esc(l.phone || "")} ${l.email ? "· " + esc(l.email) : ""}</div></td>
      <td>${esc(prodName(l.product_id))}<div style="font-size:11px;color:var(--muted)">${esc(stageName(l.stage_id))}</div></td>
      <td><span class="tbl-badge ${l.assigned_type === "ai" ? "b-ai" : "b-act"}">${esc(l.assigned_name)}</span></td>
      <td><b>${money(l.deal_value)}</b></td>
      ${dynCols.map((c) => `<td>${esc((l.custom_fields || {})[c.key] || "—")}</td>`).join("")}
      <td><div style="display:flex;gap:4px"><button class="ic-btn" data-qmsg="whatsapp|${l.id}"><i class="fab fa-whatsapp"></i></button><button class="ic-btn" data-qmsg="email|${l.id}"><i class="fas fa-envelope"></i></button></div></td>
    </tr>`).join("") : `<tr><td colspan="${5 + dynCols.length}" class="empty">No leads found.</td></tr>`;

    $$("#leadDbBody [data-open-lead]").forEach((el) => { el.onclick = () => openLeadDetails(el.dataset.openLead); });
    $$("#leadDbBody [data-qmsg]").forEach((b) => { b.onclick = () => { const [ch, id] = b.dataset.qmsg.split("|"); openQuickMsg(ch, id); }; });
  }

  async function renderInbox() {
    if (!S.inboxLeadId && S.leads.length) S.inboxLeadId = S.leads[0].id;
    $$("#inbTabs .inb-tab").forEach((t) => { t.classList.toggle("on", t.dataset.ch === S.inboxChannel); t.onclick = () => { S.inboxChannel = t.dataset.ch; renderInbox(); }; });
    $("#convList").innerHTML = S.leads.map((l) => `<div class="conv ${l.id === S.inboxLeadId ? "on" : ""}" data-inb="${l.id}"><div><strong>${esc(l.name)}</strong><div style="font-size:11px;color:var(--muted)">${esc(l.phone || l.email || "")}</div></div></div>`).join("") || '<div class="empty">No leads.</div>';
    $$("[data-inb]").forEach((el) => { el.onclick = () => { S.inboxLeadId = el.dataset.inb; renderInbox(); }; });
    const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return;
    $("#chatName").textContent = l.name; $("#chatSub").textContent = `${l.phone || ""} · ${l.email || ""}`;
    $("#chatAiMode").value = l.ai_mode || "hybrid";
    $("#chatSubject").style.display = S.inboxChannel === "email" ? "block" : "none";
    $("#chatTplSelect").innerHTML = '<option value="">Load Template…</option>' + S.templates.filter((t) => t.channel === S.inboxChannel).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
    renderChips($("#chatVarChips"), $("#chatInput"));
    const msgs = await window.NexoraDB.fetchMessages(l.id).catch(() => []);
    $("#chatBody").innerHTML = msgs.length ? msgs.map((m) => `<div class="bubble ${m.direction === "inbound" ? "in" : "out"} ${m.channel === "whatsapp" ? "wa" : ""}">${esc(m.body)}<span class="bt">${m.channel.toUpperCase()}${m.is_ai ? " · 🤖 AI" : ""} · ${fmtTime(m.created_at)}</span></div>`).join("") : '<div class="empty">No messages yet.</div>';
    $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
  }

  function renderWorkflows() {
    $("#wfSidebarList").innerHTML = S.workflows.map((w) => `
      <div style="padding:10px;border-radius:11px;margin-bottom:8px;cursor:pointer;border:1px solid ${w.id === S.activeWfId ? "var(--brand)" : "var(--border)"};background:${w.id === S.activeWfId ? "rgba(99,102,241,.1)" : "var(--inp)"}" data-sel-wf="${w.id}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong style="font-size:13px">${esc(w.name)}</strong>
          <span class="tbl-badge ${w.active ? "b-act" : "b-new"}" style="font-size:10px">${w.active ? "ON" : "OFF"}</span>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:3px">Trigger: ${esc(w.trigger_type)} · ${(w.steps || []).length} steps</div>
      </div>`).join("") || '<div class="empty">Click "+ New Workflow"</div>';
    $$("[data-sel-wf]").forEach((el) => { el.onclick = () => { S.activeWfId = el.dataset.selWf; renderWorkflows(); }; });

    $("#wfRunsList").innerHTML = S.workflowRuns.length ? S.workflowRuns.map((r) => `
      <div style="padding:9px;border:1px solid var(--border);border-radius:10px;margin-bottom:7px;font-size:11.5px;background:var(--inp)">
        <div style="display:flex;justify-content:space-between"><b>${esc(r.workflow_name)}</b><span class="tbl-badge ${r.status === "waiting" ? "b-ai" : "b-act"}" style="font-size:9.5px">${esc(r.status.toUpperCase())}</span></div>
        <div style="color:var(--muted);margin-top:2px">Lead: ${esc(r.lead_name)} ${r.status === "waiting" ? "· Next: " + fmtTime(r.next_run_at) : ""}</div>
      </div>`).join("") : '<div class="empty" style="padding:12px">No runs yet. Click "Test Run".</div>';

    const wf = S.workflows.find((w) => w.id === S.activeWfId);
    if (!wf) { $("#wfCanvas").innerHTML = '<div class="empty">Select or create a workflow to edit its visual nodes.</div>'; return; }

    $("#wfActiveName").value = wf.name;
    $("#wfActiveToggle").checked = Boolean(wf.active);

    const trigLabels = {
      new_lead: "Trigger: New Lead Created (Form / Manual)",
      stage_change: `Trigger: Stage Changed ${wf.trigger_config?.stage_name ? "→ " + wf.trigger_config.stage_name : "(Any Stage)"}`,
      on_message: "Trigger: Incoming WhatsApp / Email Message",
      ticket_created: "Trigger: Support Ticket Created"
    };
    const stepIcons = {
      delay: { ic: "fa-clock", bg: "#38bdf822", c: "#0284c7", cls: "delay" },
      whatsapp: { ic: "fa-whatsapp", bg: "#25d36622", c: "#16a34a", cls: "action", fab: true },
      email: { ic: "fa-envelope", bg: "#ea433522", c: "#dc2626", cls: "action" },
      ai_reply: { ic: "fa-robot", bg: "#a855f722", c: "#9333ea", cls: "action" },
      assign: { ic: "fa-user-check", bg: "#10b98122", c: "#059669", cls: "action" },
      move_stage: { ic: "fa-columns", bg: "#6366f122", c: "#4f46e5", cls: "action" },
      webhook: { ic: "fa-link", bg: "#f59e0b22", c: "#d97706", cls: "action" }
    };

    const steps = Array.isArray(wf.steps) ? wf.steps : [];
    let html = `<div class="wf-node trigger"><div class="wf-ic" style="background:#f59e0b22;color:#d97706"><i class="fas fa-bolt"></i></div><div class="wf-info"><h5>${esc(trigLabels[wf.trigger_type] || wf.trigger_type)}</h5><p>Click Edit to change trigger event</p></div><button class="btn btn-g btn-sm" id="btnEditTrigger">Edit</button></div>`;
    steps.forEach((st, idx) => {
      const meta = stepIcons[st.type] || stepIcons.webhook;
      const desc = st.type === "delay" ? `Wait ${st.delay_value} ${st.delay_unit} then continue automatically`
        : st.type === "whatsapp" ? (st.message || "WhatsApp message")
        : st.type === "email" ? (`Subject: ${st.subject || "Follow-up"}`)
        : st.type === "move_stage" ? (`Move to ${stageName(st.stage_id)}`)
        : st.type === "webhook" ? (st.webhook_url || "External Webhook")
        : (st.label || st.type);
      html += `<div class="wf-line"></div><div class="wf-node ${meta.cls}"><div class="wf-ic" style="background:${meta.bg};color:${meta.c}"><i class="${meta.fab ? "fab" : "fas"} ${meta.ic}"></i></div><div class="wf-info"><h5>${esc(st.label || st.type.toUpperCase())}</h5><p>${esc(desc)}</p></div><div style="display:flex;gap:4px"><button class="btn btn-g btn-sm" data-edit-step="${idx}"><i class="fas fa-pen"></i></button><button class="btn btn-d btn-sm" data-del-step="${idx}"><i class="fas fa-times"></i></button></div></div>`;
    });
    html += `<div class="wf-line"></div><button class="wf-plus" id="btnAddWfStep" title="Add Action or Custom Delay">+</button>`;
    $("#wfCanvas").innerHTML = html;

    $("#btnEditTrigger").onclick = () => openTriggerModal(wf);
    $("#btnAddWfStep").onclick = () => openStepModal(wf, null);
    $$("[data-edit-step]").forEach((b) => { b.onclick = () => openStepModal(wf, +b.dataset.editStep); });
    $$("[data-del-step]").forEach((b) => { b.onclick = () => { wf.steps.splice(+b.dataset.delStep, 1); renderWorkflows(); }; });
  }

  function openTriggerModal(wf) {
    openModal(`<h3>Configure Trigger</h3><label>Event</label><select id="mtType"><option value="new_lead" ${wf.trigger_type === "new_lead" ? "selected" : ""}>New Lead Created</option><option value="stage_change" ${wf.trigger_type === "stage_change" ? "selected" : ""}>Pipeline Stage Changed</option><option value="on_message" ${wf.trigger_type === "on_message" ? "selected" : ""}>Incoming Message</option><option value="ticket_created" ${wf.trigger_type === "ticket_created" ? "selected" : ""}>Support Ticket Created</option></select><label>Specific Stage Name (Optional)</label><input id="mtStage" value="${esc(wf.trigger_config?.stage_name || "")}" placeholder="Leave blank for any stage"><div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-p" id="mtSave">Apply</button></div>`);
    $("#mtSave").onclick = () => { wf.trigger_type = $("#mtType").value; wf.trigger_config = { stage_name: $("#mtStage").value.trim() }; closeModal(); renderWorkflows(); };
  }

  function openStepModal(wf, stepIdx) {
    const existing = stepIdx !== null ? wf.steps[stepIdx] : { type: "delay", label: "Wait 2 Days", delay_value: 2, delay_unit: "days", message: "Hi {{customer_name}}, …", subject: "Follow-up — {{company_name}}", channel: "whatsapp", stage_id: S.stages[0]?.id || "", webhook_url: "" };
    openModal(`<h3>${stepIdx !== null ? "Edit Node" : "Add Action or Delay"}</h3><label>Node Type</label><select id="msType"><option value="delay" ${existing.type === "delay" ? "selected" : ""}>⏳ Custom Delay (Minutes / Hours / Days / Weeks)</option><option value="whatsapp" ${existing.type === "whatsapp" ? "selected" : ""}>💬 Send WhatsApp</option><option value="email" ${existing.type === "email" ? "selected" : ""}>📧 Send Email</option><option value="ai_reply" ${existing.type === "ai_reply" ? "selected" : ""}>🤖 AI Agent Reply</option><option value="assign" ${existing.type === "assign" ? "selected" : ""}>👤 Auto-Assign Lead</option><option value="move_stage" ${existing.type === "move_stage" ? "selected" : ""}>📊 Move Stage</option><option value="webhook" ${existing.type === "webhook" ? "selected" : ""}>🔗 Webhook</option></select><label>Node Label</label><input id="msLabel" value="${esc(existing.label || "")}"><div id="msDynamicConfig"></div><div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-p" id="msSave">Save Node</button></div>`);
    const renderConfig = (t) => {
      const box = $("#msDynamicConfig");
      if (t === "delay") box.innerHTML = `<div class="fgrid"><div class="ff"><label>Amount</label><input id="msDVal" type="number" min="1" value="${existing.delay_value || 2}"></div><div class="ff"><label>Unit</label><select id="msDUnit">${["minutes", "hours", "days", "weeks"].map((u) => `<option ${existing.delay_unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></div></div>`;
      else if (t === "whatsapp") { box.innerHTML = `<div class="var-chips" id="msChips"></div><label>Message</label><textarea id="msMsg">${esc(existing.message || "")}</textarea>`; renderChips($("#msChips"), $("#msMsg")); }
      else if (t === "email") { box.innerHTML = `<label>Subject</label><input id="msSubj" value="${esc(existing.subject || "")}"><div class="var-chips" id="msChips"></div><label>Body</label><textarea id="msMsg">${esc(existing.message || "")}</textarea>`; renderChips($("#msChips"), $("#msMsg")); }
      else if (t === "ai_reply") box.innerHTML = `<label>Channel</label><select id="msCh"><option value="whatsapp" ${existing.channel === "whatsapp" ? "selected" : ""}>WhatsApp</option><option value="email" ${existing.channel === "email" ? "selected" : ""}>Email</option></select>`;
      else if (t === "move_stage") box.innerHTML = `<label>Target Stage</label><select id="msStage">${S.stages.map((s) => `<option value="${s.id}" ${existing.stage_id === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`;
      else if (t === "webhook") box.innerHTML = `<label>Webhook URL</label><input id="msHook" type="url" value="${esc(existing.webhook_url || "")}">`;
      else box.innerHTML = `<p style="font-size:12px;color:var(--muted);margin-top:8px">Runs your AI &amp; Employee routing rules.</p>`;
    };
    renderConfig($("#msType").value);
    $("#msType").onchange = (e) => renderConfig(e.target.value);
    $("#msSave").onclick = () => {
      const t = $("#msType").value, node = { id: existing.id || "s" + Date.now(), type: t, label: $("#msLabel").value.trim() || t.toUpperCase() };
      if (t === "delay") { node.delay_value = Number($("#msDVal").value || 1); node.delay_unit = $("#msDUnit").value; node.label = `Wait ${node.delay_value} ${node.delay_unit}`; }
      if (t === "whatsapp") node.message = $("#msMsg").value;
      if (t === "email") { node.subject = $("#msSubj").value; node.message = $("#msMsg").value; }
      if (t === "ai_reply") node.channel = $("#msCh").value;
      if (t === "move_stage") node.stage_id = $("#msStage").value;
      if (t === "webhook") node.webhook_url = $("#msHook").value;
      if (stepIdx !== null) wf.steps[stepIdx] = node; else wf.steps.push(node);
      closeModal(); renderWorkflows();
    };
  }

  function renderSupport() {
    $("#ticketsBody").innerHTML = S.tickets.map((t) => `<tr><td><b>${esc(t.ticket_code)}</b></td><td><b>${esc(t.customer_name)}</b></td><td>${esc(t.category)}</td><td>${esc(t.description)}</td><td><span class="prio p-${esc(t.priority).toLowerCase()}">${esc(t.priority)}</span></td><td><select class="sel tkt-st" data-tid="${t.id}" style="width:auto;padding:4px 8px">${["Open", "In Progress", "Resolved", "Closed"].map((st) => `<option ${t.status === st ? "selected" : ""}>${st}</option>`).join("")}</select></td><td><button class="btn btn-g btn-sm" data-csat="${t.id}" data-cn="${esc(t.customer_name)}">Copy CSAT</button></td></tr>`).join("") || '<tr><td colspan="7" class="empty">No tickets.</td></tr>';
    $$(".tkt-st").forEach((s) => { s.onchange = async () => { try { await window.NexoraDB.updateTicket(s.dataset.tid, { status: s.value }); toast("Ticket updated"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });
    $$("[data-csat]").forEach((b) => { b.onclick = () => { navigator.clipboard.writeText(`${baseUrl()}feedback.html?company_id=${encodeURIComponent(S.companyId)}&ticket_id=${encodeURIComponent(b.dataset.csat)}&name=${encodeURIComponent(b.dataset.cn)}`); toast("CSAT link copied!"); }; });
    $("#csatList").innerHTML = S.feedbacks.map((f) => `<div style="padding:9px;background:var(--inp);border-radius:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between"><b>${esc(f.customer_name)}</b><span class="stars">${"★".repeat(f.rating)}</span></div><div style="font-size:12px;color:var(--muted);margin-top:3px">${esc(f.comment)}</div></div>`).join("") || '<div class="empty">No feedbacks yet.</div>';
  }

  function renderSettings() {
    $$("#settingsTabs .stab").forEach((t) => { t.classList.toggle("on", t.dataset.st === S.settingsTab); t.onclick = () => { S.settingsTab = t.dataset.st; renderSettings(); }; });
    $$(".spanel").forEach((p) => p.classList.toggle("on", p.id === "sp-" + S.settingsTab));

    const s = S.settings || {}, vars = Array.isArray(s.dynamic_variables) ? s.dynamic_variables : [];
    $("#setVarsList").innerHTML = vars.map((v, i) => `<div class="var-row"><input class="inp vk" value="${esc(v.key)}"><input class="inp vl" value="${esc(v.label || "")}"><input class="inp vv" value="${esc(v.value)}"><button class="btn btn-d btn-sm" data-dv="${i}">✕</button></div>`).join("");
    $$("[data-dv]").forEach((b) => { b.onclick = () => { S.settings.dynamic_variables.splice(+b.dataset.dv, 1); renderSettings(); }; });
    renderChips($("#setVarChips"), $("#setVarTest"));
    $("#setVarPreview").textContent = resolveVars($("#setVarTest").value);

    const wpProv = s.wp_provider || "meta_cloud";
    $("#cWpProvider").value = wpProv;
    $("#cEvoUrl").value = s.evo_api_url || "";
    $("#cEvoInst").value = s.evo_instance_name || "nexus";
    $("#cEvoKey").value = s.evo_api_key || "";
    const toggleWpMode = (m) => {
      $$(".wp-meta-f").forEach((el) => { el.style.display = m === "meta_cloud" ? "flex" : "none"; });
      $$(".wp-evo-f").forEach((el) => { el.style.display = m === "evolution_api" ? "flex" : "none"; });
    };
    toggleWpMode(wpProv);
    $("#cWpProvider").onchange = (e) => toggleWpMode(e.target.value);
    $("#cWpPhone").value = s.wp_phone_id || ""; $("#cWpVer").value = s.wp_api_version || "v26.0";
    $("#cWpVerify").value = s.wp_verify_token || "nexora_verify_123"; $("#cWpToken").value = s.wp_access_token || "";
    $("#cWpCallback").textContent = `${window.location.origin}/api/whatsapp-webhook?company_id=${S.companyId || ""}`;
    $("#cMailProv").value = s.mail_provider || "gmail_smtp"; $("#cMailFrom").value = s.mail_from_name || "";
    $("#cGmailUser").value = s.gmail_user || ""; $("#cGmailPass").value = s.gmail_app_password || ""; $("#cMailHook").value = s.mail_webhook_url || "";
    $("#cAiProv").value = s.ai_provider || "gemini"; $("#cAiModel").value = s.ai_model || "gemini-4-hydrogen";
    $("#cAiKey").value = s.ai_api_key || ""; $("#cAiKb").value = s.ai_knowledge_base || ""; $("#cN8nUrl").value = s.n8n_webhook_url || "";
    renderChips($("#tplVarChips"), $("#tBody"));
    $("#tplList").innerHTML = S.templates.map((t) => `<div style="padding:9px;background:var(--inp);border-radius:10px;margin-bottom:7px"><div style="display:flex;justify-content:space-between"><b>[${t.channel.toUpperCase()}] ${esc(t.name)}</b><button class="btn btn-d btn-sm" data-dt="${t.id}">✕</button></div><div style="font-size:11.5px;color:var(--muted);margin-top:4px">${esc(t.body)}</div></div>`).join("");
    $$("[data-dt]").forEach((b) => { b.onclick = async () => { try { await window.NexoraDB.deleteTemplate(b.dataset.dt); toast("Template deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });

    $("#productsGrid").innerHTML = S.products.map((p) => `<div class="card" style="padding:14px;border-top:3px solid ${p.color || "#6366f1"}"><div style="display:flex;justify-content:space-between"><b>${esc(p.name)}</b><button class="btn btn-d btn-sm" data-dp="${p.id}">✕</button></div><div style="font-size:11.5px;color:var(--muted);margin-top:3px">${esc(p.category)} · ${money(p.price)}</div></div>`).join("");
    $$("[data-dp]").forEach((b) => { b.onclick = async () => { try { await window.NexoraDB.deleteProduct(b.dataset.dp); toast("Product deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });
    $("#fbProd").innerHTML = '<option value="">Select Product</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#fbPipe").innerHTML = '<option value="">Select Pipeline</option>' + S.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    renderFbFields();
    $("#formsList").innerHTML = S.forms.map((f) => {
      const u = `${baseUrl()}form.html?form_id=${encodeURIComponent(f.id)}`;
      return `<div style="padding:11px;background:var(--inp);border-radius:11px;margin-bottom:8px"><div style="display:flex;justify-content:space-between"><b>${esc(f.name)}</b><div style="display:flex;gap:4px"><button class="btn btn-g btn-sm" data-ef="${f.id}">Edit</button><button class="btn btn-d btn-sm" data-df="${f.id}">✕</button></div></div><div style="display:flex;gap:6px;margin-top:8px"><a class="btn btn-p btn-sm" href="${u}" target="_blank">Open ↗</a><button class="btn btn-g btn-sm" data-cp="${u}">Copy Link</button></div></div>`;
    }).join("");
    $$("[data-ef]").forEach((b) => { b.onclick = () => { const f = S.forms.find((x) => x.id === b.dataset.ef); if (!f) return; $("#fbId").value = f.id; $("#fbName").value = f.name; $("#fbProd").value = f.product_id || ""; $("#fbPipe").value = f.pipeline_id || ""; $("#fbDesc").value = f.description || ""; S.fbFields = JSON.parse(JSON.stringify(f.fields || [])); renderFbFields(); }; });
    $$("[data-df]").forEach((b) => { b.onclick = async () => { try { await window.NexoraDB.deleteForm(b.dataset.df); toast("Form deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });
    $$("[data-cp]").forEach((b) => { b.onclick = () => { navigator.clipboard.writeText(b.dataset.cp); toast("Form URL copied!"); }; });

    $("#rProd").innerHTML = '<option value="">Any Product</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#rTarget").innerHTML = '<option value="">Auto</option>' + S.users.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join("");
    $("#empList").innerHTML = S.users.map((u) => `<div style="display:flex;justify-content:space-between;padding:9px;background:var(--inp);border-radius:9px;margin-bottom:6px"><div><b>${esc(u.name)}</b><div style="font-size:11px;color:var(--muted)">${esc(u.email)} · ${esc(u.skills || u.department)}</div></div><button class="btn btn-d btn-sm" data-du="${u.id}">✕</button></div>`).join("");
    $$("[data-du]").forEach((b) => { b.onclick = async () => { try { await window.NexoraDB.deleteUser(b.dataset.du); toast("Removed"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });
    $("#rulesList").innerHTML = S.rules.map((r) => `<div style="display:flex;justify-content:space-between;padding:9px;background:var(--inp);border-radius:9px;margin-bottom:6px"><div><b>${esc(r.name)}</b><div style="font-size:11px;color:var(--muted)">${esc(r.strategy)} · Min ${money(r.min_deal_value)}</div></div><button class="btn btn-d btn-sm" data-dr="${r.id}">✕</button></div>`).join("");
    $$("[data-dr]").forEach((b) => { b.onclick = async () => { try { await window.NexoraDB.deleteAssignmentRule(b.dataset.dr); toast("Rule deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } }; });

    $("#companiesGrid").innerHTML = S.companies.map((c) => `<div class="card" style="padding:14px;border-color:${c.id === S.companyId ? "var(--brand)" : "var(--border)"}"><b>${esc(c.name)}</b><div style="font-size:11px;color:var(--muted);margin:4px 0 10px">${esc(c.industry)} · ${esc(c.plan)}</div><button class="btn ${c.id === S.companyId ? "btn-g" : "btn-p"} btn-sm" data-swc="${c.id}">${c.id === S.companyId ? "Active" : "Switch →"}</button></div>`).join("");
    $$("[data-swc]").forEach((b) => { b.onclick = async () => { S.companyId = b.dataset.swc; S.activePipeId = null; S.activeWfId = null; await loadAll(true); }; });
  }

  function renderFbFields() {
    const w = $("#fbFieldsWrap");
    if (!S.fbFields.length) { w.innerHTML = '<div class="empty" style="padding:10px">Click "+ Add Field"</div>'; return; }
    w.innerHTML = S.fbFields.map((f, i) => `<div class="fb-row"><input class="inp fl" value="${esc(f.label)}" placeholder="Label"><select class="sel ft">${["text", "number", "select", "date", "textarea"].map((t) => `<option ${f.type === t ? "selected" : ""}>${t}</option>`).join("")}</select><input class="inp fp" value="${esc(f.placeholder || "")}" placeholder="Placeholder"><input class="inp fo" value="${esc(f.options || "")}" placeholder="Options"><label style="font-size:11px"><input type="checkbox" class="fr" ${f.required ? "checked" : ""}> Req</label><button type="button" class="btn btn-d btn-sm" data-rmf="${i}">✕</button></div>`).join("");
    $$("[data-rmf]").forEach((b) => { b.onclick = () => { S.fbFields.splice(+b.dataset.rmf, 1); renderFbFields(); }; });
  }

  function openAddLeadModal(lead = null) {
    const pid = lead?.pipeline_id || S.activePipeId || S.pipelines[0]?.id || "";
    const pSts = S.stages.filter((s) => s.pipeline_id === pid);
    openModal(`<h3>${lead ? "Edit Lead" : "Add New Lead"}</h3><form id="mLeadForm"><label>Full Name *</label><input id="mlName" required value="${esc(lead?.name || "")}"><div class="fgrid"><div class="ff"><label>Phone</label><input id="mlPhone" value="${esc(lead?.phone || "")}" placeholder="+919876543210"></div><div class="ff"><label>Email</label><input id="mlEmail" type="email" value="${esc(lead?.email || "")}"></div><div class="ff"><label>Product</label><select id="mlProd"><option value="">General</option>${S.products.map((p) => `<option value="${p.id}" ${lead?.product_id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div><div class="ff"><label>Pipeline</label><select id="mlPipe">${S.pipelines.map((p) => `<option value="${p.id}" ${pid === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div><div class="ff"><label>Stage</label><select id="mlStage">${pSts.map((s) => `<option value="${s.id}" ${lead?.stage_id === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div><div class="ff"><label>Form Fields</label><select id="mlForm"><option value="">Standard</option>${S.forms.map((f) => `<option value="${f.id}" ${lead?.form_id === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></div><div class="ff"><label>Deal Value (₹)</label><input id="mlVal" type="number" value="${lead?.deal_value || ""}"></div><div class="ff"><label>Priority</label><select id="mlPrio">${["Low", "Medium", "High", "Urgent"].map((p) => `<option ${(lead?.priority || "Medium") === p ? "selected" : ""}>${p}</option>`).join("")}</select></div></div><div id="mlCust"></div><label>Notes</label><textarea id="mlNotes">${esc(lead?.notes || "")}</textarea><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Save Lead</button></div></form>`);
    const renderDyn = (fid) => {
      const f = S.forms.find((x) => x.id === fid), w = $("#mlCust");
      if (!f || !(f.fields || []).length) { w.innerHTML = ""; return; }
      w.innerHTML = f.fields.map((fld) => `<label>${esc(fld.label)}</label><input data-mc="${fld.key}" value="${esc((lead?.custom_fields || {})[fld.key] || "")}" placeholder="${esc(fld.placeholder || "")}">`).join("");
    };
    renderDyn($("#mlForm").value);
    $("#mlForm").onchange = (e) => renderDyn(e.target.value);
    $("#mlPipe").onchange = (e) => { $("#mlStage").innerHTML = S.stages.filter((s) => s.pipeline_id === e.target.value).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join(""); };
    $("#mLeadForm").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const cf = {}; $$("[data-mc]").forEach((el) => { cf[el.dataset.mc] = el.value; });
        const payload = { name: $("#mlName").value, phone: $("#mlPhone").value, email: $("#mlEmail").value, product_id: $("#mlProd").value || null, pipeline_id: $("#mlPipe").value || null, stage_id: $("#mlStage").value || null, form_id: $("#mlForm").value || null, deal_value: Number($("#mlVal").value || 0), priority: $("#mlPrio").value, notes: $("#mlNotes").value, custom_fields: cf, assigned_type: "auto" };
        if (lead) { delete payload.assigned_type; await window.NexoraDB.updateLead(lead.id, payload); toast("Lead updated!"); }
        else { const created = await window.NexoraDB.createLead(S.companyId, payload, true); await fireWorkflowTrigger("new_lead", created); toast("Lead created & workflows triggered!"); }
        closeModal(); await loadAll();
      } catch (err) { toast("Save failed: " + err.message, "err"); }
    };
  }

  function openLeadDetails(id) {
    const l = S.leads.find((x) => x.id === id); if (!l) return;
    openModal(`<h3>${esc(l.name)}</h3><p style="font-size:12px;color:var(--muted);margin-bottom:12px">${esc(prodName(l.product_id))} · ${esc(stageName(l.stage_id))} · ${money(l.deal_value)}</p><div style="font-size:13px;line-height:1.7">Phone: ${esc(l.phone || "-")}<br>Email: ${esc(l.email || "-")}<br>Assigned: ${esc(l.assigned_name)}<br>Custom: ${esc(JSON.stringify(l.custom_fields || {}))}</div><div class="modal-ft"><button class="btn btn-d btn-sm" id="dlDel">Delete</button><button class="btn btn-p btn-sm" id="dlEdit">Edit</button></div>`);
    $("#dlEdit").onclick = () => openAddLeadModal(l);
    $("#dlDel").onclick = async () => { try { await window.NexoraDB.deleteLead(l.id); closeModal(); toast("Deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
  }

  function openQuickMsg(ch, leadId) {
    const l = S.leads.find((x) => x.id === leadId), isWA = ch === "whatsapp";
    openModal(`<h3>${isWA ? "WhatsApp" : "Email"} · ${esc(l ? l.name : "Quick Send")}</h3>${!l ? `<label>${isWA ? "Phone" : "Email"}</label><input id="qmTo">` : ""}${!isWA ? `<label>Subject</label><input id="qmSubj" value="Regarding {{product_name}}">` : ""}<div class="var-chips" id="qmChips"></div><label>Message</label><textarea id="qmBody" placeholder="Hi {{customer_name}}, …"></textarea><div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn ${isWA ? "btn-wa" : "btn-em"}" id="qmGo">Send</button></div>`);
    renderChips($("#qmChips"), $("#qmBody"));
    $("#qmGo").onclick = async () => {
      const target = l || { id: null, name: "Customer", phone: $("#qmTo")?.value, email: $("#qmTo")?.value };
      const body = resolveVars($("#qmBody").value, target), subj = resolveVars($("#qmSubj")?.value || "", target);
      const r = await fetch(isWA ? "/api/send-whatsapp" : "/api/send-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isWA ? { companyId: S.companyId, to: target.phone, message: body } : { companyId: S.companyId, to: target.email, subject: subj, body }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        if (isWA && target.phone) window.open(`https://wa.me/${String(target.phone).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(body)}`, "_blank");
        else if (!isWA && target.email) window.open(`mailto:${target.email}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, "_blank");
        toast(d.error || "Opened direct app", "err");
      } else { toast("Sent via API!"); }
      if (target.id) await window.NexoraDB.logMessage(S.companyId, { lead_id: target.id, channel: ch, direction: "outbound", recipient: isWA ? target.phone : target.email, subject: subj, body }).catch(() => {});
      closeModal();
    };
  }

  function bindEvents() {
    $("#overlay").onclick = (e) => { if (e.target.id === "overlay") closeModal(); };
    $$(".nav-item").forEach((n) => { n.onclick = () => go(n.dataset.page); });
    document.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) go(g.dataset.goto); });

    // Default to Light Mode + 1-Click Dark Mode Switch
    const applyTheme = (t) => {
      document.documentElement.setAttribute("data-theme", t);
      localStorage.setItem(THEME_KEY, t);
      $("#btnTheme").innerHTML = t === "light" ? '<i class="fas fa-moon"></i> Dark Mode' : '<i class="fas fa-sun"></i> Light Mode';
    };
    applyTheme(localStorage.getItem(THEME_KEY) || "light");
    $("#btnTheme").onclick = () => applyTheme(document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light");

    $("#btnSync").onclick = () => loadAll(true);
    $("#btnAddLead").onclick = () => openAddLeadModal(null);
    $("#btnTopWA").onclick = () => openQuickMsg("whatsapp", null);
    $("#btnTopEM").onclick = () => openQuickMsg("email", null);
    $("#globalSearch").oninput = () => { if (S.page === "pipeline") renderPipeline(); if (S.page === "leaddb") renderLeadDB(); };

    // Pipelines (with full error reporting!)
    $("#pipeSelect").onchange = (e) => { S.activePipeId = e.target.value; renderPipeline(); };
    $("#btnNewStage").onclick = async () => {
      if (!S.activePipeId) return toast("Create a pipeline first", "err");
      const n = prompt("Stage name:"); if (!n?.trim()) return;
      try { await window.NexoraDB.addStage(S.companyId, S.activePipeId, n.trim(), "#a855f7"); toast("Stage added!"); await loadAll(); }
      catch (err) { toast("Stage error: " + err.message, "err"); }
    };
    $("#btnNewPipe").onclick = () => {
      openModal(`<h3>Create New Pipeline</h3><form id="mpf"><label>Pipeline Name *</label><input id="mpn" required placeholder="e.g. Commercial Sales"><label>Linked Product</label><select id="mpp"><option value="">General</option>${S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select><label>Stages (comma-separated)</label><input id="mps" value="New Inquiry, Qualified, Proposal, Closed Won"><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Create Pipeline</button></div></form>`);
      $("#mpf").onsubmit = async (e) => {
        e.preventDefault();
        try {
          const p = await window.NexoraDB.createPipeline(S.companyId, { name: $("#mpn").value, product_id: $("#mpp").value || null, stagesList: $("#mps").value.split(",").map((x) => x.trim()).filter(Boolean) });
          S.activePipeId = p.id; closeModal(); toast("Pipeline created!"); await loadAll();
        } catch (err) { toast("Pipeline error: " + err.message, "err"); }
      };
    };

    ["#dbFilterProd", "#dbFilterForm", "#dbFilterAssign"].forEach((s) => { $(s).onchange = renderLeadDB; });
    $("#btnAutoAssignAll").onclick = async () => {
      try {
        for (const l of S.leads.filter((x) => x.assigned_type === "unassigned" || !x.assigned_name)) {
          const a = await window.NexoraDB.resolveAssignment(S.companyId, l);
          await window.NexoraDB.updateLead(l.id, { assigned_type: a.assigned_type, assigned_user_id: a.assigned_user_id, assigned_name: a.assigned_name });
        }
        toast("Auto-assignment complete!"); await loadAll();
      } catch (err) { toast(err.message, "err"); }
    };
    $("#btnExportCsv").onclick = () => {
      const dyn = [...new Set(S.leads.flatMap((l) => Object.keys(l.custom_fields || {})))];
      const rows = S.leads.map((l) => [l.name, l.phone, l.email, prodName(l.product_id), stageName(l.stage_id), l.assigned_name, l.deal_value, ...dyn.map((k) => (l.custom_fields || {})[k] || "")].map((v) => '"' + String(v || "").replace(/"/g, '""') + '"').join(","));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([["Name,Phone,Email,Product,Stage,Assigned,Value," + dyn.join(","), ...rows].join("\n")], { type: "text/csv" })); a.download = "nexus-leads.csv"; a.click();
    };

    $("#chatTplSelect").onchange = (e) => { const t = S.templates.find((x) => x.id === e.target.value), l = S.leads.find((x) => x.id === S.inboxLeadId); if (!t) return; $("#chatSubject").value = resolveVars(t.subject || "", l); $("#chatInput").value = resolveVars(t.body || "", l); };
    $("#chatAiMode").onchange = async (e) => { if (!S.inboxLeadId) return; await window.NexoraDB.updateLead(S.inboxLeadId, { ai_mode: e.target.value }); toast("Mode updated"); };
    $("#btnAiDraft").onclick = async () => {
      const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return;
      const r = await fetch("/api/ai-reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: S.companyId, channel: S.inboxChannel, lead: { ...l, product_name: prodName(l.product_id) }, dynamicVars: getVarMap(l) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) return toast(d.error || "Set AI key in Settings", "err");
      $("#chatInput").value = d.reply; toast("AI draft ready!");
    };
    $("#btnSimInbound").onclick = async () => {
      const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return;
      await window.NexoraDB.logMessage(S.companyId, { lead_id: l.id, channel: S.inboxChannel, direction: "inbound", recipient: l.phone || l.email, body: "Hi! Please share details." });
      await fireWorkflowTrigger("on_message", l);
      toast("Simulated incoming message & triggered 'On Message' workflows!");
      await loadAll();
    };
    $("#chatForm").onsubmit = async (e) => {
      e.preventDefault(); const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return;
      const body = resolveVars($("#chatInput").value.trim(), l), subj = resolveVars($("#chatSubject").value.trim(), l);
      const isWA = S.inboxChannel === "whatsapp";
      const r = await fetch(isWA ? "/api/send-whatsapp" : "/api/send-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isWA ? { companyId: S.companyId, to: l.phone, message: body } : { companyId: S.companyId, to: l.email, subject: subj, body }) });
      const d = await r.json().catch(() => ({}));
      await window.NexoraDB.logMessage(S.companyId, { lead_id: l.id, channel: S.inboxChannel, direction: "outbound", recipient: isWA ? l.phone : l.email, subject: subj, body });
      $("#chatInput").value = ""; toast(d.ok ? "Sent!" : (d.error || "Logged in inbox"), d.ok ? "ok" : "err");
      renderInbox();
    };

    // Workflows
    $("#btnNewWorkflow").onclick = async () => {
      try {
        const wf = await window.NexoraDB.saveWorkflow(S.companyId, { name: "New Automation Flow", trigger_type: "new_lead", trigger_config: {}, steps: [{ id: "s1", type: "delay", label: "Wait 1 Day", delay_value: 1, delay_unit: "days" }], active: true });
        S.activeWfId = wf.id; toast("Workflow created!"); await loadAll();
      } catch (err) { toast("Workflow error: " + err.message, "err"); }
    };
    $("#btnSaveWf").onclick = async () => {
      const wf = S.workflows.find((w) => w.id === S.activeWfId); if (!wf) return;
      try { wf.name = $("#wfActiveName").value.trim() || "Untitled Flow"; wf.active = $("#wfActiveToggle").checked; await window.NexoraDB.saveWorkflow(S.companyId, wf); toast("Workflow saved!"); await loadAll(); }
      catch (err) { toast(err.message, "err"); }
    };
    $("#btnDeleteWf").onclick = async () => { if (!S.activeWfId) return; try { await window.NexoraDB.deleteWorkflow(S.activeWfId); S.activeWfId = null; toast("Workflow deleted"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    $("#btnTestRunWf").onclick = async () => {
      const wf = S.workflows.find((w) => w.id === S.activeWfId); if (!wf) return;
      const lead = S.leads[0] || { id: null, name: "Test Lead", phone: "+919876543210", email: "test@example.com" };
      await executeWorkflowFromStep(wf, lead, 0, ["Manual Test Run started"]);
      toast("Workflow executed!"); await loadAll();
    };
    $("#btnProcessQueue").onclick = async () => {
      const r = await fetch("/api/run-workflows"); const d = await r.json().catch(() => ({}));
      toast(`Queue checked: ${d.processed || 0} delayed run(s) processed.`); await loadAll();
    };

    $("#ticketForm").onsubmit = async (e) => {
      e.preventDefault();
      try { await window.NexoraDB.createTicket(S.companyId, { customer_name: $("#tktCust").value, contact: $("#tktContact").value, category: $("#tktCat").value, priority: $("#tktPrio").value, description: $("#tktDesc").value }); await fireWorkflowTrigger("ticket_created", { name: $("#tktCust").value, phone: $("#tktContact").value }); e.target.reset(); toast("Ticket created!"); await loadAll(); }
      catch (err) { toast(err.message, "err"); }
    };

    $("#btnAddVar").onclick = () => { if (!Array.isArray(S.settings.dynamic_variables)) S.settings.dynamic_variables = []; S.settings.dynamic_variables.push({ key: "new_var", label: "Label", value: "" }); renderSettings(); };
    $("#btnSaveVars").onclick = async () => {
      try { const vars = $$("#setVarsList .var-row").map((r) => ({ key: r.querySelector(".vk").value.trim().replace(/[^a-zA-Z0-9_]/g, "_"), label: r.querySelector(".vl").value.trim(), value: r.querySelector(".vv").value.trim() })).filter((v) => v.key); S.settings = await window.NexoraDB.saveSettings(S.companyId, { dynamic_variables: vars }); renderSettings(); toast("Dynamic variables saved!"); }
      catch (err) { toast(err.message, "err"); }
    };
    $("#setVarTest").oninput = () => { $("#setVarPreview").textContent = resolveVars($("#setVarTest").value); };

    $("#connectForm").onsubmit = async (e) => {
      e.preventDefault();
      try {
        S.settings = await window.NexoraDB.saveSettings(S.companyId, {
          wp_provider: $("#cWpProvider").value, evo_api_url: $("#cEvoUrl").value.trim(), evo_instance_name: $("#cEvoInst").value.trim() || "nexus", evo_api_key: $("#cEvoKey").value.trim(), wp_phone_id: $("#cWpPhone").value.trim(), wp_api_version: $("#cWpVer").value.trim() || "v26.0", wp_verify_token: $("#cWpVerify").value.trim(), wp_access_token: $("#cWpToken").value.trim(),
          mail_provider: $("#cMailProv").value, mail_from_name: $("#cMailFrom").value.trim(), gmail_user: $("#cGmailUser").value.trim(), gmail_app_password: $("#cGmailPass").value.trim(), mail_webhook_url: $("#cMailHook").value.trim(),
          ai_provider: $("#cAiProv").value, ai_model: $("#cAiModel").value.trim() || "gemini-4-hydrogen", ai_api_key: $("#cAiKey").value.trim(), ai_knowledge_base: $("#cAiKb").value.trim(), n8n_webhook_url: $("#cN8nUrl").value.trim()
        });
        toast("Integrations saved to DB!");
      } catch (err) { toast(err.message, "err"); }
    };
    $("#tplForm").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.saveTemplate(S.companyId, { channel: $("#tCh").value, name: $("#tName").value, subject: $("#tSubj").value, body: $("#tBody").value }); e.target.reset(); toast("Template saved!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };

    $("#btnNewProductModal").onclick = () => {
      openModal(`<h3>Add Product</h3><form id="mpr"><label>Name *</label><input id="prn" required><div class="fgrid"><div class="ff"><label>Category</label><input id="prc"></div><div class="ff"><label>Price (₹)</label><input id="prp" type="number" value="0"></div></div><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Save</button></div></form>`);
      $("#mpr").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.createProduct(S.companyId, { name: $("#prn").value, category: $("#prc").value, price: $("#prp").value }); closeModal(); toast("Product added!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    };
    $("#btnResetFormBuilder").onclick = () => { $("#fbId").value = ""; $("#formBuilderForm").reset(); S.fbFields = []; renderFbFields(); };
    $("#btnAddFbField").onclick = () => { S.fbFields.push({ key: "field_" + (S.fbFields.length + 1), label: "New Field", type: "text", placeholder: "Enter…", options: "", required: false }); renderFbFields(); };
    $("#formBuilderForm").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const fields = $$("#fbFieldsWrap .fb-row").map((r, i) => {
          const label = r.querySelector(".fl").value.trim() || `Field ${i + 1}`;
          return { key: label.toLowerCase().replace(/[^a-z0-9]+/g, "_"), label, type: r.querySelector(".ft").value, placeholder: r.querySelector(".fp").value.trim(), options: r.querySelector(".fo").value.trim(), required: r.querySelector(".fr").checked };
        });
        await window.NexoraDB.saveForm(S.companyId, { id: $("#fbId").value || null, name: $("#fbName").value, product_id: $("#fbProd").value || null, pipeline_id: $("#fbPipe").value || null, description: $("#fbDesc").value, fields });
        toast("Form published!"); await loadAll();
      } catch (err) { toast(err.message, "err"); }
    };
    $("#empForm").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.createUser(S.companyId, { name: $("#empName").value, email: $("#empEmail").value, department: $("#empDept").value, skills: $("#empSkills").value }); e.target.reset(); toast("Member added!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    $("#ruleForm").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.createAssignmentRule(S.companyId, { name: $("#rName").value, product_id: $("#rProd").value || null, min_deal_value: $("#rMinVal").value, strategy: $("#rStrat").value, target_user_id: $("#rTarget").value || null }); e.target.reset(); toast("Rule saved!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    $("#btnNewComp").onclick = () => {
      openModal(`<h3>New Workspace</h3><form id="mcf"><label>Company Name *</label><input id="mcn" required><label>Industry</label><input id="mci" value="Universal"><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Create</button></div></form>`);
      $("#mcf").onsubmit = async (e) => { e.preventDefault(); try { const c = await window.NexoraDB.createCompany({ name: $("#mcn").value, industry: $("#mci").value, plan: "Pro" }); S.companies.unshift(c); S.companyId = c.id; closeModal(); toast("Workspace created!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    };
  }

  document.addEventListener("DOMContentLoaded", () => { bindEvents(); boot(); });
})();
