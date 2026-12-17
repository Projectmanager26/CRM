/**
 * NEXORA CRM V2.0 — Complete Application Controller
 */
(function () {
  const state = {
    stages: [],
    leads: [],
    settings: null,
    templates: [],
    messages: [],
    tickets: [],
    feedbacks: [],
    currentView: "dashboard",
    selectedLeadId: null,
    inboxLeadId: null,
    inboxChannel: "whatsapp",
    draggedLeadId: null,
    loadedViews: new Set()
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const SYSTEM_VARS = [
    { key: "customer_name", label: "Lead Name" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "lead_id", label: "Lead ID" },
    { key: "stage_name", label: "Stage" },
    { key: "deal_value", label: "Deal Value" },
    { key: "assigned_to", label: "Assigned To" },
    { key: "feedback_link", label: "Feedback Link" }
  ];

  function currency(val) {
    const sym = (window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹";
    return sym + Number(val || 0).toLocaleString("en-IN");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg, type = "success") {
    const wrap = $("#toastContainer");
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function formatDate(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch { return iso; }
  }

  function getBaseUrl() {
    return window.location.origin + window.location.pathname.replace(/index\.html$/, "");
  }

  function getStageName(stageId) {
    const st = state.stages.find((s) => s.id === stageId);
    return st ? st.name : "New Lead";
  }

  // Dynamic Variable Resolver for WhatsApp & Email
  function buildVariableMap(lead = null) {
    const map = {};
    const customVars = (state.settings && Array.isArray(state.settings.dynamic_variables)) ? state.settings.dynamic_variables : [];
    customVars.forEach((v) => {
      if (v && v.key) map[v.key.trim()] = v.value || "";
    });
    const l = lead || state.leads[0] || { id: "LEAD-001", name: "Rahul Sharma", phone: "+919876543210", email: "rahul@example.com", deal_value: 500000, assigned_to: "Sales Team" };
    map.customer_name = l.name || "Customer";
    map.phone = l.phone || "";
    map.email = l.email || "";
    map.lead_id = String(l.id || "").slice(0, 8).toUpperCase();
    map.stage_name = getStageName(l.stage_id);
    map.deal_value = currency(l.deal_value);
    map.assigned_to = l.assigned_to || "Sales Team";
    map.feedback_link = `${getBaseUrl()}feedback.html?lead_id=${encodeURIComponent(l.id || "")}&name=${encodeURIComponent(l.name || "")}`;
    return map;
  }

  function resolveVariables(text, lead = null) {
    if (!text) return "";
    const vars = buildVariableMap(lead);
    return String(text).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match;
    });
  }

  function insertAtCursor(el, snippet) {
    if (!el) return;
    const start = el.selectionStart || el.value.length;
    const end = el.selectionEnd || el.value.length;
    el.value = el.value.slice(0, start) + snippet + el.value.slice(end);
    el.focus();
    el.selectionStart = el.selectionEnd = start + snippet.length;
    el.dispatchEvent(new Event("input"));
  }

  function renderVarChipBar(containerEl, targetInputEl) {
    if (!containerEl) return;
    const customVars = (state.settings && Array.isArray(state.settings.dynamic_variables)) ? state.settings.dynamic_variables : [];
    const sysHtml = SYSTEM_VARS.map((v) => `<button type="button" class="var-chip" data-var="{{${v.key}}}" title="${escapeHtml(v.label)}">{{${v.key}}}</button>`).join("");
    const custHtml = customVars.map((v) => `<button type="button" class="var-chip custom" data-var="{{${escapeHtml(v.key)}}}" title="${escapeHtml(v.label || v.key)} = ${escapeHtml(v.value)}">{{${escapeHtml(v.key)}}}</button>`).join("");
    containerEl.innerHTML = sysHtml + custHtml;
    containerEl.querySelectorAll(".var-chip").forEach((chip) => {
      chip.addEventListener("click", () => insertAtCursor(targetInputEl, chip.dataset.var));
    });
  }

  function updateModePill() {
    const mode = window.NexoraDB.getMode();
    const pill = $("#modePill");
    if (mode === "supabase") {
      pill.className = "mode-pill live";
      pill.innerHTML = '<span class="mode-dot"></span> Live Supabase V2';
    } else {
      pill.className = "mode-pill demo";
      pill.innerHTML = '<span class="mode-dot"></span> Demo Mode · Set Vercel Env';
    }
  }

  async function fireN8nEvent(eventName, payload) {
    const url = state.settings && state.settings.n8n_webhook_url;
    if (!url) return;
    fetch("/api/trigger-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ webhookUrl: url, event: eventName, payload })
    }).catch(() => {});
  }

  async function loadCoreData(showToast = false) {
    try {
      const [stages, leads, settings, templates, tickets, feedbacks] = await Promise.all([
        window.NexoraDB.fetchStages(),
        window.NexoraDB.fetchLeads(),
        window.NexoraDB.fetchSettings(),
        window.NexoraDB.fetchTemplates(),
        window.NexoraDB.fetchTickets(),
        window.NexoraDB.fetchFeedbacks()
      ]);
      state.stages = stages;
      state.leads = leads;
      state.settings = settings;
      state.templates = templates;
      state.tickets = tickets;
      state.feedbacks = feedbacks;
      populateStageSelects();
      renderCurrentView();
      if (showToast) toast("Workspace synced");
    } catch (err) {
      console.error(err);
      toast("Sync error: " + (err.message || err), "error");
    }
  }

  function populateStageSelects() {
    const filterEl = $("#filterStage");
    const modalEl = $("#leadStage");
    const prevFilter = filterEl.value;
    filterEl.innerHTML = '<option value="">All Stages</option>' +
      state.stages.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
    filterEl.value = prevFilter;
    modalEl.innerHTML = state.stages.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
  }

  function switchView(viewName) {
    state.currentView = viewName;
    $$(".nav-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === viewName));
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + viewName));
    const titles = {
      dashboard: "Overview Dashboard",
      pipeline: "Sales Pipeline",
      leads: "All Leads",
      inbox: "WhatsApp & Gmail Inbox",
      integrations: "Integrations & Dynamic Variables Hub",
      ai: "AI Agent Configuration",
      support: "Complaints & CSAT Feedback",
      forms: "Lead Capture & Feedback Forms",
      settings: "Deployment & Environment Status"
    };
    $("#pageTitle").textContent = titles[viewName] || "NEXORA CRM";
    renderCurrentView();
  }

  function renderCurrentView() {
    if (state.currentView === "dashboard") renderDashboard();
    if (state.currentView === "pipeline") renderPipeline();
    if (state.currentView === "leads") renderLeadsTable();
    if (state.currentView === "inbox") renderInbox();
    if (state.currentView === "integrations") renderIntegrationsHub();
    if (state.currentView === "ai") renderAiConfig();
    if (state.currentView === "support") renderSupport();
    if (state.currentView === "forms") renderFormBuilderInfo();
    if (state.currentView === "settings") renderSettings();
  }

  // ==================== 1. DASHBOARD (with Quick Dynamic WP & Mail Variables Panel) ====================
  function renderDashboard() {
    const total = state.leads.length;
    const newStage = state.stages[0];
    const wonStage = state.stages.find((s) => s.name.toLowerCase().includes("won")) || state.stages[state.stages.length - 1];
    const openTickets = state.tickets.filter((t) => !["Resolved", "Closed"].includes(t.status)).length;
    const avgCsat = state.feedbacks.length
      ? (state.feedbacks.reduce((s, f) => s + Number(f.rating || 0), 0) / state.feedbacks.length).toFixed(1)
      : "—";

    const newCount = newStage ? state.leads.filter((l) => l.stage_id === newStage.id).length : 0;
    const wonLeads = wonStage ? state.leads.filter((l) => l.stage_id === wonStage.id) : [];
    const wonRev = wonLeads.reduce((sum, l) => sum + Number(l.deal_value || 0), 0);
    const totalPipelineVal = state.leads.reduce((sum, l) => sum + Number(l.deal_value || 0), 0);

    $("#kpiTotal").textContent = total;
    $("#kpiTotalSub").textContent = "Pipeline: " + currency(totalPipelineVal);
    $("#kpiNew").textContent = newCount;
    $("#kpiRevenue").textContent = currency(wonRev);
    $("#kpiTickets").textContent = openTickets;
    $("#kpiCsat").textContent = avgCsat === "—" ? "—" : avgCsat + " / 5";

    // Stage breakdown
    const barsEl = $("#stageBreakdown");
    barsEl.innerHTML = state.stages.map((st) => {
      const stLeads = state.leads.filter((l) => l.stage_id === st.id);
      const pct = total > 0 ? Math.round((stLeads.length / total) * 100) : 0;
      const val = stLeads.reduce((s, l) => s + Number(l.deal_value || 0), 0);
      return `
        <div class="stage-bar-row">
          <div class="stage-bar-meta">
            <span>${escapeHtml(st.name)} (${stLeads.length})</span>
            <span>${currency(val)} · ${pct}%</span>
          </div>
          <div class="stage-bar-track">
            <div class="stage-bar-fill" style="width:${pct}%; background:${st.color || '#4f46e5'}"></div>
          </div>
        </div>`;
    }).join("");

    // Recent leads
    const recentEl = $("#recentLeadsList");
    const recent = state.leads.slice(0, 5);
    recentEl.innerHTML = recent.length
      ? recent.map((l) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid #f1f5f9; cursor:pointer;" data-open-lead="${l.id}">
          <div>
            <div style="font-weight:700;">${escapeHtml(l.name)}</div>
            <div style="font-size:12px; color:#64748b;">${escapeHtml(l.source)} · ${escapeHtml(getStageName(l.stage_id))}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700;">${currency(l.deal_value)}</div>
            <span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span>
          </div>
        </div>`).join("")
      : '<div class="empty-state">No leads yet.</div>';

    recentEl.querySelectorAll("[data-open-lead]").forEach((el) => {
      el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead));
    });

    // Dashboard Dynamic WP & Mail Variables Quick-Attach Section
    renderDashboardDynamicVariables();
  }

  function renderDashboardDynamicVariables() {
    const s = state.settings || {};
    $("#dashWpStatus").textContent = s.wp_phone_id && s.wp_access_token ? "Connected (Dynamic)" : "Env / Not Set";
    $("#dashWpStatus").className = "badge " + (s.wp_phone_id && s.wp_access_token ? "badge-Medium" : "badge-Low");
    $("#dashMailStatus").textContent = (s.gmail_user && s.gmail_app_password) || s.mail_webhook_url ? "Connected (Dynamic)" : "Env / Not Set";
    $("#dashMailStatus").className = "badge " + ((s.gmail_user && s.gmail_app_password) || s.mail_webhook_url ? "badge-Medium" : "badge-Low");

    const customVars = Array.isArray(s.dynamic_variables) ? s.dynamic_variables : [];
    const listEl = $("#dashDynamicVarsList");
    listEl.innerHTML = customVars.map((v, idx) => `
      <div class="var-row" data-var-idx="${idx}">
        <input type="text" class="input var-key" value="${escapeHtml(v.key)}" placeholder="key_name" />
        <input type="text" class="input var-label" value="${escapeHtml(v.label || "")}" placeholder="Display Label" />
        <input type="text" class="input var-val" value="${escapeHtml(v.value)}" placeholder="Dynamic value..." />
        <button type="button" class="btn btn-sm btn-danger btn-del-var" data-idx="${idx}">✕</button>
      </div>
    `).join("");

    listEl.querySelectorAll(".btn-del-var").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        state.settings.dynamic_variables.splice(idx, 1);
        renderDashboardDynamicVariables();
      });
    });

    // Populate quick variable preview chips
    renderVarChipBar($("#dashVarChips"), $("#dashQuickTestInput"));
    updateDashVarPreview();
  }

  function updateDashVarPreview() {
    const raw = $("#dashQuickTestInput").value;
    $("#dashQuickTestPreview").textContent = resolveVariables(raw, state.leads[0]);
  }

  // ==================== 2. PIPELINE KANBAN ====================
  function renderPipeline() {
    const board = $("#kanbanBoard");
    board.innerHTML = state.stages.map((st) => {
      const colLeads = state.leads.filter((l) => l.stage_id === st.id);
      const colSum = colLeads.reduce((s, l) => s + Number(l.deal_value || 0), 0);
      const cardsHtml = colLeads.map((l) => `
        <div class="lead-card" draggable="true" data-lead-id="${l.id}">
          <div class="lead-card-top">
            <div class="lead-name">${escapeHtml(l.name)}</div>
            <span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span>
          </div>
          <div class="lead-meta">
            ${l.phone ? `<span>📞 ${escapeHtml(l.phone)}</span>` : ""}
            <span>🏷️ ${escapeHtml(l.source || "Manual")} · 🤖 ${escapeHtml((l.ai_mode || "hybrid").toUpperCase())}</span>
          </div>
          <div class="lead-card-footer">
            <span class="deal-val">${currency(l.deal_value)}</span>
            <div style="display:flex; gap:4px;">
              <button class="btn btn-sm" data-chat-lead="${l.id}" title="Open WhatsApp/Email Inbox">💬</button>
              <button class="btn btn-sm" data-open-lead="${l.id}">Details</button>
            </div>
          </div>
        </div>
      `).join("");

      return `
        <div class="kanban-col" data-stage-id="${st.id}">
          <div class="kanban-col-header" style="border-bottom-color:${st.color || '#cbd5e1'}">
            <div class="col-title-wrap">
              <span class="col-dot" style="background:${st.color || '#4f46e5'}"></span>
              <span>${escapeHtml(st.name)}</span>
              <span class="col-count">${colLeads.length}</span>
            </div>
            <span class="col-value">${currency(colSum)}</span>
          </div>
          <div class="kanban-list">${cardsHtml || '<div class="empty-state" style="padding:18px 8px;">Drop lead here</div>'}</div>
        </div>`;
    }).join("");

    board.querySelectorAll(".lead-card").forEach((card) => {
      card.addEventListener("dragstart", () => { state.draggedLeadId = card.dataset.leadId; card.classList.add("dragging"); });
      card.addEventListener("dragend", () => { card.classList.remove("dragging"); state.draggedLeadId = null; });
    });

    board.querySelectorAll("[data-open-lead]").forEach((btn) => {
      btn.addEventListener("click", (e) => { e.stopPropagation(); openLeadDrawer(btn.dataset.openLead); });
    });
    board.querySelectorAll("[data-chat-lead]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.inboxLeadId = btn.dataset.chatLead;
        switchView("inbox");
      });
    });

    board.querySelectorAll(".kanban-col").forEach((col) => {
      col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("drag-over"); });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const targetStageId = col.dataset.stageId;
        const leadId = state.draggedLeadId;
        const lead = state.leads.find((l) => l.id === leadId);
        if (!lead || lead.stage_id === targetStageId) return;
        const oldStage = getStageName(lead.stage_id);
        const newStage = getStageName(targetStageId);
        lead.stage_id = targetStageId;
        renderPipeline();
        try {
          await window.NexoraDB.updateLead(leadId, { stage_id: targetStageId });
          await window.NexoraDB.addActivity(leadId, "stage_change", `Moved from "${oldStage}" to "${newStage}"`);
          fireN8nEvent("stage_change", { lead, oldStage, newStage });
          toast(`Moved ${lead.name} → ${newStage}`);
        } catch (err) {
          toast("Move failed: " + err.message, "error");
          loadCoreData();
        }
      });
    });
  }

  // ==================== 3. ALL LEADS TABLE ====================
  function renderLeadsTable() {
    const q = ($("#searchLeads").value || "").toLowerCase().trim();
    const stFilter = $("#filterStage").value;
    const prioFilter = $("#filterPriority").value;

    const filtered = state.leads.filter((l) => {
      const matchQ = !q || [l.name, l.phone, l.email, l.source, l.assigned_to].some((v) => String(v || "").toLowerCase().includes(q));
      const matchSt = !stFilter || l.stage_id === stFilter;
      const matchPr = !prioFilter || l.priority === prioFilter;
      return matchQ && matchSt && matchPr;
    });

    const tbody = $("#leadsTableBody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No matching leads found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((l) => `
      <tr>
        <td>
          <div style="font-weight:700; cursor:pointer; color:var(--brand);" data-open-lead="${l.id}">${escapeHtml(l.name)}</div>
          <div style="font-size:12px; color:#64748b;">${escapeHtml(l.phone || "")} ${l.email ? "· " + escapeHtml(l.email) : ""}</div>
        </td>
        <td>${escapeHtml(getStageName(l.stage_id))}</td>
        <td><span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span></td>
        <td style="font-weight:700;">${currency(l.deal_value)}</td>
        <td>${escapeHtml(l.source || "Manual")}</td>
        <td><span class="badge badge-Medium">${escapeHtml((l.ai_mode || "hybrid").toUpperCase())}</span></td>
        <td>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-sm" data-chat-lead="${l.id}">Message</button>
            <button class="btn btn-sm" data-open-lead="${l.id}">Open</button>
          </div>
        </td>
      </tr>`).join("");

    tbody.querySelectorAll("[data-open-lead]").forEach((el) => el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead)));
    tbody.querySelectorAll("[data-chat-lead]").forEach((el) => el.addEventListener("click", () => { state.inboxLeadId = el.dataset.chatLead; switchView("inbox"); }));
  }

  // ==================== 4. OMNICHANNEL INBOX (WhatsApp + Gmail + AI Auto-Draft + Dynamic Variables) ====================
  async function renderInbox() {
    if (!state.inboxLeadId && state.leads.length) {
      state.inboxLeadId = state.leads[0].id;
    }
    const listEl = $("#inboxLeadList");
    listEl.innerHTML = state.leads.length
      ? state.leads.map((l) => `
        <div class="inbox-item ${l.id === state.inboxLeadId ? "active" : ""}" data-inbox-lead="${l.id}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong style="font-size:13.5px;">${escapeHtml(l.name)}</strong>
            <span class="badge badge-${escapeHtml(l.priority)}" style="font-size:10px;">${escapeHtml((l.ai_mode || "hybrid").toUpperCase())}</span>
          </div>
          <div style="font-size:11.5px; color:#64748b; margin-top:3px;">${escapeHtml(l.phone || l.email || "No contact")}</div>
        </div>`).join("")
      : '<div class="empty-state">Add a lead first to start messaging.</div>';

    listEl.querySelectorAll("[data-inbox-lead]").forEach((el) => {
      el.addEventListener("click", () => {
        state.inboxLeadId = el.dataset.inboxLead;
        renderInbox();
      });
    });

    const lead = state.leads.find((l) => l.id === state.inboxLeadId);
    if (!lead) return;

    $("#chatLeadName").textContent = lead.name;
    $("#chatLeadContact").textContent = `${lead.phone || "No phone"} · ${lead.email || "No email"} · ${getStageName(lead.stage_id)}`;
    $("#chatAiModeSelect").value = lead.ai_mode || "hybrid";

    // Channel toggle UI
    $("#btnChannelWp").classList.toggle("active", state.inboxChannel === "whatsapp");
    $("#btnChannelMail").classList.toggle("active", state.inboxChannel === "email");
    $("#mailSubjectWrap").style.display = state.inboxChannel === "email" ? "block" : "none";

    // Populate templates for selected channel
    const tplSel = $("#inboxTemplateSelect");
    const chTemplates = state.templates.filter((t) => t.channel === state.inboxChannel);
    tplSel.innerHTML = '<option value="">Load Template with Variables...</option>' +
      chTemplates.map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.category)})</option>`).join("");

    // Render clickable dynamic variable chips for composer
    renderVarChipBar($("#composerVarChips"), $("#composerBody"));

    // Load messages on-click (quota friendly!)
    const msgWrap = $("#chatMessages");
    msgWrap.innerHTML = '<div class="empty-state">Loading conversation...</div>';
    try {
      const msgs = await window.NexoraDB.fetchMessages(lead.id);
      if (!msgs.length) {
        msgWrap.innerHTML = '<div class="empty-state">No WhatsApp or Email messages yet. Pick a template or use AI Draft below.</div>';
      } else {
        msgWrap.innerHTML = msgs.map((m) => `
          <div class="msg-bubble ${m.direction} ${m.channel === "whatsapp" ? "wa" : ""}">
            ${m.subject ? `<div style="font-weight:700; margin-bottom:4px; font-size:12px;">Subject: ${escapeHtml(m.subject)}</div>` : ""}
            <div>${escapeHtml(m.body)}</div>
            <div class="msg-meta">
              <span>${m.channel.toUpperCase()}${m.is_ai ? " · 🤖 AI" : ""}</span>
              <span>${formatDate(m.created_at)}</span>
            </div>
          </div>`).join("");
        msgWrap.scrollTop = msgWrap.scrollHeight;
      }
    } catch (err) {
      msgWrap.innerHTML = `<div class="empty-state">Failed to load messages: ${escapeHtml(err.message)}</div>`;
    }
  }

  async function sendInboxMessage(e) {
    e.preventDefault();
    const lead = state.leads.find((l) => l.id === state.inboxLeadId);
    if (!lead) return;

    const rawBody = $("#composerBody").value.trim();
    const rawSubject = $("#composerSubject").value.trim();
    if (!rawBody) return;

    // Resolve all {{variables}} dynamically before sending!
    const finalBody = resolveVariables(rawBody, lead);
    const finalSubject = resolveVariables(rawSubject, lead);
    const s = state.settings || {};
    const btn = $("#btnSendMessage");
    btn.disabled = true;
    btn.textContent = "Sending...";

    try {
      if (state.inboxChannel === "whatsapp") {
        if (!lead.phone) throw new Error("This lead has no phone number.");
        const res = await fetch("/api/send-whatsapp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: lead.phone,
            message: finalBody,
            phoneId: s.wp_phone_id,
            accessToken: s.wp_access_token
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          // Log as draft/fallback if credentials aren't live yet, but show exact API reason
          throw new Error(data.error || "WhatsApp API error");
        }
        await window.NexoraDB.logMessage({ lead_id: lead.id, channel: "whatsapp", direction: "outbound", recipient: lead.phone, body: finalBody, status: "sent" });
        await window.NexoraDB.addActivity(lead.id, "whatsapp", `Sent WhatsApp: ${finalBody.slice(0, 120)}`);
        toast("WhatsApp message sent via Cloud API!");
      } else {
        if (!lead.email) throw new Error("This lead has no email address.");
        const res = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: lead.email,
            subject: finalSubject || `Follow-up from ${s.ai_business_name || "NEXORA"}`,
            body: finalBody,
            provider: s.mail_provider,
            gmailUser: s.gmail_user,
            gmailPass: s.gmail_app_password,
            fromName: s.mail_from_name,
            webhookUrl: s.mail_webhook_url
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Email delivery failed");
        await window.NexoraDB.logMessage({ lead_id: lead.id, channel: "email", direction: "outbound", recipient: lead.email, subject: finalSubject, body: finalBody, status: "sent" });
        await window.NexoraDB.addActivity(lead.id, "email", `Sent Email (${finalSubject}): ${finalBody.slice(0, 100)}`);
        toast("Email sent successfully!");
      }

      $("#composerBody").value = "";
      $("#composerSubject").value = "";
      await renderInbox();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Send Message";
    }
  }

  async function generateAiDraft() {
    const lead = state.leads.find((l) => l.id === state.inboxLeadId);
    if (!lead) return;
    const s = state.settings || {};
    const btn = $("#btnAiDraft");
    btn.disabled = true;
    btn.textContent = "🤖 Thinking...";

    try {
      const msgs = await window.NexoraDB.fetchMessages(lead.id);
      const lastInbound = [...msgs].reverse().find((m) => m.direction === "inbound");

      const res = await fetch("/api/ai-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: s.ai_provider || "gemini",
          apiKey: s.ai_api_key,
          model: s.ai_model,
          businessName: s.ai_business_name,
          knowledgeBase: s.ai_knowledge_base,
          tone: s.ai_tone,
          channel: state.inboxChannel,
          lead: { ...lead, stage_name: getStageName(lead.stage_id) },
          customerMessage: lastInbound ? lastInbound.body : "",
          dynamicVars: buildVariableMap(lead)
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "AI generation failed");

      $("#composerBody").value = data.reply;
      if (data.needsHandover) {
        toast("Handover Alert: Customer message may need human attention!", "error");
      } else {
        toast("AI personalized draft generated");
      }
    } catch (err) {
      toast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "✨ AI Draft";
    }
  }

  // ==================== 5. INTEGRATIONS & DYNAMIC VARIABLES HUB ====================
  function renderIntegrationsHub() {
    const s = state.settings || {};
    $("#intWpPhoneId").value = s.wp_phone_id || "";
    $("#intWpToken").value = s.wp_access_token || "";
    $("#intWpVerify").value = s.wp_verify_token || "nexora_verify_123";
    $("#intWpWebhookUrl").textContent = `${window.location.origin}/api/whatsapp-webhook`;

    $("#intMailProvider").value = s.mail_provider || "gmail_smtp";
    $("#intGmailUser").value = s.gmail_user || "";
    $("#intGmailPass").value = s.gmail_app_password || "";
    $("#intMailFromName").value = s.mail_from_name || "NEXORA Team";
    $("#intMailWebhook").value = s.mail_webhook_url || "";
    $("#intN8nWebhook").value = s.n8n_webhook_url || "";

    // Render Templates List
    const tplWrap = $("#templatesList");
    tplWrap.innerHTML = state.templates.length
      ? state.templates.map((t) => `
        <div style="padding:12px; border:1px solid var(--border); border-radius:10px; margin-bottom:10px; background:#f8fafc;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <span class="badge ${t.channel === "whatsapp" ? "badge-Medium" : "badge-High"}">${t.channel.toUpperCase()}</span>
              <strong style="margin-left:6px;">${escapeHtml(t.name)}</strong>
              <span style="font-size:11.5px; color:#64748b; margin-left:6px;">${escapeHtml(t.category)}</span>
            </div>
            <button class="btn btn-sm btn-danger" data-del-tpl="${t.id}">Delete</button>
          </div>
          ${t.subject ? `<div style="font-size:12px; margin-top:6px; font-weight:600;">Subject: ${escapeHtml(t.subject)}</div>` : ""}
          <div style="font-size:12.5px; color:#334155; margin-top:6px; white-space:pre-wrap;">${escapeHtml(t.body)}</div>
        </div>`).join("")
      : '<div class="empty-state">No templates saved yet.</div>';

    tplWrap.querySelectorAll("[data-del-tpl]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await window.NexoraDB.deleteTemplate(btn.dataset.delTpl);
        state.templates = await window.NexoraDB.fetchTemplates();
        renderIntegrationsHub();
        toast("Template deleted");
      });
    });

    renderVarChipBar($("#tplVarChips"), $("#tplBody"));
  }

  // ==================== 6. AI AGENT CONFIG ====================
  function renderAiConfig() {
    const s = state.settings || {};
    $("#aiProvider").value = s.ai_provider || "gemini";
    $("#aiApiKey").value = s.ai_api_key || "";
    $("#aiModel").value = s.ai_model || "gemini-2.5-flash";
    $("#aiBusinessName").value = s.ai_business_name || "";
    $("#aiTone").value = s.ai_tone || "";
    $("#aiKnowledgeBase").value = s.ai_knowledge_base || "";
    $("#aiAutoReply").checked = Boolean(s.ai_auto_reply);
  }

  // ==================== 7. COMPLAINTS & FEEDBACK (SUPPORT) ====================
  function renderSupport() {
    const tbody = $("#ticketsTableBody");
    tbody.innerHTML = state.tickets.length
      ? state.tickets.map((t) => `
        <tr>
          <td><strong>${escapeHtml(t.ticket_code)}</strong></td>
          <td>
            <div style="font-weight:700;">${escapeHtml(t.customer_name)}</div>
            <div style="font-size:12px; color:#64748b;">${escapeHtml(t.contact || "-")}</div>
          </td>
          <td>${escapeHtml(t.category)}</td>
          <td style="max-width:260px;">${escapeHtml(t.description)}</td>
          <td><span class="badge badge-${escapeHtml(t.priority)}">${escapeHtml(t.priority)}</span></td>
          <td>
            <select class="select ticket-status-sel" data-tkt-id="${t.id}" style="padding:4px 8px; font-size:12px;">
              ${["Open", "Assigned", "In Progress", "Waiting", "Resolved", "Closed"].map((st) => `<option value="${st}" ${t.status === st ? "selected" : ""}>${st}</option>`).join("")}
            </select>
          </td>
          <td>
            <button class="btn btn-sm" data-copy-csat="${t.id}" data-cust="${escapeHtml(t.customer_name)}">Copy CSAT Link</button>
          </td>
        </tr>`).join("")
      : '<tr><td colspan="7" class="empty-state">No customer complaints logged.</td></tr>';

    tbody.querySelectorAll(".ticket-status-sel").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await window.NexoraDB.updateTicket(sel.dataset.tktId, { status: sel.value });
        state.tickets = await window.NexoraDB.fetchTickets();
        toast(`Ticket updated to ${sel.value}`);
      });
    });

    tbody.querySelectorAll("[data-copy-csat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const link = `${getBaseUrl()}feedback.html?ticket_id=${encodeURIComponent(btn.dataset.copyCsat)}&name=${encodeURIComponent(btn.dataset.cust)}`;
        navigator.clipboard.writeText(link);
        toast("Customer Feedback link copied!");
      });
    });

    const fbList = $("#feedbackList");
    fbList.innerHTML = state.feedbacks.length
      ? state.feedbacks.map((f) => `
        <div style="padding:12px; border:1px solid var(--border); border-radius:10px; margin-bottom:10px; background:#fff;">
          <div style="display:flex; justify-content:space-between;">
            <strong>${escapeHtml(f.customer_name)}</strong>
            <span class="stars">${"★".repeat(f.rating)}${"☆".repeat(5 - f.rating)}</span>
          </div>
          <div style="font-size:13px; color:#334155; margin-top:5px;">${escapeHtml(f.comment || "No comment provided.")}</div>
          <div style="font-size:11px; color:#94a3b8; margin-top:5px;">${formatDate(f.created_at)}</div>
        </div>`).join("")
      : '<div class="empty-state">No feedback submissions yet.</div>';
  }

  // ==================== 8. FORMS & SETTINGS ====================
  function renderFormBuilderInfo() {
    const base = getBaseUrl();
    const formUrl = base + "form.html?source=Website%20Form";
    const fbUrl = base + "feedback.html";
    $("#directFormUrl").textContent = formUrl;
    $("#directFeedbackUrl").textContent = fbUrl;
    $("#iframeEmbedCode").textContent = `<iframe\n  src="${formUrl}"\n  width="100%"\n  height="580"\n  style="border:1px solid #e2e8f0; border-radius:12px;"\n  frameborder="0">\n</iframe>`;
  }

  function renderSettings() {
    const cfg = window.NexoraDB.getEnvConfig();
    const isLive = window.NexoraDB.getMode() === "supabase";
    $("#envStatusBadge").textContent = isLive ? "Connected via Vercel Environment Variables" : "Demo Mode (Env Vars Not Set)";
    $("#envStatusBadge").className = "mode-pill " + (isLive ? "live" : "demo");
    $("#envUrlDisplay").textContent = cfg.url || "Not configured";
    $("#envKeyDisplay").textContent = cfg.key ? cfg.key.slice(0, 14) + "••••••••••••••••" : "Not configured";
    $("#envOrgDisplay").textContent = cfg.orgId;
  }

  // ==================== MODALS & DRAWER ====================
  function openLeadModal(lead = null) {
    $("#leadModalTitle").textContent = lead ? "Edit Lead" : "Add New Lead";
    $("#leadId").value = lead ? lead.id : "";
    $("#leadName").value = lead ? lead.name : "";
    $("#leadPhone").value = lead ? (lead.phone || "") : "";
    $("#leadEmail").value = lead ? (lead.email || "") : "";
    $("#leadStage").value = lead ? lead.stage_id : (state.stages[0] ? state.stages[0].id : "");
    $("#leadValue").value = lead ? (lead.deal_value || 0) : "";
    $("#leadPriority").value = lead ? lead.priority : "Medium";
    $("#leadSource").value = lead ? (lead.source || "Manual") : "Manual";
    $("#leadAssigned").value = lead ? (lead.assigned_to || "Unassigned") : "Sales Team";
    $("#leadNotes").value = lead ? (lead.notes || "") : "";
    $("#leadModalOverlay").classList.add("open");
  }

  async function saveLeadForm(e) {
    e.preventDefault();
    const id = $("#leadId").value;
    const stageId = $("#leadStage").value;
    const stageObj = state.stages.find((s) => s.id === stageId);
    const payload = {
      pipeline_id: stageObj ? stageObj.pipeline_id : null,
      stage_id: stageId,
      name: $("#leadName").value,
      phone: $("#leadPhone").value,
      email: $("#leadEmail").value,
      deal_value: Number($("#leadValue").value || 0),
      priority: $("#leadPriority").value,
      source: $("#leadSource").value,
      assigned_to: $("#leadAssigned").value,
      notes: $("#leadNotes").value
    };
    try {
      if (id) {
        await window.NexoraDB.updateLead(id, payload);
        toast("Lead updated");
      } else {
        const created = await window.NexoraDB.createLead(payload);
        await window.NexoraDB.addActivity(created.id, "note", `Lead created via ${payload.source}.`);
        fireN8nEvent("new_lead", created);
        toast("New lead created");
      }
      $("#leadModalOverlay").classList.remove("open");
      await loadCoreData();
    } catch (err) {
      toast("Save failed: " + err.message, "error");
    }
  }

  async function openLeadDrawer(leadId) {
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return;
    state.selectedLeadId = leadId;
    $("#drawerLeadName").textContent = lead.name;
    $("#drawerLeadMeta").innerHTML = `<span class="badge badge-${escapeHtml(lead.priority)}">${escapeHtml(lead.priority)}</span> <strong style="margin-left:8px;">${currency(lead.deal_value)}</strong>`;
    $("#drawerInfo").innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:13px; background:#f8fafc; padding:12px; border-radius:10px; border:1px solid var(--border);">
        <div><span style="color:#64748b; display:block; font-size:11px;">Phone</span>${escapeHtml(lead.phone || "-")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Email</span>${escapeHtml(lead.email || "-")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Source</span>${escapeHtml(lead.source || "Manual")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Stage</span>${escapeHtml(getStageName(lead.stage_id))}</div>
        <div style="grid-column:1/-1;"><span style="color:#64748b; display:block; font-size:11px;">Notes</span>${escapeHtml(lead.notes || "No notes.")}</div>
      </div>`;
    $("#leadDrawerOverlay").classList.add("open");
    const acts = await window.NexoraDB.fetchActivities(leadId);
    $("#activityList").innerHTML = acts.length
      ? acts.map((a) => `<div class="timeline-item"><div class="timeline-meta"><span class="timeline-type">${escapeHtml(a.type)}</span><span>${formatDate(a.created_at)}</span></div><div>${escapeHtml(a.content)}</div></div>`).join("")
      : '<div class="empty-state" style="padding:12px;">No activities yet.</div>';
  }

  function exportCsv() {
    const headers = ["Name", "Phone", "Email", "Stage", "Priority", "Deal Value", "Source", "Assigned To"];
    const rows = state.leads.map((l) => [l.name, l.phone, l.email, getStageName(l.stage_id), l.priority, l.deal_value, l.source, l.assigned_to].map((v) => '"' + String(v || "").replace(/"/g, '""') + '"').join(","));
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "nexora-v2-leads.csv"; a.click();
    URL.revokeObjectURL(url);
    toast("Exported leads CSV");
  }

  // ==================== EVENT WIRING ====================
  function bindEvents() {
    $$(".nav-btn").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
    $("#modePill").addEventListener("click", () => switchView("settings"));
    $("#btnRefresh").addEventListener("click", () => loadCoreData(true));
    $("#btnAddLead").addEventListener("click", () => openLeadModal(null));
    $("#btnCloseModal").addEventListener("click", () => $("#leadModalOverlay").classList.remove("open"));
    $("#btnCancelModal").addEventListener("click", () => $("#leadModalOverlay").classList.remove("open"));
    $("#leadForm").addEventListener("submit", saveLeadForm);

    // Drawer
    $("#btnCloseDrawer").addEventListener("click", () => $("#leadDrawerOverlay").classList.remove("open"));
    $("#btnEditDrawerLead").addEventListener("click", () => { const l = state.leads.find((x) => x.id === state.selectedLeadId); if (l) openLeadModal(l); });
    $("#btnDeleteDrawerLead").addEventListener("click", async () => {
      if (!state.selectedLeadId) return;
      await window.NexoraDB.deleteLead(state.selectedLeadId);
      $("#leadDrawerOverlay").classList.remove("open");
      toast("Lead deleted");
      await loadCoreData();
    });
    $("#activityForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const content = $("#activityContent").value.trim();
      if (!content || !state.selectedLeadId) return;
      await window.NexoraDB.addActivity(state.selectedLeadId, $("#activityType").value, content);
      $("#activityContent").value = "";
      openLeadDrawer(state.selectedLeadId);
      toast("Activity logged");
    });

    // Dashboard Dynamic Variables Add & Save
    $("#btnAddDynamicVar").addEventListener("click", () => {
      if (!Array.isArray(state.settings.dynamic_variables)) state.settings.dynamic_variables = [];
      state.settings.dynamic_variables.push({ key: "new_var", label: "Custom Label", value: "" });
      renderDashboardDynamicVariables();
    });

    $("#btnSaveDynamicVars").addEventListener("click", async () => {
      const rows = $$("#dashDynamicVarsList .var-row");
      const vars = rows.map((row) => ({
        key: row.querySelector(".var-key").value.trim().replace(/[^a-zA-Z0-9_]/g, "_"),
        label: row.querySelector(".var-label").value.trim(),
        value: row.querySelector(".var-val").value.trim()
      })).filter((v) => v.key);
      try {
        state.settings = await window.NexoraDB.saveSettings({ ...state.settings, dynamic_variables: vars });
        renderDashboardDynamicVariables();
        toast("Dynamic WP & Mail variables saved!");
      } catch (err) {
        toast("Save failed: " + err.message, "error");
      }
    });

    $("#dashQuickTestInput").addEventListener("input", updateDashVarPreview);
    $("#btnOpenIntegrationsFromDash").addEventListener("click", () => switchView("integrations"));

    // Leads filters
    $("#searchLeads").addEventListener("input", renderLeadsTable);
    $("#filterStage").addEventListener("change", renderLeadsTable);
    $("#filterPriority").addEventListener("change", renderLeadsTable);
    $("#btnExportCsv").addEventListener("click", exportCsv);

    // Inbox controls
    $("#btnChannelWp").addEventListener("click", () => { state.inboxChannel = "whatsapp"; renderInbox(); });
    $("#btnChannelMail").addEventListener("click", () => { state.inboxChannel = "email"; renderInbox(); });
    $("#inboxTemplateSelect").addEventListener("change", (e) => {
      const tpl = state.templates.find((t) => t.id === e.target.value);
      const lead = state.leads.find((l) => l.id === state.inboxLeadId);
      if (!tpl) return;
      $("#composerSubject").value = resolveVariables(tpl.subject || "", lead);
      $("#composerBody").value = resolveVariables(tpl.body || "", lead);
    });
    $("#chatAiModeSelect").addEventListener("change", async (e) => {
      if (!state.inboxLeadId) return;
      await window.NexoraDB.updateLead(state.inboxLeadId, { ai_mode: e.target.value });
      const l = state.leads.find((x) => x.id === state.inboxLeadId);
      if (l) l.ai_mode = e.target.value;
      toast(`Conversation mode set to ${e.target.value.toUpperCase()}`);
      renderInbox();
    });
    $("#composerForm").addEventListener("submit", sendInboxMessage);
    $("#btnAiDraft").addEventListener("click", generateAiDraft);

    // Integrations Hub Save
    $("#integrationsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        state.settings = await window.NexoraDB.saveSettings({
          ...state.settings,
          wp_phone_id: $("#intWpPhoneId").value.trim(),
          wp_access_token: $("#intWpToken").value.trim(),
          wp_verify_token: $("#intWpVerify").value.trim(),
          mail_provider: $("#intMailProvider").value,
          gmail_user: $("#intGmailUser").value.trim(),
          gmail_app_password: $("#intGmailPass").value.trim(),
          mail_from_name: $("#intMailFromName").value.trim(),
          mail_webhook_url: $("#intMailWebhook").value.trim(),
          n8n_webhook_url: $("#intN8nWebhook").value.trim()
        });
        toast("WhatsApp, Mail & n8n integrations saved!");
      } catch (err) {
        toast("Failed to save: " + err.message, "error");
      }
    });

    $("#templateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await window.NexoraDB.saveTemplate({
          channel: $("#tplChannel").value,
          category: $("#tplCategory").value,
          name: $("#tplName").value,
          waba_template_name: $("#tplWabaName").value,
          subject: $("#tplSubject").value,
          body: $("#tplBody").value
        });
        e.target.reset();
        state.templates = await window.NexoraDB.fetchTemplates();
        renderIntegrationsHub();
        toast("Template saved!");
      } catch (err) {
        toast("Template save error: " + err.message, "error");
      }
    });

    // AI Config Save
    $("#aiConfigForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        state.settings = await window.NexoraDB.saveSettings({
          ...state.settings,
          ai_provider: $("#aiProvider").value,
          ai_api_key: $("#aiApiKey").value.trim(),
          ai_model: $("#aiModel").value.trim(),
          ai_business_name: $("#aiBusinessName").value.trim(),
          ai_tone: $("#aiTone").value.trim(),
          ai_knowledge_base: $("#aiKnowledgeBase").value.trim(),
          ai_auto_reply: $("#aiAutoReply").checked
        });
        toast("AI Agent configuration saved!");
      } catch (err) {
        toast("Save failed: " + err.message, "error");
      }
    });

    // Support Ticket Form
    $("#ticketForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const created = await window.NexoraDB.createTicket({
          customer_name: $("#tktCustomer").value,
          contact: $("#tktContact").value,
          category: $("#tktCategory").value,
          priority: $("#tktPriority").value,
          description: $("#tktDesc").value
        });
        fireN8nEvent("ticket_created", created);
        e.target.reset();
        state.tickets = await window.NexoraDB.fetchTickets();
        renderSupport();
        toast(`Ticket ${created.ticket_code} created!`);
      } catch (err) {
        toast("Ticket error: " + err.message, "error");
      }
    });

    // Forms & Settings copy buttons
    $("#btnCopyEmbed").addEventListener("click", () => { navigator.clipboard.writeText($("#iframeEmbedCode").textContent); toast("Embed code copied!"); });
    $("#btnCopyFormUrl").addEventListener("click", () => { navigator.clipboard.writeText($("#directFormUrl").textContent); toast("Form URL copied!"); });
    $("#btnCopyFeedbackUrl").addEventListener("click", () => { navigator.clipboard.writeText($("#directFeedbackUrl").textContent); toast("Feedback URL copied!"); });
    $("#btnTestEnv").addEventListener("click", async () => { const res = await window.NexoraDB.testConnection(); toast(res.message, res.ok ? "success" : "error"); });
    $("#btnResetDemo").addEventListener("click", async () => { window.NexoraDB.resetDemoData(); toast("Demo data reset"); await loadCoreData(); });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    window.NexoraDB.init();
    updateModePill();
    bindEvents();
    await loadCoreData();
  });
})();
