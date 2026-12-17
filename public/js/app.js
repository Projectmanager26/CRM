/**
 * NEXORA CRM V3.0 — Multi-Tenant, Multi-Pipeline, Dynamic Form & AI Assignment Controller
 */
(function () {
  const SESSION_KEY = "nexora_v3_session";
  const THEME_KEY = "nexora_v3_theme";

  const state = {
    user: null,
    activeCompanyId: null,
    companies: [],
    users: [],
    products: [],
    pipelines: [],
    stages: [],
    forms: [],
    rules: [],
    leads: [],
    settings: null,
    templates: [],
    tickets: [],
    feedbacks: [],
    currentView: "dashboard",
    activePipelineId: null,
    selectedLeadId: null,
    inboxLeadId: null,
    inboxChannel: "whatsapp",
    draggedLeadId: null,
    editingFormFields: []
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const SYSTEM_VARS = [
    { key: "customer_name", label: "Lead Name" },
    { key: "product_name", label: "Product Name" },
    { key: "stage_name", label: "Pipeline Stage" },
    { key: "deal_value", label: "Deal Value" },
    { key: "assigned_to", label: "Assigned To" },
    { key: "feedback_link", label: "Feedback Link" }
  ];

  function currency(v) {
    const sym = (window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹";
    return sym + Number(v || 0).toLocaleString("en-IN");
  }

  function esc(str) {
    return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function toast(msg, type = "success") {
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = msg;
    $("#toastContainer").appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function fmtDate(iso) {
    if (!iso) return "-";
    try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); }
    catch { return iso; }
  }

  function getBaseUrl() { return window.location.origin + window.location.pathname.replace(/index\.html$/, ""); }
  function getProductName(id) { return state.products.find((p) => p.id === id)?.name || "General"; }
  function getStageName(id) { return state.stages.find((s) => s.id === id)?.name || "Unassigned"; }
  function getFormName(id) { return state.forms.find((f) => f.id === id)?.name || "Manual"; }

  function visibleLeads() {
    if (state.user?.role === "employee") {
      return state.leads.filter((l) => l.assigned_user_id === state.user.id || l.assigned_type === "ai");
    }
    return state.leads;
  }

  // ==================== DYNAMIC VARIABLES ====================
  function buildVariableMap(lead = null) {
    const map = {};
    const cust = Array.isArray(state.settings?.dynamic_variables) ? state.settings.dynamic_variables : [];
    cust.forEach((v) => { if (v?.key) map[v.key.trim()] = v.value || ""; });
    const l = lead || visibleLeads()[0] || { id: "LEAD-001", name: "Rahul Sharma", deal_value: 500000, assigned_name: "AI Agent" };
    map.customer_name = l.name || "Customer";
    map.product_name = getProductName(l.product_id);
    map.stage_name = getStageName(l.stage_id);
    map.deal_value = currency(l.deal_value);
    map.assigned_to = l.assigned_name || "Sales Team";
    map.feedback_link = `${getBaseUrl()}feedback.html?company_id=${encodeURIComponent(state.activeCompanyId || "")}&lead_id=${encodeURIComponent(l.id || "")}&name=${encodeURIComponent(l.name || "")}`;
    return map;
  }

  function resolveVars(text, lead = null) {
    if (!text) return "";
    const map = buildVariableMap(lead);
    return String(text).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m));
  }

  function insertAtCursor(el, snippet) {
    if (!el) return;
    const s = el.selectionStart || el.value.length;
    const e = el.selectionEnd || el.value.length;
    el.value = el.value.slice(0, s) + snippet + el.value.slice(e);
    el.focus();
    el.selectionStart = el.selectionEnd = s + snippet.length;
    el.dispatchEvent(new Event("input"));
  }

  function renderVarChipBar(container, targetEl) {
    if (!container) return;
    const cust = Array.isArray(state.settings?.dynamic_variables) ? state.settings.dynamic_variables : [];
    const sys = SYSTEM_VARS.map((v) => `<button type="button" class="var-chip" data-v="{{${v.key}}}" title="${esc(v.label)}">{{${v.key}}}</button>`).join("");
    const custom = cust.map((v) => `<button type="button" class="var-chip custom" data-v="{{${esc(v.key)}}}" title="${esc(v.value)}">{{${esc(v.key)}}}</button>`).join("");
    container.innerHTML = sys + custom;
    container.querySelectorAll(".var-chip").forEach((c) => c.addEventListener("click", () => insertAtCursor(targetEl, c.dataset.v)));
  }

  // ==================== AUTH & WORKSPACE BOOT ====================
  async function bootAuthenticated(user) {
    state.user = user;
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    $("#authScreen").style.display = "none";
    $("#appShell").classList.add("visible");

    // Role visibility
    const isSuper = user.role === "super_admin";
    const isEmp = user.role === "employee";
    $("#navSuperAdmin").classList.toggle("hidden", !isSuper);
    $("#navTeam").classList.toggle("hidden", isEmp);
    $("#navConnect").classList.toggle("hidden", isEmp);

    const roleLabels = { super_admin: "Super Admin", company_admin: "Company Admin", employee: "Employee" };
    $("#userRolePill").textContent = `${user.name} · ${roleLabels[user.role]}`;

    const mode = window.NexoraDB.getMode();
    $("#modePill").className = "pill " + (mode === "supabase" ? "live" : "demo");
    $("#modePill").textContent = mode === "supabase" ? "Live Supabase DB" : "Local Demo Mode";

    state.companies = await window.NexoraDB.fetchCompanies();
    state.activeCompanyId = user.company_id || state.companies[0]?.id || null;

    if (isSuper && !state.activeCompanyId) {
      switchView("superadmin");
      return;
    }
    await loadWorkspaceData();
    switchView(isSuper ? "superadmin" : "dashboard");
  }

  async function loadWorkspaceData(showToast = false) {
    if (!state.activeCompanyId) return;
    try {
      const cid = state.activeCompanyId;
      const [users, products, pipelines, stages, forms, rules, leads, settings, templates, tickets, feedbacks] = await Promise.all([
        window.NexoraDB.fetchUsers(cid),
        window.NexoraDB.fetchProducts(cid),
        window.NexoraDB.fetchPipelines(cid),
        window.NexoraDB.fetchStages(cid),
        window.NexoraDB.fetchForms(cid),
        window.NexoraDB.fetchAssignmentRules(cid),
        window.NexoraDB.fetchLeads(cid),
        window.NexoraDB.fetchSettings(cid),
        window.NexoraDB.fetchTemplates(cid),
        window.NexoraDB.fetchTickets(cid),
        window.NexoraDB.fetchFeedbacks(cid)
      ]);
      Object.assign(state, { users, products, pipelines, stages, forms, rules, leads, settings, templates, tickets, feedbacks });
      if (!state.activePipelineId || !pipelines.some((p) => p.id === state.activePipelineId)) {
        state.activePipelineId = pipelines[0]?.id || null;
      }
      const comp = state.companies.find((c) => c.id === cid);
      $("#activeCompanyPill").textContent = comp ? comp.name : "Workspace";
      renderCurrentView();
      if (showToast) toast("Synced with database");
    } catch (err) {
      console.error(err);
      toast("Load error: " + (err.message || err), "error");
    }
  }

  function switchView(view) {
    state.currentView = view;
    $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    const titles = {
      superadmin: "Super Admin · Companies",
      dashboard: "Overview Dashboard",
      products: "Products & Multi-Pipeline Setup",
      pipelines: "Multi-Pipeline Kanban",
      leaddb: "Dynamic Lead Database",
      forms: "Multi-Product Form Builder",
      inbox: "WhatsApp & Gmail Inbox",
      team: "Employees & AI Assignment Rules",
      connect: "DB-Driven Integrations Hub",
      support: "Complaints & CSAT Feedback"
    };
    $("#pageTitle").textContent = titles[view] || "NEXORA CRM";
    renderCurrentView();
  }

  function renderCurrentView() {
    if (state.currentView === "superadmin") renderSuperAdmin();
    if (state.currentView === "dashboard") renderDashboard();
    if (state.currentView === "products") renderProducts();
    if (state.currentView === "pipelines") renderPipelines();
    if (state.currentView === "leaddb") renderLeadDB();
    if (state.currentView === "forms") renderFormsView();
    if (state.currentView === "inbox") renderInbox();
    if (state.currentView === "team") renderTeamView();
    if (state.currentView === "connect") renderConnectView();
    if (state.currentView === "support") renderSupportView();
  }

  // ==================== VIEW 0: SUPER ADMIN ====================
  function renderSuperAdmin() {
    const el = $("#companiesList");
    el.innerHTML = state.companies.length
      ? state.companies.map((c) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border:1px solid var(--border); border-radius:11px; margin-bottom:10px; background:var(--bg-elevated);">
          <div>
            <strong>${esc(c.name)}</strong>
            <div style="font-size:11.5px; color:var(--text-muted);">${esc(c.industry)} · Plan: ${esc(c.plan)}</div>
          </div>
          <button class="btn btn-sm ${c.id === state.activeCompanyId ? "btn-accent" : "btn-primary"}" data-enter-comp="${c.id}">
            ${c.id === state.activeCompanyId ? "Active Workspace" : "Enter Workspace →"}
          </button>
        </div>`).join("")
      : '<div class="empty-state">No companies yet.</div>';

    el.querySelectorAll("[data-enter-comp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.activeCompanyId = btn.dataset.enterComp;
        state.activePipelineId = null;
        await loadWorkspaceData(true);
        switchView("dashboard");
      });
    });
  }

  // ==================== VIEW 1: DASHBOARD ====================
  function renderDashboard() {
    const leads = visibleLeads();
    const totalVal = leads.reduce((s, l) => s + Number(l.deal_value || 0), 0);
    const aiCount = leads.filter((l) => l.assigned_type === "ai").length;
    const empCount = leads.filter((l) => l.assigned_type === "employee").length;
    const openTickets = state.tickets.filter((t) => !["Resolved", "Closed"].includes(t.status)).length;
    const avgCsat = state.feedbacks.length ? (state.feedbacks.reduce((s, f) => s + Number(f.rating), 0) / state.feedbacks.length).toFixed(1) + " / 5" : "—";

    $("#kpiTotal").textContent = leads.length;
    $("#kpiPipelineVal").textContent = "Pipeline: " + currency(totalVal);
    $("#kpiAiCount").textContent = aiCount;
    $("#kpiEmpCount").textContent = empCount;
    $("#kpiProdPipe").textContent = `${state.products.length} / ${state.pipelines.length}`;
    $("#kpiCsat").textContent = avgCsat;
    $("#kpiTicketsSub").textContent = `${openTickets} open tickets`;

    // Dynamic WP & Mail Variables Studio
    const s = state.settings || {};
    $("#dashWpBadge").textContent = s.wp_phone_id && s.wp_access_token ? "WP: Connected (DB)" : "WP: Not Set";
    $("#dashMailBadge").textContent = (s.gmail_user && s.gmail_app_password) || s.mail_webhook_url ? "Mail: Connected (DB)" : "Mail: Not Set";

    const vars = Array.isArray(s.dynamic_variables) ? s.dynamic_variables : [];
    const varList = $("#dashDynamicVarsList");
    varList.innerHTML = vars.map((v, i) => `
      <div class="var-row">
        <input class="input var-key" value="${esc(v.key)}" placeholder="key_name" />
        <input class="input var-label" value="${esc(v.label || "")}" placeholder="Label" />
        <input class="input var-val" value="${esc(v.value)}" placeholder="Value" />
        <button type="button" class="btn btn-sm btn-danger" data-del-var="${i}">✕</button>
      </div>`).join("");
    varList.querySelectorAll("[data-del-var]").forEach((b) => b.addEventListener("click", () => {
      state.settings.dynamic_variables.splice(Number(b.dataset.delVar), 1);
      renderDashboard();
    }));

    renderVarChipBar($("#dashVarChips"), $("#dashQuickTestInput"));
    $("#dashQuickTestPreview").textContent = resolveVars($("#dashQuickTestInput").value);

    // Product breakdown
    const prodBars = $("#dashProductBars");
    prodBars.innerHTML = state.products.length
      ? state.products.map((p) => {
          const pLeads = leads.filter((l) => l.product_id === p.id);
          const pct = leads.length ? Math.round((pLeads.length / leads.length) * 100) : 0;
          return `
            <div class="stage-bar-row">
              <div class="stage-bar-meta"><span>${esc(p.name)} (${pLeads.length})</span><span>${pct}%</span></div>
              <div class="stage-bar-track"><div class="stage-bar-fill" style="width:${pct}%; background:${p.color || '#6366f1'}"></div></div>
            </div>`;
        }).join("")
      : '<div class="empty-state">Add products to track product-wise funnel.</div>';

    // Recent leads
    const rec = $("#dashRecentLeads");
    rec.innerHTML = leads.slice(0, 5).map((l) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid var(--border); cursor:pointer;" data-open-lead="${l.id}">
        <div>
          <strong>${esc(l.name)}</strong>
          <div style="font-size:11.5px; color:var(--text-muted);">${esc(getProductName(l.product_id))} · ${esc(getStageName(l.stage_id))}</div>
        </div>
        <div style="text-align:right;">
          <span class="badge ${l.assigned_type === "ai" ? "badge-ai" : "badge-emp"}">${l.assigned_type === "ai" ? "🤖 AI Agent" : "👤 " + esc(l.assigned_name)}</span>
          <div style="font-size:12px; font-weight:700; margin-top:3px;">${currency(l.deal_value)}</div>
        </div>
      </div>`).join("") || '<div class="empty-state">No leads yet.</div>';
    rec.querySelectorAll("[data-open-lead]").forEach((el) => el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead)));
  }

  // ==================== VIEW 2: MULTIPLE PRODUCTS ====================
  function renderProducts() {
    $("#pipeProduct").innerHTML = '<option value="">All Products / General</option>' +
      state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");

    const grid = $("#productsGrid");
    grid.innerHTML = state.products.length
      ? state.products.map((p) => {
          const mappedPipes = state.pipelines.filter((pl) => pl.product_id === p.id);
          const mappedForms = state.forms.filter((f) => f.product_id === p.id);
          return `
            <div class="card" style="padding:16px; border-top:3px solid ${p.color || '#6366f1'};">
              <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                  <strong style="font-size:15px;">${esc(p.name)}</strong>
                  <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">${esc(p.category)} · ${currency(p.price)}</div>
                </div>
                <button class="btn btn-sm btn-danger" data-del-prod="${p.id}">✕</button>
              </div>
              <p style="font-size:12px; color:var(--text-muted); margin:10px 0;">${esc(p.description || "No description")}</p>
              <div style="font-size:11.5px; display:flex; gap:6px; flex-wrap:wrap;">
                <span class="badge badge-Medium">${mappedPipes.length} Pipeline(s)</span>
                <span class="badge badge-ai">${mappedForms.length} Form(s)</span>
              </div>
            </div>`;
        }).join("")
      : '<div class="empty-state">No products created yet.</div>';

    grid.querySelectorAll("[data-del-prod]").forEach((b) => b.addEventListener("click", async () => {
      await window.NexoraDB.deleteProduct(b.dataset.delProd);
      toast("Product deleted");
      await loadWorkspaceData();
    }));
  }

  // ==================== VIEW 3: MULTIPLE PIPELINES KANBAN ====================
  function renderPipelines() {
    const sel = $("#activePipelineSelect");
    sel.innerHTML = state.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(getProductName(p.product_id))})</option>`).join("");
    if (state.activePipelineId) sel.value = state.activePipelineId;

    const activePipe = state.pipelines.find((p) => p.id === state.activePipelineId);
    $("#activePipelineProductBadge").textContent = activePipe ? "Product: " + getProductName(activePipe.product_id) : "No Pipeline";

    const pipeStages = state.stages.filter((s) => s.pipeline_id === state.activePipelineId);
    const leads = visibleLeads().filter((l) => l.pipeline_id === state.activePipelineId);
    const board = $("#kanbanBoard");

    if (!pipeStages.length) {
      board.innerHTML = '<div class="empty-state">Create a pipeline and stages in Products tab.</div>';
      return;
    }

    board.innerHTML = pipeStages.map((st) => {
      const colLeads = leads.filter((l) => l.stage_id === st.id);
      const colVal = colLeads.reduce((s, l) => s + Number(l.deal_value || 0), 0);
      const cards = colLeads.map((l) => `
        <div class="lead-card" draggable="true" data-lead-id="${l.id}">
          <div style="display:flex; justify-content:space-between; gap:6px;">
            <div class="lead-name">${esc(l.name)}</div>
            <span class="badge badge-${esc(l.priority)}">${esc(l.priority)}</span>
          </div>
          <div class="lead-meta">
            <span>📦 ${esc(getProductName(l.product_id))}</span>
            <span>${l.assigned_type === "ai" ? "🤖 AI Agent" : "👤 " + esc(l.assigned_name)}</span>
          </div>
          <div class="lead-card-footer">
            <strong style="font-size:12.5px;">${currency(l.deal_value)}</strong>
            <div style="display:flex; gap:4px;">
              <button class="btn btn-sm" data-chat-lead="${l.id}">💬</button>
              <button class="btn btn-sm" data-open-lead="${l.id}">Open</button>
            </div>
          </div>
        </div>`).join("");

      return `
        <div class="kanban-col" data-stage-id="${st.id}">
          <div class="kanban-col-header" style="border-bottom-color:${st.color || '#6366f1'}">
            <div class="col-title-wrap">
              <span class="col-dot" style="background:${st.color || '#6366f1'}"></span>
              <span>${esc(st.name)}</span>
              <span class="col-count">${colLeads.length}</span>
            </div>
            <span style="font-size:11.5px; color:var(--text-muted);">${currency(colVal)}</span>
          </div>
          <div class="kanban-list">${cards || '<div class="empty-state" style="padding:16px 6px;">Drop lead here</div>'}</div>
        </div>`;
    }).join("");

    board.querySelectorAll(".lead-card").forEach((c) => {
      c.addEventListener("dragstart", () => { state.draggedLeadId = c.dataset.leadId; c.classList.add("dragging"); });
      c.addEventListener("dragend", () => { c.classList.remove("dragging"); state.draggedLeadId = null; });
    });
    board.querySelectorAll("[data-open-lead]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openLeadDrawer(b.dataset.openLead); }));
    board.querySelectorAll("[data-chat-lead]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); state.inboxLeadId = b.dataset.chatLead; switchView("inbox"); }));
    board.querySelectorAll(".kanban-col").forEach((col) => {
      col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("drag-over"); });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const lead = state.leads.find((l) => l.id === state.draggedLeadId);
        const newStageId = col.dataset.stageId;
        if (!lead || lead.stage_id === newStageId) return;
        const oldStage = getStageName(lead.stage_id);
        const newStage = getStageName(newStageId);
        lead.stage_id = newStageId;
        renderPipelines();
        await window.NexoraDB.updateLead(lead.id, { stage_id: newStageId });
        await window.NexoraDB.addActivity(state.activeCompanyId, lead.id, "stage_change", `Moved "${oldStage}" → "${newStage}"`, state.user.name);
        toast(`Moved ${lead.name} → ${newStage}`);
      });
    });
  }

  // ==================== VIEW 4: SEPARATE DYNAMIC LEAD DB ====================
  function renderLeadDB() {
    // Populate filters
    const pf = $("#dbFilterProduct"), ff = $("#dbFilterForm"), af = $("#dbFilterAssignee");
    const pv = pf.value, fv = ff.value, av = af.value;
    pf.innerHTML = '<option value="">All Products</option>' + state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    ff.innerHTML = '<option value="">All Forms (Auto Columns)</option>' + state.forms.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
    af.innerHTML = '<option value="">All Assignees</option><option value="ai">🤖 AI Agent</option>' +
      state.users.map((u) => `<option value="${u.id}">👤 ${esc(u.name)}</option>`).join("");
    pf.value = pv; ff.value = fv; af.value = av;

    const q = ($("#dbSearch").value || "").toLowerCase().trim();
    const filtered = visibleLeads().filter((l) => {
      const mP = !pf.value || l.product_id === pf.value;
      const mF = !ff.value || l.form_id === ff.value;
      const mA = !af.value || (af.value === "ai" ? l.assigned_type === "ai" : l.assigned_user_id === af.value);
      const customStr = JSON.stringify(l.custom_fields || {}).toLowerCase();
      const mQ = !q || [l.name, l.phone, l.email, l.source, l.assigned_name].some((x) => String(x || "").toLowerCase().includes(q)) || customStr.includes(q);
      return mP && mF && mA && mQ;
    });

    // Determine dynamic columns from selected form OR union of all forms
    const targetForms = ff.value ? state.forms.filter((f) => f.id === ff.value) : state.forms;
    const dynCols = [];
    const seenKeys = new Set();
    targetForms.forEach((f) => {
      (Array.isArray(f.fields) ? f.fields : []).forEach((fld) => {
        if (fld.key && !seenKeys.has(fld.key)) {
          seenKeys.add(fld.key);
          dynCols.push({ key: fld.key, label: fld.label || fld.key });
        }
      });
    });

    $("#leadDbHead").innerHTML = `<tr>
      <th>Lead</th><th>Product / Stage</th><th>Assigned</th><th>Value</th>
      ${dynCols.map((c) => `<th class="dynamic-col">${esc(c.label)}</th>`).join("")}
      <th>Actions</th>
    </tr>`;

    $("#leadDbBody").innerHTML = filtered.length
      ? filtered.map((l) => {
          const cf = l.custom_fields || {};
          return `<tr>
            <td>
              <strong style="cursor:pointer; color:var(--accent);" data-open-lead="${l.id}">${esc(l.name)}</strong>
              <div style="font-size:11px; color:var(--text-muted);">${esc(l.phone || "")} ${l.email ? "· " + esc(l.email) : ""}</div>
            </td>
            <td>
              <div>${esc(getProductName(l.product_id))}</div>
              <div style="font-size:11px; color:var(--text-muted);">${esc(getStageName(l.stage_id))}</div>
            </td>
            <td><span class="badge ${l.assigned_type === "ai" ? "badge-ai" : "badge-emp"}">${l.assigned_type === "ai" ? "🤖 AI Agent" : "👤 " + esc(l.assigned_name)}</span></td>
            <td><strong>${currency(l.deal_value)}</strong></td>
            ${dynCols.map((c) => `<td>${esc(cf[c.key] || "—")}</td>`).join("")}
            <td>
              <div style="display:flex; gap:5px;">
                <button class="btn btn-sm" data-chat-lead="${l.id}">💬</button>
                <button class="btn btn-sm" data-open-lead="${l.id}">Open</button>
              </div>
            </td>
          </tr>`;
        }).join("")
      : `<tr><td colspan="${5 + dynCols.length}" class="empty-state">No leads match your filters.</td></tr>`;

    $("#leadDbBody").querySelectorAll("[data-open-lead]").forEach((el) => el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead)));
    $("#leadDbBody").querySelectorAll("[data-chat-lead]").forEach((el) => el.addEventListener("click", () => { state.inboxLeadId = el.dataset.chatLead; switchView("inbox"); }));
  }

  // ==================== VIEW 5: MULTIPLE DYNAMIC FORM BUILDER ====================
  function renderFormsView() {
    $("#fbProduct").innerHTML = state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#fbPipeline").innerHTML = state.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    renderFormBuilderFields();

    const listEl = $("#formsListContainer");
    listEl.innerHTML = state.forms.length
      ? state.forms.map((f) => {
          const url = `${getBaseUrl()}form.html?form_id=${encodeURIComponent(f.id)}`;
          return `
            <div style="padding:14px; border:1px solid var(--border); border-radius:12px; margin-bottom:12px; background:var(--bg-elevated); border-left:4px solid ${f.accent_color || '#6366f1'};">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div>
                  <strong style="font-size:14px;">${esc(f.name)}</strong>
                  <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">
                    Product: ${esc(getProductName(f.product_id))} · ${(f.fields || []).length} Custom Fields · ${f.submissions_count || 0} Submissions
                  </div>
                </div>
                <div style="display:flex; gap:5px;">
                  <button class="btn btn-sm" data-edit-form="${f.id}">Edit</button>
                  <button class="btn btn-sm btn-danger" data-del-form="${f.id}">✕</button>
                </div>
              </div>
              <div style="display:flex; gap:6px; margin-top:10px; flex-wrap:wrap;">
                <a class="btn btn-sm btn-primary" href="${url}" target="_blank">Open Live Form ↗</a>
                <button class="btn btn-sm" data-copy-url="${url}">Copy URL</button>
                <button class="btn btn-sm" data-copy-iframe="${url}">Copy iFrame</button>
              </div>
            </div>`;
        }).join("")
      : '<div class="empty-state">No product forms built yet.</div>';

    listEl.querySelectorAll("[data-edit-form]").forEach((b) => b.addEventListener("click", () => {
      const f = state.forms.find((x) => x.id === b.dataset.editForm);
      if (!f) return;
      $("#fbEditorTitle").textContent = "Editing: " + f.name;
      $("#fbFormId").value = f.id;
      $("#fbName").value = f.name;
      $("#fbProduct").value = f.product_id || "";
      $("#fbPipeline").value = f.pipeline_id || "";
      $("#fbSubmitLabel").value = f.submit_label || "Submit Inquiry";
      $("#fbColor").value = f.accent_color || "#6366f1";
      $("#fbDesc").value = f.description || "";
      state.editingFormFields = JSON.parse(JSON.stringify(f.fields || []));
      renderFormBuilderFields();
    }));
    listEl.querySelectorAll("[data-del-form]").forEach((b) => b.addEventListener("click", async () => {
      await window.NexoraDB.deleteForm(b.dataset.delForm);
      toast("Form deleted");
      await loadWorkspaceData();
    }));
    listEl.querySelectorAll("[data-copy-url]").forEach((b) => b.addEventListener("click", () => { navigator.clipboard.writeText(b.dataset.copyUrl); toast("Form URL copied!"); }));
    listEl.querySelectorAll("[data-copy-iframe]").forEach((b) => b.addEventListener("click", () => {
      navigator.clipboard.writeText(`<iframe src="${b.dataset.copyIframe}" width="100%" height="620" frameborder="0" style="border-radius:14px;"></iframe>`);
      toast("iFrame embed code copied!");
    }));
  }

  function renderFormBuilderFields() {
    const wrap = $("#fbFieldsContainer");
    if (!state.editingFormFields.length) {
      wrap.innerHTML = '<div class="empty-state" style="padding:14px;">Click "+ Add Field" to create custom placeholders for this product.</div>';
      return;
    }
    wrap.innerHTML = state.editingFormFields.map((fld, idx) => `
      <div class="field-builder-row" data-fidx="${idx}">
        <input class="input f-label" value="${esc(fld.label)}" placeholder="Field Label (e.g. Budget)" />
        <select class="select f-type">
          ${["text", "number", "select", "date", "textarea", "email", "tel", "checkbox"].map((t) => `<option value="${t}" ${fld.type === t ? "selected" : ""}>${t}</option>`).join("")}
        </select>
        <input class="input f-placeholder" value="${esc(fld.placeholder || "")}" placeholder="Placeholder text..." />
        <input class="input f-options" value="${esc(fld.options || "")}" placeholder="Dropdown opts (a, b, c)" />
        <label style="font-size:11px; display:flex; align-items:center; gap:4px;"><input type="checkbox" class="f-req" ${fld.required ? "checked" : ""} /> Req</label>
        <button type="button" class="btn btn-sm btn-danger" data-rm-field="${idx}">✕</button>
      </div>`).join("");
    wrap.querySelectorAll("[data-rm-field]").forEach((b) => b.addEventListener("click", () => {
      state.editingFormFields.splice(Number(b.dataset.rmField), 1);
      renderFormBuilderFields();
    }));
  }

  // ==================== VIEW 6: INBOX ====================
  async function renderInbox() {
    const leads = visibleLeads();
    if (!state.inboxLeadId && leads.length) state.inboxLeadId = leads[0].id;
    const list = $("#inboxLeadList");
    list.innerHTML = leads.map((l) => `
      <div class="inbox-item ${l.id === state.inboxLeadId ? "active" : ""}" data-inb="${l.id}">
        <div style="display:flex; justify-content:space-between;">
          <strong>${esc(l.name)}</strong>
          <span class="badge ${l.assigned_type === "ai" ? "badge-ai" : "badge-emp"}" style="font-size:9.5px;">${l.assigned_type === "ai" ? "AI" : "EMP"}</span>
        </div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${esc(getProductName(l.product_id))} · ${esc(l.phone || l.email || "")}</div>
      </div>`).join("") || '<div class="empty-state">No leads.</div>';
    list.querySelectorAll("[data-inb]").forEach((el) => el.addEventListener("click", () => { state.inboxLeadId = el.dataset.inb; renderInbox(); }));

    const lead = leads.find((l) => l.id === state.inboxLeadId);
    if (!lead) return;
    $("#chatLeadName").textContent = lead.name;
    $("#chatLeadContact").textContent = `${lead.phone || "No phone"} · ${lead.email || "No email"} · ${getProductName(lead.product_id)}`;
    $("#chatAiModeSelect").value = lead.ai_mode || "hybrid";
    $("#btnChannelWp").classList.toggle("active", state.inboxChannel === "whatsapp");
    $("#btnChannelMail").classList.toggle("active", state.inboxChannel === "email");
    $("#mailSubjectWrap").style.display = state.inboxChannel === "email" ? "block" : "none";

    const tpls = state.templates.filter((t) => t.channel === state.inboxChannel);
    $("#inboxTemplateSelect").innerHTML = '<option value="">Load Template...</option>' + tpls.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
    renderVarChipBar($("#composerVarChips"), $("#composerBody"));

    const msgs = await window.NexoraDB.fetchMessages(lead.id);
    const wrap = $("#chatMessages");
    wrap.innerHTML = msgs.length
      ? msgs.map((m) => `
        <div class="msg-bubble ${m.direction} ${m.channel === "whatsapp" ? "wa" : ""}">
          ${m.subject ? `<div style="font-weight:700; font-size:11.5px; margin-bottom:4px;">${esc(m.subject)}</div>` : ""}
          <div>${esc(m.body)}</div>
          <div class="msg-meta"><span>${m.channel.toUpperCase()}${m.is_ai ? " · 🤖 AI" : ""}</span><span>${fmtDate(m.created_at)}</span></div>
        </div>`).join("")
      : '<div class="empty-state">No messages yet. Use a template or click ✨ AI Draft.</div>';
    wrap.scrollTop = wrap.scrollHeight;
  }

  // ==================== VIEW 7: TEAM & ASSIGNMENT RULES ====================
  function renderTeamView() {
    $("#ruleProduct").innerHTML = '<option value="">Any Product</option>' + state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#ruleTargetUser").innerHTML = '<option value="">None / Auto</option>' + state.users.map((u) => `<option value="${u.id}">${esc(u.name)} (${u.role})</option>`).join("");

    $("#employeesList").innerHTML = state.users.map((u) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:11px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px; background:var(--bg-elevated);">
        <div>
          <strong>${esc(u.name)}</strong> <span class="badge badge-Medium">${esc(u.role)}</span>
          <div style="font-size:11.5px; color:var(--text-muted);">${esc(u.email)} · ${esc(u.department)} · Skills: ${esc(u.skills || "-")}</div>
        </div>
        ${u.id !== state.user.id ? `<button class="btn btn-sm btn-danger" data-del-user="${u.id}">✕</button>` : ""}
      </div>`).join("") || '<div class="empty-state">No team members.</div>';
    $("#employeesList").querySelectorAll("[data-del-user]").forEach((b) => b.addEventListener("click", async () => {
      await window.NexoraDB.deleteUser(b.dataset.delUser);
      toast("Employee removed");
      await loadWorkspaceData();
    }));

    $("#rulesList").innerHTML = state.rules.map((r) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:11px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px; background:var(--bg-elevated);">
        <div>
          <span class="badge badge-ai">#${r.priority_order}</span> <strong style="margin-left:5px;">${esc(r.name)}</strong>
          <div style="font-size:11.5px; color:var(--text-muted); margin-top:3px;">
            Product: ${r.product_id ? esc(getProductName(r.product_id)) : "Any"} · Min: ${currency(r.min_deal_value)} → <strong>${esc(r.strategy.toUpperCase())}</strong>
          </div>
        </div>
        <button class="btn btn-sm btn-danger" data-del-rule="${r.id}">✕</button>
      </div>`).join("") || '<div class="empty-state">No assignment rules configured.</div>';
    $("#rulesList").querySelectorAll("[data-del-rule]").forEach((b) => b.addEventListener("click", async () => {
      await window.NexoraDB.deleteAssignmentRule(b.dataset.delRule);
      toast("Rule deleted");
      await loadWorkspaceData();
    }));
  }

  // ==================== VIEW 8: CONNECT HUB ====================
  function renderConnectView() {
    const s = state.settings || {};
    $("#cWpPhoneId").value = s.wp_phone_id || "";
    $("#cWpVersion").value = s.wp_api_version || "v26.0";
    $("#cWpVerify").value = s.wp_verify_token || "nexora_verify_123";
    $("#cWpToken").value = s.wp_access_token || "";
    $("#cWpCallback").textContent = `${window.location.origin}/api/whatsapp-webhook?company_id=${state.activeCompanyId || ""}`;

    $("#cMailProvider").value = s.mail_provider || "gmail_smtp";
    $("#cMailFrom").value = s.mail_from_name || "";
    $("#cGmailUser").value = s.gmail_user || "";
    $("#cGmailPass").value = s.gmail_app_password || "";
    $("#cMailWebhook").value = s.mail_webhook_url || "";

    $("#cAiProvider").value = s.ai_provider || "gemini";
    $("#cAiModel").value = s.ai_model || "gemini-4-hydrogen";
    $("#cAiKey").value = s.ai_api_key || "";
    $("#cAiKb").value = s.ai_knowledge_base || "";
    $("#cN8nUrl").value = s.n8n_webhook_url || "";

    renderVarChipBar($("#tplVarChips"), $("#tplBody"));
    $("#templatesList").innerHTML = state.templates.map((t) => `
      <div style="padding:11px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px; background:var(--bg-elevated);">
        <div style="display:flex; justify-content:space-between;">
          <div><span class="badge badge-Medium">${t.channel.toUpperCase()}</span> <strong>${esc(t.name)}</strong></div>
          <button class="btn btn-sm btn-danger" data-del-tpl="${t.id}">✕</button>
        </div>
        <div style="font-size:12px; color:var(--text-muted); margin-top:5px; white-space:pre-wrap;">${esc(t.body)}</div>
      </div>`).join("") || '<div class="empty-state">No templates.</div>';
    $("#templatesList").querySelectorAll("[data-del-tpl]").forEach((b) => b.addEventListener("click", async () => {
      await window.NexoraDB.deleteTemplate(b.dataset.delTpl);
      toast("Template deleted");
      await loadWorkspaceData();
    }));
  }

  // ==================== VIEW 9: SUPPORT ====================
  function renderSupportView() {
    $("#ticketsTableBody").innerHTML = state.tickets.map((t) => `
      <tr>
        <td><strong>${esc(t.ticket_code)}</strong></td>
        <td><strong>${esc(t.customer_name)}</strong><div style="font-size:11px; color:var(--text-muted);">${esc(t.contact)}</div></td>
        <td>${esc(t.category)}</td>
        <td>${esc(t.description)}</td>
        <td><span class="badge badge-${esc(t.priority)}">${esc(t.priority)}</span></td>
        <td>
          <select class="select tkt-st" data-tid="${t.id}" style="width:auto; padding:4px 8px;">
            ${["Open", "Assigned", "In Progress", "Waiting", "Resolved", "Closed"].map((st) => `<option ${t.status === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </td>
        <td><button class="btn btn-sm" data-csat="${t.id}" data-cname="${esc(t.customer_name)}">Copy CSAT</button></td>
      </tr>`).join("") || '<tr><td colspan="7" class="empty-state">No tickets.</td></tr>';

    $("#ticketsTableBody").querySelectorAll(".tkt-st").forEach((s) => s.addEventListener("change", async () => {
      await window.NexoraDB.updateTicket(s.dataset.tid, { status: s.value });
      toast("Ticket updated");
      await loadWorkspaceData();
    }));
    $("#ticketsTableBody").querySelectorAll("[data-csat]").forEach((b) => b.addEventListener("click", () => {
      navigator.clipboard.writeText(`${getBaseUrl()}feedback.html?company_id=${encodeURIComponent(state.activeCompanyId)}&ticket_id=${encodeURIComponent(b.dataset.csat)}&name=${encodeURIComponent(b.dataset.cname)}`);
      toast("CSAT Feedback Link copied!");
    }));

    $("#feedbackList").innerHTML = state.feedbacks.map((f) => `
      <div style="padding:10px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px; background:var(--bg-elevated);">
        <div style="display:flex; justify-content:space-between;"><strong>${esc(f.customer_name)}</strong><span class="stars">${"★".repeat(f.rating)}${"☆".repeat(5 - f.rating)}</span></div>
        <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${esc(f.comment)}</div>
      </div>`).join("") || '<div class="empty-state">No feedbacks yet.</div>';
  }

  // ==================== DYNAMIC LEAD MODAL & DRAWER ====================
  function renderLeadModalCustomFields(formId, existingCustom = {}) {
    const f = state.forms.find((x) => x.id === formId);
    const wrap = $("#leadModalCustomFields");
    if (!f || !Array.isArray(f.fields) || !f.fields.length) {
      wrap.innerHTML = "";
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "grid";
    wrap.innerHTML = f.fields.map((fld) => {
      const val = existingCustom[fld.key] || "";
      let inp = "";
      if (fld.type === "select") {
        const opts = String(fld.options || "").split(",").map((o) => o.trim()).filter(Boolean);
        inp = `<select class="select" data-mc-key="${fld.key}"><option value="">${esc(fld.placeholder || "Select")}</option>${opts.map((o) => `<option ${val === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
      } else if (fld.type === "textarea") {
        inp = `<textarea class="textarea" rows="2" data-mc-key="${fld.key}" placeholder="${esc(fld.placeholder || "")}">${esc(val)}</textarea>`;
      } else {
        inp = `<input type="${fld.type || "text"}" class="input" data-mc-key="${fld.key}" value="${esc(val)}" placeholder="${esc(fld.placeholder || "")}" />`;
      }
      return `<div class="form-field"><label>${esc(fld.label)}</label>${inp}</div>`;
    }).join("");
  }

  function openLeadModal(lead = null) {
    $("#leadModalTitle").textContent = lead ? "Edit Lead" : "Add New Lead";
    $("#leadId").value = lead ? lead.id : "";
    $("#leadName").value = lead ? lead.name : "";
    $("#leadPhone").value = lead ? lead.phone : "";
    $("#leadEmail").value = lead ? lead.email : "";
    $("#leadValue").value = lead ? lead.deal_value : "";
    $("#leadPriority").value = lead ? lead.priority : "Medium";
    $("#leadNotes").value = lead ? lead.notes : "";

    $("#leadProduct").innerHTML = state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#leadPipeline").innerHTML = state.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#leadFormSchema").innerHTML = '<option value="">None (Standard)</option>' + state.forms.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
    $("#leadAssignSelect").innerHTML = '<option value="auto">⚡ Auto-Assign (Dynamic Rules)</option><option value="ai">🤖 AI Agent</option>' +
      state.users.map((u) => `<option value="emp|${u.id}|${esc(u.name)}">👤 ${esc(u.name)}</option>`).join("");

    if (lead) {
      $("#leadProduct").value = lead.product_id || "";
      $("#leadPipeline").value = lead.pipeline_id || "";
      $("#leadFormSchema").value = lead.form_id || "";
      $("#leadAssignSelect").value = lead.assigned_type === "ai" ? "ai" : (lead.assigned_user_id ? `emp|${lead.assigned_user_id}|${lead.assigned_name}` : "auto");
    } else if (state.activePipelineId) {
      $("#leadPipeline").value = state.activePipelineId;
    }

    populateModalStages(lead ? lead.stage_id : null);
    renderLeadModalCustomFields($("#leadFormSchema").value, lead ? lead.custom_fields : {});
    $("#leadModalOverlay").classList.add("open");
  }

  function populateModalStages(selectedStageId = null) {
    const pid = $("#leadPipeline").value;
    const sts = state.stages.filter((s) => s.pipeline_id === pid);
    $("#leadStage").innerHTML = sts.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    if (selectedStageId) $("#leadStage").value = selectedStageId;
  }

  async function openLeadDrawer(leadId) {
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return;
    state.selectedLeadId = leadId;
    $("#drawerLeadName").textContent = lead.name;
    $("#drawerLeadMeta").innerHTML = `<span class="badge badge-${esc(lead.priority)}">${esc(lead.priority)}</span> <span class="badge ${lead.assigned_type === "ai" ? "badge-ai" : "badge-emp"}" style="margin-left:6px;">${lead.assigned_type === "ai" ? "🤖 AI Agent" : "👤 " + esc(lead.assigned_name)}</span>`;
    $("#drawerInfo").innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; background:var(--bg-elevated); padding:12px; border-radius:10px; border:1px solid var(--border); font-size:12.5px;">
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Product</span>${esc(getProductName(lead.product_id))}</div>
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Stage</span>${esc(getStageName(lead.stage_id))}</div>
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Phone</span>${esc(lead.phone || "-")}</div>
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Email</span>${esc(lead.email || "-")}</div>
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Value</span><strong>${currency(lead.deal_value)}</strong></div>
        <div><span style="color:var(--text-muted); font-size:10.5px; display:block;">Source</span>${esc(lead.source)}</div>
      </div>`;

    const cf = lead.custom_fields || {};
    const keys = Object.keys(cf);
    $("#drawerCustomFields").innerHTML = keys.length
      ? `<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; background:rgba(6,182,212,0.08); padding:10px; border-radius:10px; border:1px solid rgba(6,182,212,0.25); font-size:12px;">
          ${keys.map((k) => `<div><span style="color:var(--accent); font-size:10.5px; display:block; text-transform:uppercase;">${esc(k)}</span>${esc(cf[k])}</div>`).join("")}
        </div>`
      : '<div style="font-size:12px; color:var(--text-muted);">No custom form answers recorded.</div>';

    $("#leadDrawerOverlay").classList.add("open");
    const acts = await window.NexoraDB.fetchActivities(leadId);
    $("#activityList").innerHTML = acts.map((a) => `<div class="timeline-item"><div class="timeline-meta"><strong>${esc(a.type.toUpperCase())}</strong><span>${fmtDate(a.created_at)}</span></div><div>${esc(a.content)}</div></div>`).join("") || '<div class="empty-state" style="padding:12px;">No activities yet.</div>';
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Login & Quick Role Fill
    $$("[data-quick-login]").forEach((b) => b.addEventListener("click", () => {
      const [em, pw] = b.dataset.quickLogin.split("|");
      $("#loginEmail").value = em;
      $("#loginPass").value = pw;
    }));
    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const user = await window.NexoraDB.login($("#loginEmail").value, $("#loginPass").value);
        toast(`Welcome back, ${user.name}!`);
        await bootAuthenticated(user);
      } catch (err) {
        toast(err.message, "error");
      }
    });
    $("#btnLogout").addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      location.reload();
    });

    // Theme toggle
    $("#btnToggleTheme").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "dark";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
    });

    // Nav & Global
    $$(".nav-btn[data-view]").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
    $("#btnRefresh").addEventListener("click", () => loadWorkspaceData(true));
    $("#btnOpenNewLead").addEventListener("click", () => openLeadModal(null));

    // Super Admin Company Form
    $("#companyForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const comp = await window.NexoraDB.createCompanyWithAdmin({
          name: $("#compName").value, industry: $("#compIndustry").value, plan: $("#compPlan").value,
          adminName: $("#compAdminName").value, adminEmail: $("#compAdminEmail").value, adminPassword: $("#compAdminPass").value
        });
        e.target.reset();
        state.companies = await window.NexoraDB.fetchCompanies();
        renderSuperAdmin();
        toast(`Company "${comp.name}" provisioned!`);
      } catch (err) { toast(err.message, "error"); }
    });

    // Dashboard Dynamic Variables
    $("#btnAddDynamicVar").addEventListener("click", () => {
      if (!Array.isArray(state.settings.dynamic_variables)) state.settings.dynamic_variables = [];
      state.settings.dynamic_variables.push({ key: "custom_key", label: "Custom Label", value: "" });
      renderDashboard();
    });
    $("#btnSaveDynamicVars").addEventListener("click", async () => {
      const vars = $$("#dashDynamicVarsList .var-row").map((r) => ({
        key: r.querySelector(".var-key").value.trim().replace(/[^a-zA-Z0-9_]/g, "_"),
        label: r.querySelector(".var-label").value.trim(),
        value: r.querySelector(".var-val").value.trim()
      })).filter((v) => v.key);
      state.settings = await window.NexoraDB.saveSettings(state.activeCompanyId, { dynamic_variables: vars });
      renderDashboard();
      toast("Dynamic WP & Mail variables saved to DB!");
    });
    $("#dashQuickTestInput").addEventListener("input", () => { $("#dashQuickTestPreview").textContent = resolveVars($("#dashQuickTestInput").value); });

    // Products & Pipelines
    $("#productForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.NexoraDB.createProduct(state.activeCompanyId, {
        name: $("#prodName").value, category: $("#prodCategory").value, price: $("#prodPrice").value, color: $("#prodColor").value, description: $("#prodDesc").value
      });
      e.target.reset();
      toast("Product created!");
      await loadWorkspaceData();
    });
    $("#pipelineForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const stagesList = $("#pipeStagesInput").value.split(",").map((x) => x.trim()).filter(Boolean);
      const pipe = await window.NexoraDB.createPipeline(state.activeCompanyId, {
        name: $("#pipeName").value, product_id: $("#pipeProduct").value || null, stagesList
      });
      state.activePipelineId = pipe.id;
      e.target.reset();
      toast("Pipeline created!");
      await loadWorkspaceData();
    });
    $("#activePipelineSelect").addEventListener("change", (e) => { state.activePipelineId = e.target.value; renderPipelines(); });
    $("#btnGoCreatePipeline").addEventListener("click", () => switchView("products"));
    $("#btnAddStageQuick").addEventListener("click", async () => {
      if (!state.activePipelineId) return;
      const name = prompt("Enter new stage name (e.g. Demo Completed):");
      if (!name || !name.trim()) return;
      await window.NexoraDB.addStage(state.activeCompanyId, state.activePipelineId, name.trim(), "#06b6d4");
      toast("Stage added!");
      await loadWorkspaceData();
    });

    // Lead DB filters & Auto-Assign
    ["#dbSearch", "#dbFilterProduct", "#dbFilterForm", "#dbFilterAssignee"].forEach((s) => $(s).addEventListener("input", renderLeadDB));
    $("#btnAutoAssignAll").addEventListener("click", async () => {
      const unassigned = state.leads.filter((l) => l.assigned_type === "unassigned" || !l.assigned_name || l.assigned_name === "Unassigned");
      if (!unassigned.length) return toast("All leads are already assigned!");
      for (const l of unassigned) {
        const res = await window.NexoraDB.resolveAssignment(state.activeCompanyId, l);
        await window.NexoraDB.updateLead(l.id, { assigned_type: res.assigned_type, assigned_user_id: res.assigned_user_id, assigned_name: res.assigned_name, ai_mode: res.ai_mode });
      }
      toast(`Auto-assigned ${unassigned.length} lead(s)!`);
      await loadWorkspaceData();
    });
    $("#btnExportDynamicCsv").addEventListener("click", () => {
      const leads = visibleLeads();
      const dynKeys = [...new Set(leads.flatMap((l) => Object.keys(l.custom_fields || {})))];
      const headers = ["Name", "Phone", "Email", "Product", "Stage", "Assigned", "Value", ...dynKeys];
      const rows = leads.map((l) => [l.name, l.phone, l.email, getProductName(l.product_id), getStageName(l.stage_id), l.assigned_name, l.deal_value, ...dynKeys.map((k) => (l.custom_fields || {})[k] || "")].map((v) => '"' + String(v || "").replace(/"/g, '""') + '"').join(","));
      const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "nexora-dynamic-leads.csv"; a.click();
      toast("Exported dynamic Lead DB CSV!");
    });

    // Dynamic Form Builder
    $("#btnNewBlankForm").addEventListener("click", () => {
      $("#fbEditorTitle").textContent = "Create New Product Form";
      $("#fbFormId").value = "";
      $("#formBuilderForm").reset();
      state.editingFormFields = [];
      renderFormBuilderFields();
    });
    $("#btnAddFormField").addEventListener("click", () => {
      state.editingFormFields.push({ key: "field_" + (state.editingFormFields.length + 1), label: "New Field", type: "text", placeholder: "Enter value...", options: "", required: false });
      renderFormBuilderFields();
    });
    $("#formBuilderForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = $$("#fbFieldsContainer .field-builder-row").map((row, idx) => {
        const label = row.querySelector(".f-label").value.trim() || `Field ${idx + 1}`;
        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `field_${idx + 1}`;
        return {
          key, label,
          type: row.querySelector(".f-type").value,
          placeholder: row.querySelector(".f-placeholder").value.trim(),
          options: row.querySelector(".f-options").value.trim(),
          required: row.querySelector(".f-req").checked
        };
      });
      await window.NexoraDB.saveForm(state.activeCompanyId, {
        id: $("#fbFormId").value || null,
        name: $("#fbName").value,
        product_id: $("#fbProduct").value || null,
        pipeline_id: $("#fbPipeline").value || null,
        submit_label: $("#fbSubmitLabel").value,
        accent_color: $("#fbColor").value,
        description: $("#fbDesc").value,
        fields
      });
      toast("Dynamic Form published!");
      await loadWorkspaceData();
    });

    // Lead Modal
    $("#btnCloseLeadModal").addEventListener("click", () => $("#leadModalOverlay").classList.remove("open"));
    $("#btnCancelLeadModal").addEventListener("click", () => $("#leadModalOverlay").classList.remove("open"));
    $("#leadPipeline").addEventListener("change", () => populateModalStages());
    $("#leadFormSchema").addEventListener("change", (e) => renderLeadModalCustomFields(e.target.value, {}));
    $("#leadForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("#leadId").value;
      const customFields = {};
      $$("#leadModalCustomFields [data-mc-key]").forEach((el) => { customFields[el.dataset.mcKey] = el.value; });
      const assignVal = $("#leadAssignSelect").value;
      let assignObj = { assigned_type: "auto" };
      if (assignVal === "ai") assignObj = { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai" };
      else if (assignVal.startsWith("emp|")) {
        const [, uid, uname] = assignVal.split("|");
        assignObj = { assigned_type: "employee", assigned_user_id: uid, assigned_name: uname, ai_mode: "hybrid" };
      }

      const payload = {
        name: $("#leadName").value, phone: $("#leadPhone").value, email: $("#leadEmail").value,
        product_id: $("#leadProduct").value || null, pipeline_id: $("#leadPipeline").value || null,
        stage_id: $("#leadStage").value || null, form_id: $("#leadFormSchema").value || null,
        deal_value: Number($("#leadValue").value || 0), priority: $("#leadPriority").value,
        notes: $("#leadNotes").value, custom_fields: customFields, ...assignObj
      };
      if (id) {
        if (payload.assigned_type === "auto") delete payload.assigned_type;
        await window.NexoraDB.updateLead(id, payload);
        toast("Lead updated!");
      } else {
        const { lead } = await window.NexoraDB.createLead(state.activeCompanyId, payload, assignVal === "auto");
        await window.NexoraDB.addActivity(state.activeCompanyId, lead.id, "note", `Lead added & assigned to ${lead.assigned_name}.`, state.user.name);
        toast(`Lead created & assigned to ${lead.assigned_name}!`);
      }
      $("#leadModalOverlay").classList.remove("open");
      await loadWorkspaceData();
    });

    // Drawer
    $("#btnCloseDrawer").addEventListener("click", () => $("#leadDrawerOverlay").classList.remove("open"));
    $("#btnEditDrawerLead").addEventListener("click", () => { const l = state.leads.find((x) => x.id === state.selectedLeadId); if (l) openLeadModal(l); });
    $("#btnDrawerInbox").addEventListener("click", () => { state.inboxLeadId = state.selectedLeadId; $("#leadDrawerOverlay").classList.remove("open"); switchView("inbox"); });
    $("#btnDeleteDrawerLead").addEventListener("click", async () => {
      await window.NexoraDB.deleteLead(state.selectedLeadId);
      $("#leadDrawerOverlay").classList.remove("open");
      toast("Lead deleted");
      await loadWorkspaceData();
    });
    $("#activityForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.NexoraDB.addActivity(state.activeCompanyId, state.selectedLeadId, $("#activityType").value, $("#activityContent").value, state.user.name);
      $("#activityContent").value = "";
      openLeadDrawer(state.selectedLeadId);
      toast("Activity logged");
    });

    // Inbox Send & AI Draft
    $("#btnChannelWp").addEventListener("click", () => { state.inboxChannel = "whatsapp"; renderInbox(); });
    $("#btnChannelMail").addEventListener("click", () => { state.inboxChannel = "email"; renderInbox(); });
    $("#inboxTemplateSelect").addEventListener("change", (e) => {
      const tpl = state.templates.find((t) => t.id === e.target.value);
      const lead = state.leads.find((l) => l.id === state.inboxLeadId);
      if (!tpl) return;
      $("#composerSubject").value = resolveVars(tpl.subject || "", lead);
      $("#composerBody").value = resolveVars(tpl.body || "", lead);
    });
    $("#chatAiModeSelect").addEventListener("change", async (e) => {
      if (!state.inboxLeadId) return;
      await window.NexoraDB.updateLead(state.inboxLeadId, { ai_mode: e.target.value });
      toast("Conversation mode updated");
      await loadWorkspaceData();
    });
    $("#btnAiDraft").addEventListener("click", async () => {
      const lead = state.leads.find((l) => l.id === state.inboxLeadId);
      if (!lead) return;
      const btn = $("#btnAiDraft"); btn.disabled = true; btn.textContent = "🤖 Thinking...";
      try {
        const msgs = await window.NexoraDB.fetchMessages(lead.id);
        const lastIn = [...msgs].reverse().find((m) => m.direction === "inbound");
        const r = await fetch("/api/ai-reply", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyId: state.activeCompanyId, channel: state.inboxChannel,
            lead: { ...lead, product_name: getProductName(lead.product_id), stage_name: getStageName(lead.stage_id) },
            customerMessage: lastIn?.body || "", dynamicVars: buildVariableMap(lead)
          })
        });
        const data = await r.json();
        if (!r.ok || !data.ok) throw new Error(data.error || "AI error");
        $("#composerBody").value = data.reply;
        toast(data.needsHandover ? "Handover Alert: Customer needs human attention!" : "AI personalized draft ready", data.needsHandover ? "error" : "success");
      } catch (err) { toast(err.message, "error"); }
      finally { btn.disabled = false; btn.textContent = "✨ AI Draft"; }
    });
    $("#composerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const lead = state.leads.find((l) => l.id === state.inboxLeadId);
      if (!lead) return;
      const body = resolveVars($("#composerBody").value.trim(), lead);
      const subject = resolveVars($("#composerSubject").value.trim(), lead);
      const btn = $("#btnSendMessage"); btn.disabled = true; btn.textContent = "Sending...";
      try {
        const endpoint = state.inboxChannel === "whatsapp" ? "/api/send-whatsapp" : "/api/send-email";
        const payload = state.inboxChannel === "whatsapp"
          ? { companyId: state.activeCompanyId, to: lead.phone, message: body }
          : { companyId: state.activeCompanyId, to: lead.email, subject, body };
        const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        const data = await r.json();
        if (!r.ok || !data.ok) throw new Error(data.error || "Delivery failed");
        await window.NexoraDB.logMessage(state.activeCompanyId, { lead_id: lead.id, channel: state.inboxChannel, direction: "outbound", recipient: state.inboxChannel === "whatsapp" ? lead.phone : lead.email, subject, body });
        $("#composerBody").value = ""; $("#composerSubject").value = "";
        toast("Message sent!");
        renderInbox();
      } catch (err) { toast(err.message, "error"); }
      finally { btn.disabled = false; btn.textContent = "Send"; }
    });

    // Team & Rules
    $("#employeeForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await window.NexoraDB.createUser(state.activeCompanyId, {
          name: $("#empName").value, email: $("#empEmail").value, password: $("#empPass").value,
          role: $("#empRole").value, department: $("#empDept").value, skills: $("#empSkills").value
        });
        e.target.reset();
        toast("Employee login created!");
        await loadWorkspaceData();
      } catch (err) { toast(err.message, "error"); }
    });
    $("#ruleForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.NexoraDB.createAssignmentRule(state.activeCompanyId, {
        name: $("#ruleName").value, product_id: $("#ruleProduct").value || null, min_deal_value: $("#ruleMinVal").value,
        strategy: $("#ruleStrategy").value, target_user_id: $("#ruleTargetUser").value || null,
        priority_order: $("#ruleOrder").value, source_match: $("#ruleSource").value
      });
      e.target.reset();
      toast("Assignment rule saved!");
      await loadWorkspaceData();
    });

    // Connect Hub & Templates
    $("#connectForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      state.settings = await window.NexoraDB.saveSettings(state.activeCompanyId, {
        wp_phone_id: $("#cWpPhoneId").value.trim(), wp_api_version: $("#cWpVersion").value.trim() || "v26.0",
        wp_verify_token: $("#cWpVerify").value.trim(), wp_access_token: $("#cWpToken").value.trim(),
        mail_provider: $("#cMailProvider").value, mail_from_name: $("#cMailFrom").value.trim(),
        gmail_user: $("#cGmailUser").value.trim(), gmail_app_password: $("#cGmailPass").value.trim(),
        mail_webhook_url: $("#cMailWebhook").value.trim(),
        ai_provider: $("#cAiProvider").value, ai_model: $("#cAiModel").value.trim() || "gemini-4-hydrogen",
        ai_api_key: $("#cAiKey").value.trim(), ai_knowledge_base: $("#cAiKb").value.trim(),
        n8n_webhook_url: $("#cN8nUrl").value.trim()
      });
      toast("All integrations saved dynamically to DB!");
    });
    $("#templateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.NexoraDB.saveTemplate(state.activeCompanyId, {
        channel: $("#tplChannel").value, category: $("#tplCategory").value,
        name: $("#tplName").value, subject: $("#tplSubject").value, body: $("#tplBody").value
      });
      e.target.reset();
      toast("Template saved!");
      await loadWorkspaceData();
    });

    // Support
    $("#ticketForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await window.NexoraDB.createTicket(state.activeCompanyId, {
        customer_name: $("#tktCustomer").value, contact: $("#tktContact").value,
        category: $("#tktCategory").value, priority: $("#tktPriority").value, description: $("#tktDesc").value
      });
      e.target.reset();
      toast("Support ticket created!");
      await loadWorkspaceData();
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    window.NexoraDB.init();
    bindEvents();

    const savedUser = localStorage.getItem(SESSION_KEY);
    if (savedUser) {
      try { await bootAuthenticated(JSON.parse(savedUser)); }
      catch { localStorage.removeItem(SESSION_KEY); }
    }
  });
})();
