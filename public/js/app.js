/**
 * NexusCRM V4.0 — Complete Resilient Multi-Tenant Controller
 */
(function () {
  const SESSION_KEY = "nexus_v4_session";
  const S = {
    user: null, companyId: null, companies: [], users: [], products: [], pipelines: [], stages: [],
    forms: [], rules: [], leads: [], activities: [], settings: null, templates: [], tickets: [], feedbacks: [],
    page: "dashboard", activePipeId: null, pipeFilter: "all", inboxChannel: "whatsapp", inboxLeadId: null,
    selectedLeads: new Set(), fbFields: []
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (str) => String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => ((window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹") + Number(n || 0).toLocaleString("en-IN");
  const baseUrl = () => window.location.origin + window.location.pathname.replace(/index\.html$/, "");
  const initials = (n) => String(n || "NX").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; } };

  const SYS_VARS = [
    { key: "customer_name", label: "Lead Name" }, { key: "product_name", label: "Product" },
    { key: "stage_name", label: "Stage" }, { key: "deal_value", label: "Deal Value" },
    { key: "assigned_to", label: "Assigned To" }, { key: "feedback_link", label: "Feedback Link" }
  ];

  function toast(msg, type = "ok") {
    const el = document.createElement("div"); el.className = "toast " + type; el.textContent = msg;
    $("#toasts").appendChild(el); setTimeout(() => el.remove(), 3500);
  }
  function openModal(html) { $("#modal").innerHTML = html; $("#overlay").classList.add("on"); }
  function closeModal() { $("#overlay").classList.remove("on"); }
  window.closeModal = closeModal;

  const prodName = (id) => S.products.find((p) => p.id === id)?.name || "General";
  const stageName = (id) => S.stages.find((s) => s.id === id)?.name || "New";
  const visibleLeads = () => S.user?.role === "employee" ? S.leads.filter((l) => l.assigned_user_id === S.user.id || l.assigned_type === "ai") : S.leads;

  function getVarMap(lead = null) {
    const map = {};
    (S.settings?.dynamic_variables || []).forEach((v) => { if (v?.key) map[v.key.trim()] = v.value || ""; });
    const l = lead || visibleLeads()[0] || { id: "LEAD-1", name: "Rahul Sharma", deal_value: 500000, assigned_name: "Sales Team" };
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

  function insertAtCursor(el, snippet) {
    if (!el) return;
    const st = el.selectionStart || el.value.length, en = el.selectionEnd || el.value.length;
    el.value = el.value.slice(0, st) + snippet + el.value.slice(en);
    el.focus(); el.selectionStart = el.selectionEnd = st + snippet.length;
    el.dispatchEvent(new Event("input"));
  }

  function renderChips(container, targetInput) {
    if (!container) return;
    const cust = Array.isArray(S.settings?.dynamic_variables) ? S.settings.dynamic_variables : [];
    container.innerHTML =
      SYS_VARS.map((v) => `<button type="button" class="vchip" data-v="{{${v.key}}}" title="${esc(v.label)}">{{${v.key}}}</button>`).join("") +
      cust.map((v) => `<button type="button" class="vchip cust" data-v="{{${esc(v.key)}}}" title="${esc(v.value)}">{{${esc(v.key)}}}</button>`).join("");
    container.querySelectorAll(".vchip").forEach((c) => { c.onclick = () => insertAtCursor(targetInput, c.dataset.v); });
  }

  async function bootUser(user) {
    S.user = user;
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    $("#authWrap").style.display = "none";
    $("#appShell").classList.add("show");
    const isEmp = user.role === "employee";
    $("#navTeam").classList.toggle("hide", isEmp);
    $("#navConnect").classList.toggle("hide", isEmp);
    $("#meAv").textContent = initials(user.name);
    $("#meName").textContent = user.name;
    $("#meRole").textContent = user.role.replace("_", " ").toUpperCase();
    const mode = window.NexoraDB.getMode();
    $("#dbModeBadge").className = "mode-pill " + (mode === "supabase" ? "live" : "demo");
    $("#dbModeBadge").textContent = mode === "supabase" ? "Live Supabase" : "Demo Mode";
    try { S.companies = await window.NexoraDB.fetchCompanies(); } catch { S.companies = []; }
    S.companyId = user.company_id || S.companies[0]?.id || null;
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
      ["tickets", window.NexoraDB.fetchTickets(cid)], ["feedbacks", window.NexoraDB.fetchFeedbacks(cid)]
    ];
    const results = await Promise.allSettled(tasks.map((t) => t[1]));
    let failed = 0;
    results.forEach((res, i) => {
      if (res.status === "fulfilled") S[tasks[i][0]] = res.value;
      else { failed++; console.warn("Failed " + tasks[i][0], res.reason); }
    });
    if (!S.activePipeId || !S.pipelines.some((p) => p.id === S.activePipeId)) S.activePipeId = S.pipelines[0]?.id || null;
    const comp = S.companies.find((c) => c.id === cid);
    $("#compBadge").textContent = comp ? comp.name : "Workspace";
    renderCurrent();
    if (failed > 0) toast(`${failed} table(s) need supabase/schema.sql run.`, "err");
    else if (showToast) toast("Synced with database!");
  }

  function go(page) {
    S.page = page;
    $$(".nav-item").forEach((n) => n.classList.toggle("on", n.dataset.page === page));
    $$(".page").forEach((p) => p.classList.toggle("hide", p.id !== "pg-" + page));
    const titles = { dashboard: "Dashboard", pipeline: "Pipelines", leaddb: "Lead DB", products: "Products & Forms", inbox: "Unified Inbox", team: "Team & AI Rules", support: "Support & CSAT", connect: "Connect & Flows" };
    $("#pageTitle").textContent = titles[page] || "NexusCRM";
    renderCurrent();
  }

  function renderCurrent() {
    if (S.page === "dashboard") renderDash();
    if (S.page === "pipeline") renderPipeline();
    if (S.page === "leaddb") renderLeadDB();
    if (S.page === "products") renderProductsAndForms();
    if (S.page === "inbox") renderInbox();
    if (S.page === "team") renderTeam();
    if (S.page === "support") renderSupport();
    if (S.page === "connect") renderConnect();
  }

  function renderDash() {
    const leads = visibleLeads();
    const totalVal = leads.reduce((a, l) => a + Number(l.deal_value || 0), 0);
    const aiCount = leads.filter((l) => l.assigned_type === "ai").length;
    const empCount = leads.filter((l) => l.assigned_type === "employee").length;
    const avgCsat = S.feedbacks.length ? (S.feedbacks.reduce((a, f) => a + Number(f.rating), 0) / S.feedbacks.length).toFixed(1) + "/5" : "—";

    $("#kpis").innerHTML = [
      { l: "Pipeline Value", v: money(totalVal), d: `${leads.length} total leads`, ic: "fa-chart-pie", c: "#818cf8", bg: "#6366f122" },
      { l: "AI Assigned", v: aiCount, d: "Handled by AI Agent", ic: "fa-robot", c: "#c084fc", bg: "#a855f722" },
      { l: "Team Assigned", v: empCount, d: `${S.products.length} products · ${S.pipelines.length} pipelines`, ic: "fa-users", c: "#34d399", bg: "#34d39922" },
      { l: "CSAT / Support", v: avgCsat, d: `${S.tickets.filter((t) => !["Resolved", "Closed"].includes(t.status)).length} open tickets`, ic: "fa-star", c: "#f59e0b", bg: "#f59e0b22" }
    ].map((k) => `<div class="kpi"><div class="kpi-top"><span class="kpi-lbl">${k.l}</span><span class="kpi-ic" style="background:${k.bg};color:${k.c}"><i class="fas ${k.ic}"></i></span></div><div class="kpi-val">${k.v}</div><div class="kpi-d">${k.d}</div></div>`).join("");

    const set = S.settings || {};
    $("#dashWpStat").textContent = set.wp_phone_id && set.wp_access_token ? "WP: Connected" : "WP: Not Set";
    $("#dashMailStat").textContent = (set.gmail_user && set.gmail_app_password) || set.mail_webhook_url ? "Mail: Connected" : "Mail: Not Set";

    const vars = Array.isArray(set.dynamic_variables) ? set.dynamic_variables : [];
    $("#dashVarsList").innerHTML = vars.map((v, i) => `<div class="var-row"><input class="inp v-k" value="${esc(v.key)}" placeholder="key_name"><input class="inp v-l" value="${esc(v.label || "")}" placeholder="Label"><input class="inp v-v" value="${esc(v.value)}" placeholder="Dynamic value"><button class="btn btn-d btn-sm" data-dv="${i}"><i class="fas fa-times"></i></button></div>`).join("");
    $$("[data-dv]").forEach((b) => { b.onclick = () => { S.settings.dynamic_variables.splice(+b.dataset.dv, 1); renderDash(); }; });
    renderChips($("#dashVarChips"), $("#dashVarTest"));
    $("#dashVarPreview").textContent = resolveVars($("#dashVarTest").value);

    const pStages = S.stages.filter((s) => s.pipeline_id === S.activePipeId);
    const maxCnt = Math.max(...pStages.map((st) => leads.filter((l) => l.stage_id === st.id).length), 1);
    $("#stageBars").innerHTML = pStages.length ? pStages.map((st) => {
      const ds = leads.filter((l) => l.stage_id === st.id), sum = ds.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<div class="sb"><span class="sb-name">${esc(st.name)}</span><div class="sb-track"><div class="sb-fill" style="width:${Math.max((ds.length / maxCnt) * 100, 16)}%;background:linear-gradient(90deg,${st.color || "#6366f1"},${st.color || "#a855f7"}88)">${money(sum)}</div></div><span class="sb-count">${ds.length}</span></div>`;
    }).join("") : '<div class="empty">No stages yet.</div>';

    $("#actList").innerHTML = S.activities.length ? S.activities.slice(0, 12).map((a) => `<div class="act"><div class="act-ic" style="background:#6366f122;color:#a5b4fc"><i class="fas ${a.type === "whatsapp" ? "fa-comment" : a.type === "email" ? "fa-envelope" : "fa-bolt"}"></i></div><div class="act-body"><div class="act-txt">${esc(a.content)}</div><div class="act-time">${esc(a.created_by || "System")} · ${fmtTime(a.created_at)}</div></div></div>`).join("") : '<div class="empty">No recent activity.</div>';
  }

  function renderPipeline() {
    const sel = $("#pipeSelect");
    sel.innerHTML = S.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(prodName(p.product_id))})</option>`).join("");
    if (S.activePipeId) sel.value = S.activePipeId;

    $("#pipeTools").innerHTML = ["all", "Urgent", "High", "Medium", "Low"].map((f) => `<div class="chip ${S.pipeFilter === f ? "on" : ""}" data-pf="${f}">${f === "all" ? "All Priorities" : f}</div>`).join("");
    $$("[data-pf]").forEach((c) => { c.onclick = () => { S.pipeFilter = c.dataset.pf; renderPipeline(); }; });

    const q = ($("#globalSearch").value || "").toLowerCase().trim();
    const pStages = S.stages.filter((s) => s.pipeline_id === S.activePipeId);
    const pLeads = visibleLeads().filter((l) => l.pipeline_id === S.activePipeId && (S.pipeFilter === "all" || l.priority === S.pipeFilter) && (!q || [l.name, l.phone, l.email, prodName(l.product_id)].some((x) => String(x || "").toLowerCase().includes(q))));

    if (!pStages.length) { $("#kanban").innerHTML = '<div class="empty" style="width:100%">No pipeline stages found. Click "+ New Pipeline".</div>'; return; }

    $("#kanban").innerHTML = pStages.map((st) => {
      const ds = pLeads.filter((l) => l.stage_id === st.id), sum = ds.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<div class="kcol" data-stage="${st.id}">
        <div class="kcol-h"><span class="st"><span class="dot" style="background:${st.color || "#6366f1"}"></span>${esc(st.name)}</span><span class="num">${ds.length}</span></div>
        <div class="kcol-sum">${money(sum)} total</div>
        ${ds.map((l) => `<div class="kcard" draggable="true" data-id="${l.id}">
          <div class="kc-top"><div><div class="kc-title" data-open-lead="${l.id}">${esc(l.name)}</div><div class="kc-co"><i class="fas fa-box"></i> ${esc(prodName(l.product_id))}</div></div><span class="prio p-${esc(l.priority).toLowerCase()}">${esc(l.priority)}</span></div>
          <div class="kc-amt">${money(l.deal_value)}</div>
          <div class="kc-foot">
            <div class="kc-person"><div class="kc-av">${l.assigned_type === "ai" ? "AI" : initials(l.assigned_name)}</div><span class="kc-name">${esc(l.assigned_name)}</span></div>
            <div class="kc-actions">
              <button class="ic-btn wa" title="WhatsApp" data-qmsg="whatsapp|${l.id}"><i class="fab fa-whatsapp"></i></button>
              <button class="ic-btn em" title="Email" data-qmsg="email|${l.id}"><i class="fas fa-envelope"></i></button>
            </div>
          </div>
        </div>`).join("")}
      </div>`;
    }).join("");

    let dragId = null;
    $$(".kcard").forEach((c) => {
      c.ondragstart = (e) => { dragId = c.dataset.id; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; };
      c.ondragend = () => { c.classList.remove("dragging"); dragId = null; };
    });
    $$(".kcol").forEach((col) => {
      col.ondragover = (e) => { e.preventDefault(); col.classList.add("drag-over"); };
      col.ondragleave = () => col.classList.remove("drag-over");
      col.ondrop = async (e) => {
        e.preventDefault(); col.classList.remove("drag-over");
        const l = S.leads.find((x) => x.id === dragId);
        if (!l || l.stage_id === col.dataset.stage) return;
        const oldN = stageName(l.stage_id), newN = stageName(col.dataset.stage);
        l.stage_id = col.dataset.stage; renderPipeline();
        try {
          await window.NexoraDB.updateLead(l.id, { stage_id: col.dataset.stage });
          await window.NexoraDB.addActivity(S.companyId, l.id, "stage", `Moved ${l.name}: "${oldN}" → "${newN}"`, S.user.name);
          toast(`Moved ${l.name} → ${newN}`);
        } catch (err) { toast(err.message, "err"); loadAll(); }
      };
    });
    $$("[data-open-lead]").forEach((el) => { el.onclick = () => openLeadDetails(el.dataset.openLead); });
    $$("[data-qmsg]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [ch, id] = b.dataset.qmsg.split("|"); openQuickMsgModal(ch, id); }; });
  }

  function renderLeadDB() {
    const fp = $("#dbFilterProd"), ff = $("#dbFilterForm"), fa = $("#dbFilterAssign");
    const pv = fp.value, fv = ff.value, av = fa.value;
    fp.innerHTML = '<option value="">All Products</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    ff.innerHTML = '<option value="">All Forms (Auto Columns)</option>' + S.forms.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("");
    fa.innerHTML = '<option value="">All Assignees</option><option value="ai">🤖 AI Agent</option>' + S.users.map((u) => `<option value="${u.id}">👤 ${esc(u.name)}</option>`).join("");
    fp.value = pv; ff.value = fv; fa.value = av;

    const q = ($("#globalSearch").value || "").toLowerCase().trim();
    const list = visibleLeads().filter((l) => (!fp.value || l.product_id === fp.value) && (!ff.value || l.form_id === ff.value) && (!fa.value || (fa.value === "ai" ? l.assigned_type === "ai" : l.assigned_user_id === fa.value)) && (!q || [l.name, l.phone, l.email, l.source, l.assigned_name, JSON.stringify(l.custom_fields || {})].some((x) => String(x || "").toLowerCase().includes(q))));
    $("#leadDbCount").textContent = `Showing ${list.length} of ${visibleLeads().length} leads · Cyan columns auto-generated from Form Builder fields.`;

    const targetForms = ff.value ? S.forms.filter((f) => f.id === ff.value) : S.forms;
    const dynCols = [], seen = new Set();
    targetForms.forEach((f) => (f.fields || []).forEach((fld) => { if (fld.key && !seen.has(fld.key)) { seen.add(fld.key); dynCols.push(fld); } }));

    $("#leadDbHead").innerHTML = `<tr><th><input type="checkbox" id="chkAllLeads"></th><th>Lead</th><th>Product / Stage</th><th>Assigned</th><th>Value</th>${dynCols.map((c) => `<th class="dyn">${esc(c.label)}</th>`).join("")}<th>Actions</th></tr>`;
    $("#leadDbBody").innerHTML = list.length ? list.map((l) => {
      const cf = l.custom_fields || {};
      return `<tr>
        <td><input type="checkbox" class="lchk" data-lid="${l.id}" ${S.selectedLeads.has(l.id) ? "checked" : ""}></td>
        <td><div class="c-person"><div class="c-av">${initials(l.name)}</div><div><div class="c-name" data-open-lead="${l.id}">${esc(l.name)}</div><div class="c-mail">${esc(l.phone || "")} ${l.email ? "· " + esc(l.email) : ""}</div></div></div></td>
        <td><div>${esc(prodName(l.product_id))}</div><div style="font-size:11px;color:#64748b">${esc(stageName(l.stage_id))}</div></td>
        <td><span class="tbl-badge ${l.assigned_type === "ai" ? "b-ai" : "b-act"}">${l.assigned_type === "ai" ? "🤖 AI Agent" : "👤 " + esc(l.assigned_name)}</span></td>
        <td style="font-weight:700">${money(l.deal_value)}</td>
        ${dynCols.map((c) => `<td>${esc(cf[c.key] || "—")}</td>`).join("")}
        <td><div style="display:flex;gap:4px"><button class="ic-btn wa" data-qmsg="whatsapp|${l.id}"><i class="fab fa-whatsapp"></i></button><button class="ic-btn em" data-qmsg="email|${l.id}"><i class="fas fa-envelope"></i></button><button class="ic-btn" data-open-lead="${l.id}"><i class="fas fa-eye"></i></button></div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="${6 + dynCols.length}" class="empty">No leads found.</td></tr>`;

    const chkAll = $("#chkAllLeads");
    if (chkAll) chkAll.onchange = () => { chkAll.checked ? list.forEach((l) => S.selectedLeads.add(l.id)) : list.forEach((l) => S.selectedLeads.delete(l.id)); renderLeadDB(); };
    $$(".lchk").forEach((c) => { c.onchange = () => { c.checked ? S.selectedLeads.add(c.dataset.lid) : S.selectedLeads.delete(c.dataset.lid); }; });
    $$("#leadDbBody [data-open-lead]").forEach((el) => { el.onclick = () => openLeadDetails(el.dataset.openLead); });
    $$("#leadDbBody [data-qmsg]").forEach((b) => { b.onclick = () => { const [ch, id] = b.dataset.qmsg.split("|"); openQuickMsgModal(ch, id); }; });
  }

  function renderProductsAndForms() {
    $("#productsGrid").innerHTML = S.products.length ? S.products.map((p) => {
      const pc = S.pipelines.filter((x) => x.product_id === p.id).length, fc = S.forms.filter((x) => x.product_id === p.id).length;
      return `<div class="card" style="padding:16px;border-top:3px solid ${p.color || "#6366f1"}"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><strong style="font-size:15px">${esc(p.name)}</strong><div style="font-size:11.5px;color:#64748b;margin-top:2px">${esc(p.category)} · ${money(p.price)}</div></div><button class="btn btn-d btn-sm" data-del-prod="${p.id}"><i class="fas fa-trash"></i></button></div><p style="font-size:12px;color:#94a3b8;margin:10px 0">${esc(p.description || "No description")}</p><div style="display:flex;gap:6px"><span class="tbl-badge b-new">${pc} Pipeline(s)</span><span class="tbl-badge b-ai">${fc} Form(s)</span></div></div>`;
    }).join("") : '<div class="empty">No products yet.</div>';
    $$("[data-del-prod]").forEach((b) => { b.onclick = async () => { await window.NexoraDB.deleteProduct(b.dataset.delProd); toast("Product deleted"); await loadAll(); }; });

    $("#fbProd").innerHTML = '<option value="">Select Product</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#fbPipe").innerHTML = '<option value="">Select Pipeline</option>' + S.pipelines.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    renderFbFields();

    $("#formsList").innerHTML = S.forms.length ? S.forms.map((f) => {
      const url = `${baseUrl()}form.html?form_id=${encodeURIComponent(f.id)}`;
      return `<div style="padding:13px;background:#0a0f1a;border:1px solid rgba(255,255,255,.06);border-radius:12px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px"><div><strong>${esc(f.name)}</strong><div style="font-size:11px;color:#64748b;margin-top:2px">${esc(prodName(f.product_id))} · ${(f.fields || []).length} fields · ${f.submissions_count || 0} leads</div></div><div style="display:flex;gap:5px"><button class="btn btn-g btn-sm" data-ef="${f.id}">Edit</button><button class="btn btn-d btn-sm" data-df="${f.id}"><i class="fas fa-trash"></i></button></div></div><div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><a class="btn btn-p btn-sm" href="${url}" target="_blank">Open Form ↗</a><button class="btn btn-g btn-sm" data-cpurl="${url}">Copy Link</button><button class="btn btn-g btn-sm" data-cpif="${url}">Copy iFrame</button></div></div>`;
    }).join("") : '<div class="empty">No forms published yet.</div>';

    $$("[data-ef]").forEach((b) => { b.onclick = () => { const f = S.forms.find((x) => x.id === b.dataset.ef); if (!f) return; $("#fbTitle").textContent = "Editing: " + f.name; $("#fbId").value = f.id; $("#fbName").value = f.name; $("#fbProd").value = f.product_id || ""; $("#fbPipe").value = f.pipeline_id || ""; $("#fbDesc").value = f.description || ""; S.fbFields = JSON.parse(JSON.stringify(f.fields || [])); renderFbFields(); }; });
    $$("[data-df]").forEach((b) => { b.onclick = async () => { await window.NexoraDB.deleteForm(b.dataset.df); toast("Form deleted"); await loadAll(); }; });
    $$("[data-cpurl]").forEach((b) => { b.onclick = () => { navigator.clipboard.writeText(b.dataset.cpurl); toast("Form URL copied!"); }; });
    $$("[data-cpif]").forEach((b) => { b.onclick = () => { navigator.clipboard.writeText(`<iframe src="${b.dataset.cpif}" width="100%" height="600" frameborder="0"></iframe>`); toast("iFrame code copied!"); }; });
  }

  function renderFbFields() {
    const wrap = $("#fbFieldsWrap");
    if (!S.fbFields.length) { wrap.innerHTML = '<div class="empty" style="padding:12px">Click "+ Add Field" to add product-specific placeholders.</div>'; return; }
    wrap.innerHTML = S.fbFields.map((fld, i) => `<div class="fb-row"><input class="inp fl-lbl" value="${esc(fld.label)}" placeholder="Label"><select class="sel fl-typ">${["text", "number", "select", "date", "textarea"].map((t) => `<option ${fld.type === t ? "selected" : ""}>${t}</option>`).join("")}</select><input class="inp fl-ph" value="${esc(fld.placeholder || "")}" placeholder="Placeholder…"><input class="inp fl-opt" value="${esc(fld.options || "")}" placeholder="Options (a, b, c)"><label style="font-size:11px;display:flex;gap:4px;align-items:center"><input type="checkbox" class="fl-req" ${fld.required ? "checked" : ""}> Req</label><button type="button" class="btn btn-d btn-sm" data-rmf="${i}">✕</button></div>`).join("");
    $$("[data-rmf]").forEach((b) => { b.onclick = () => { S.fbFields.splice(+b.dataset.rmf, 1); renderFbFields(); }; });
  }

  async function renderInbox() {
    const leads = visibleLeads();
    if (!S.inboxLeadId && leads.length) S.inboxLeadId = leads[0].id;
    $$("#inbTabs .inb-tab").forEach((t) => { t.classList.toggle("on", t.dataset.ch === S.inboxChannel); t.onclick = () => { S.inboxChannel = t.dataset.ch; renderInbox(); }; });
    $("#convList").innerHTML = leads.map((l) => `<div class="conv ${l.id === S.inboxLeadId ? "on" : ""}" data-inb="${l.id}"><div class="conv-ic ${S.inboxChannel === "whatsapp" ? "wa" : "em"}"><i class="${S.inboxChannel === "whatsapp" ? "fab fa-whatsapp" : "fas fa-envelope"}"></i></div><div class="conv-body"><div class="conv-name">${esc(l.name)}</div><div class="conv-msg">${esc(prodName(l.product_id))} · ${esc(l.phone || l.email || "")}</div></div></div>`).join("") || '<div class="empty">No leads yet.</div>';
    $$("[data-inb]").forEach((el) => { el.onclick = () => { S.inboxLeadId = el.dataset.inb; renderInbox(); }; });
    const lead = leads.find((l) => l.id === S.inboxLeadId); if (!lead) return;
    $("#chatName").textContent = lead.name;
    $("#chatSub").textContent = `${lead.phone || "No phone"} · ${lead.email || "No email"} · ${prodName(lead.product_id)}`;
    $("#chatAiMode").value = lead.ai_mode || "hybrid";
    $("#chatSubject").style.display = S.inboxChannel === "email" ? "block" : "none";
    $("#chatTplSelect").innerHTML = '<option value="">Load Template…</option>' + S.templates.filter((t) => t.channel === S.inboxChannel).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
    renderChips($("#chatVarChips"), $("#chatInput"));
    const msgs = await window.NexoraDB.fetchMessages(lead.id).catch(() => []);
    $("#chatBody").innerHTML = msgs.length ? msgs.map((m) => `<div class="bubble ${m.direction === "inbound" ? "in" : "out"} ${m.channel === "whatsapp" ? "wa" : ""}">${m.subject ? `<div style="font-weight:700;font-size:11.5px;margin-bottom:3px">${esc(m.subject)}</div>` : ""}${esc(m.body)}<span class="bt">${m.channel.toUpperCase()}${m.is_ai ? " · 🤖 AI" : ""} · ${fmtTime(m.created_at)}</span></div>`).join("") : '<div class="empty">No messages yet. Pick a template or click AI Draft.</div>';
    $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
  }

  function renderTeam() {
    const isSuper = S.user?.role === "super_admin";
    $("#superAdminCard").style.display = isSuper ? "block" : "none";
    if (isSuper) {
      $("#companiesGrid").innerHTML = S.companies.map((c) => `<div style="padding:13px;background:#0a0f1a;border:1px solid ${c.id === S.companyId ? "#6366f1" : "rgba(255,255,255,.06)"};border-radius:12px"><strong>${esc(c.name)}</strong><div style="font-size:11px;color:#64748b;margin:3px 0 10px">${esc(c.industry)} · ${esc(c.plan)}</div><button class="btn ${c.id === S.companyId ? "btn-g" : "btn-p"} btn-sm" data-swcomp="${c.id}">${c.id === S.companyId ? "Active" : "Switch →"}</button></div>`).join("");
      $$("[data-swcomp]").forEach((b) => { b.onclick = async () => { S.companyId = b.dataset.swcomp; S.activePipeId = null; await loadAll(true); }; });
    }
    $("#rProd").innerHTML = '<option value="">Any Product</option>' + S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    $("#rTarget").innerHTML = '<option value="">Auto / None</option>' + S.users.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join("");
    $("#empList").innerHTML = S.users.map((u) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px;background:#0a0f1a;border-radius:10px;margin-bottom:8px"><div><strong>${esc(u.name)}</strong> <span class="tbl-badge b-new">${esc(u.role)}</span><div style="font-size:11px;color:#64748b">${esc(u.email)} · ${esc(u.skills || u.department)}</div></div>${u.id !== S.user.id ? `<button class="btn btn-d btn-sm" data-du="${u.id}">✕</button>` : ""}</div>`).join("") || '<div class="empty">No employees.</div>';
    $$("[data-du]").forEach((b) => { b.onclick = async () => { await window.NexoraDB.deleteUser(b.dataset.du); toast("Employee deleted"); await loadAll(); }; });
    $("#rulesList").innerHTML = S.rules.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px;background:#0a0f1a;border-radius:10px;margin-bottom:8px"><div><span class="tbl-badge b-ai">#${r.priority_order}</span> <strong>${esc(r.name)}</strong><div style="font-size:11px;color:#64748b;margin-top:2px">${r.product_id ? esc(prodName(r.product_id)) : "Any Product"} · Min ${money(r.min_deal_value)} → <b>${esc(r.strategy)}</b></div></div><button class="btn btn-d btn-sm" data-dr="${r.id}">✕</button></div>`).join("") || '<div class="empty">No routing rules yet.</div>';
    $$("[data-dr]").forEach((b) => { b.onclick = async () => { await window.NexoraDB.deleteAssignmentRule(b.dataset.dr); toast("Rule deleted"); await loadAll(); }; });
  }

  function renderSupport() {
    $("#ticketsBody").innerHTML = S.tickets.map((t) => `<tr><td><b>${esc(t.ticket_code)}</b></td><td><b>${esc(t.customer_name)}</b><div style="font-size:11px;color:#64748b">${esc(t.contact)}</div></td><td>${esc(t.category)}</td><td>${esc(t.description)}</td><td><span class="prio p-${esc(t.priority).toLowerCase()}">${esc(t.priority)}</span></td><td><select class="sel tkt-st" data-tid="${t.id}" style="width:auto;padding:4px 8px">${["Open", "Assigned", "In Progress", "Waiting", "Resolved", "Closed"].map((st) => `<option ${t.status === st ? "selected" : ""}>${st}</option>`).join("")}</select></td><td><button class="btn btn-g btn-sm" data-csat="${t.id}" data-cn="${esc(t.customer_name)}">Copy CSAT</button></td></tr>`).join("") || '<tr><td colspan="7" class="empty">No tickets logged.</td></tr>';
    $$(".tkt-st").forEach((s) => { s.onchange = async () => { await window.NexoraDB.updateTicket(s.dataset.tid, { status: s.value }); toast("Ticket updated"); await loadAll(); }; });
    $$("[data-csat]").forEach((b) => { b.onclick = () => { navigator.clipboard.writeText(`${baseUrl()}feedback.html?company_id=${encodeURIComponent(S.companyId)}&ticket_id=${encodeURIComponent(b.dataset.csat)}&name=${encodeURIComponent(b.dataset.cn)}`); toast("CSAT Link copied!"); }; });
    $("#csatList").innerHTML = S.feedbacks.map((f) => `<div style="padding:10px;background:#0a0f1a;border-radius:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between"><strong>${esc(f.customer_name)}</strong><span class="stars">${"★".repeat(f.rating)}${"☆".repeat(5 - f.rating)}</span></div><div style="font-size:12px;color:#94a3b8;margin-top:4px">${esc(f.comment)}</div></div>`).join("") || '<div class="empty">No feedbacks yet.</div>';
  }

  function renderConnect() {
    const s = S.settings || {};
    $("#cWpPhone").value = s.wp_phone_id || ""; $("#cWpVer").value = s.wp_api_version || "v26.0";
    $("#cWpVerify").value = s.wp_verify_token || "nexora_verify_123"; $("#cWpToken").value = s.wp_access_token || "";
    $("#cWpCallback").textContent = `${window.location.origin}/api/whatsapp-webhook?company_id=${S.companyId || ""}`;
    $("#cMailProv").value = s.mail_provider || "gmail_smtp"; $("#cMailFrom").value = s.mail_from_name || "";
    $("#cGmailUser").value = s.gmail_user || ""; $("#cGmailPass").value = s.gmail_app_password || ""; $("#cMailHook").value = s.mail_webhook_url || "";
    $("#cAiProv").value = s.ai_provider || "gemini"; $("#cAiModel").value = s.ai_model || "gemini-4-hydrogen";
    $("#cAiKey").value = s.ai_api_key || ""; $("#cAiKb").value = s.ai_knowledge_base || ""; $("#cN8nUrl").value = s.n8n_webhook_url || "";
    renderChips($("#tplVarChips"), $("#tBody"));
    $("#tplList").innerHTML = S.templates.map((t) => `<div style="padding:10px;background:#0a0f1a;border-radius:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between"><div><span class="tbl-badge b-new">${t.channel.toUpperCase()}</span> <b>${esc(t.name)}</b></div><button class="btn btn-d btn-sm" data-dt="${t.id}">✕</button></div><div style="font-size:12px;color:#94a3b8;margin-top:5px;white-space:pre-wrap">${esc(t.body)}</div></div>`).join("") || '<div class="empty">No templates saved.</div>';
    $$("[data-dt]").forEach((b) => { b.onclick = async () => { await window.NexoraDB.deleteTemplate(b.dataset.dt); toast("Template deleted"); await loadAll(); }; });
  }

  async function dispatchMessage(channel, lead, rawBody, rawSubject = "") {
    const body = resolveVars(rawBody, lead), subject = resolveVars(rawSubject, lead);
    const endpoint = channel === "whatsapp" ? "/api/send-whatsapp" : "/api/send-email";
    const payload = channel === "whatsapp"
      ? { companyId: S.companyId, to: lead.phone, message: body }
      : { companyId: S.companyId, to: lead.email, subject: subject || `Follow-up from ${S.settings?.ai_business_name || "NexusCRM"}`, body };
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) {
      const cleanPhone = String(lead.phone || "").replace(/[^0-9]/g, "");
      if (channel === "whatsapp" && cleanPhone) window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`, "_blank");
      else if (channel === "email" && lead.email) window.open(`mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_blank");
      if (lead.id) {
        await window.NexoraDB.logMessage(S.companyId, { lead_id: lead.id, channel, direction: "outbound", recipient: channel === "whatsapp" ? lead.phone : lead.email, subject, body, status: "opened_client" });
        await window.NexoraDB.addActivity(S.companyId, lead.id, channel, `${channel.toUpperCase()} opened/logged for ${lead.name}`, S.user.name);
      }
      toast(`${data.error || "API key not set"} — Opened direct ${channel} app!`, "err");
      return;
    }
    if (lead.id) {
      await window.NexoraDB.logMessage(S.companyId, { lead_id: lead.id, channel, direction: "outbound", recipient: channel === "whatsapp" ? lead.phone : lead.email, subject, body, status: "sent" });
      await window.NexoraDB.addActivity(S.companyId, lead.id, channel, `Sent ${channel} to ${lead.name}`, S.user.name);
    }
    toast(`${channel === "whatsapp" ? "WhatsApp" : "Email"} sent via API!`);
  }

  function openAddEditLeadModal(lead = null) {
    const pid = lead?.pipeline_id || S.activePipeId || S.pipelines[0]?.id || "";
    const pStages = S.stages.filter((s) => s.pipeline_id === pid);
    openModal(`
      <h3><i class="fas fa-user-plus" style="color:#a855f7"></i> ${lead ? "Edit Lead" : "Add New Lead"}</h3>
      <p>Select a Form Schema to auto-load its dynamic custom fields &amp; placeholders.</p>
      <form id="mLeadForm">
        <label>Full Name *</label><input id="mlName" required value="${esc(lead?.name || "")}">
        <div class="fgrid">
          <div class="ff"><label>Phone / WhatsApp</label><input id="mlPhone" value="${esc(lead?.phone || "")}" placeholder="+919876543210"></div>
          <div class="ff"><label>Email</label><input id="mlEmail" type="email" value="${esc(lead?.email || "")}"></div>
          <div class="ff"><label>Product</label><select id="mlProd">${S.products.map((p) => `<option value="${p.id}" ${lead?.product_id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
          <div class="ff"><label>Pipeline</label><select id="mlPipe">${S.pipelines.map((p) => `<option value="${p.id}" ${pid === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
          <div class="ff"><label>Stage</label><select id="mlStage">${pStages.map((s) => `<option value="${s.id}" ${lead?.stage_id === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>
          <div class="ff"><label>Form Fields Schema</label><select id="mlForm"><option value="">None</option>${S.forms.map((f) => `<option value="${f.id}" ${lead?.form_id === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></div>
          <div class="ff"><label>Deal Value (₹)</label><input id="mlVal" type="number" value="${lead?.deal_value || ""}"></div>
          <div class="ff"><label>Priority</label><select id="mlPrio">${["Low", "Medium", "High", "Urgent"].map((p) => `<option ${(lead?.priority || "Medium") === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
        </div>
        <label>Assignment</label>
        <select id="mlAssign">
          <option value="auto">⚡ Auto-Assign (Dynamic Rules)</option>
          <option value="ai" ${lead?.assigned_type === "ai" ? "selected" : ""}>🤖 AI Agent</option>
          ${S.users.map((u) => `<option value="emp|${u.id}|${esc(u.name)}" ${lead?.assigned_user_id === u.id ? "selected" : ""}>👤 ${esc(u.name)}</option>`).join("")}
        </select>
        <div id="mlCustomWrap"></div>
        <label>Notes</label><textarea id="mlNotes">${esc(lead?.notes || "")}</textarea>
        <div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Save Lead</button></div>
      </form>
    `);
    const renderDyn = (fid, cf = {}) => {
      const f = S.forms.find((x) => x.id === fid), w = $("#mlCustomWrap");
      if (!f || !(f.fields || []).length) { w.innerHTML = ""; return; }
      w.innerHTML = f.fields.map((fld) => {
        const val = cf[fld.key] || "";
        if (fld.type === "select") {
          const opts = String(fld.options || "").split(",").map((o) => o.trim()).filter(Boolean);
          return `<label>${esc(fld.label)}</label><select data-mlc="${fld.key}"><option value="">${esc(fld.placeholder || "Select…")}</option>${opts.map((o) => `<option ${val === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
        }
        return `<label>${esc(fld.label)}</label><input type="${fld.type || "text"}" data-mlc="${fld.key}" value="${esc(val)}" placeholder="${esc(fld.placeholder || "")}">`;
      }).join("");
    };
    renderDyn($("#mlForm").value, lead?.custom_fields || {});
    $("#mlForm").onchange = (e) => renderDyn(e.target.value, lead?.custom_fields || {});
    $("#mlPipe").onchange = (e) => { $("#mlStage").innerHTML = S.stages.filter((s) => s.pipeline_id === e.target.value).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join(""); };
    $("#mLeadForm").onsubmit = async (e) => {
      e.preventDefault();
      const cf = {}; $$("[data-mlc]").forEach((el) => { cf[el.dataset.mlc] = el.value; });
      const av = $("#mlAssign").value;
      let assign = { assigned_type: "auto" };
      if (av === "ai") assign = { assigned_type: "ai", assigned_user_id: null, assigned_name: "AI Agent", ai_mode: "ai" };
      else if (av.startsWith("emp|")) { const [, uid, un] = av.split("|"); assign = { assigned_type: "employee", assigned_user_id: uid, assigned_name: un, ai_mode: "hybrid" }; }
      const payload = { name: $("#mlName").value, phone: $("#mlPhone").value, email: $("#mlEmail").value, product_id: $("#mlProd").value || null, pipeline_id: $("#mlPipe").value || null, stage_id: $("#mlStage").value || null, form_id: $("#mlForm").value || null, deal_value: Number($("#mlVal").value || 0), priority: $("#mlPrio").value, notes: $("#mlNotes").value, custom_fields: cf, ...assign };
      try {
        if (lead) { if (payload.assigned_type === "auto") delete payload.assigned_type; await window.NexoraDB.updateLead(lead.id, payload); toast("Lead updated!"); }
        else { const { lead: cr } = await window.NexoraDB.createLead(S.companyId, payload, av === "auto"); await window.NexoraDB.addActivity(S.companyId, cr.id, "note", `Added lead ${cr.name} → ${cr.assigned_name}`, S.user.name); toast(`Lead created & assigned to ${cr.assigned_name}!`); }
        closeModal(); await loadAll();
      } catch (err) { toast(err.message, "err"); }
    };
  }

  function openLeadDetails(leadId) {
    const l = S.leads.find((x) => x.id === leadId); if (!l) return;
    const cf = l.custom_fields || {}, cfKeys = Object.keys(cf);
    openModal(`
      <h3>${esc(l.name)} <span class="prio p-${esc(l.priority).toLowerCase()}">${esc(l.priority)}</span></h3>
      <p>${esc(prodName(l.product_id))} · ${esc(stageName(l.stage_id))} · ${money(l.deal_value)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#0a0f1a;padding:12px;border-radius:12px;font-size:12.5px;margin-bottom:12px">
        <div><span style="color:#64748b;display:block;font-size:10.5px">Phone</span>${esc(l.phone || "-")}</div>
        <div><span style="color:#64748b;display:block;font-size:10.5px">Email</span>${esc(l.email || "-")}</div>
        <div><span style="color:#64748b;display:block;font-size:10.5px">Assigned To</span>${esc(l.assigned_name)}</div>
        <div><span style="color:#64748b;display:block;font-size:10.5px">Source</span>${esc(l.source)}</div>
      </div>
      ${cfKeys.length ? `<div style="background:#6366f114;border:1px solid #6366f133;padding:11px;border-radius:12px;margin-bottom:12px"><div style="font-size:11px;font-weight:700;color:#a5b4fc;margin-bottom:6px">DYNAMIC FORM ANSWERS</div>${cfKeys.map((k) => `<div style="font-size:12.5px;margin-bottom:3px"><b style="color:#cbd5e1">${esc(k)}:</b> ${esc(cf[k])}</div>`).join("")}</div>` : ""}
      <div style="font-size:12.5px;color:#94a3b8;margin-bottom:14px">${esc(l.notes || "No notes.")}</div>
      <div class="modal-ft" style="justify-content:space-between">
        <button class="btn btn-d btn-sm" id="btnDelLeadModal">Delete</button>
        <div style="display:flex;gap:8px"><button class="btn btn-g btn-sm" id="btnChatLeadModal">Open Inbox</button><button class="btn btn-p btn-sm" id="btnEditLeadModal">Edit Lead</button></div>
      </div>
    `);
    $("#btnEditLeadModal").onclick = () => openAddEditLeadModal(l);
    $("#btnChatLeadModal").onclick = () => { S.inboxLeadId = l.id; closeModal(); go("inbox"); };
    $("#btnDelLeadModal").onclick = async () => { await window.NexoraDB.deleteLead(l.id); closeModal(); toast("Lead deleted"); await loadAll(); };
  }

  function openQuickMsgModal(channel, leadId) {
    const l = S.leads.find((x) => x.id === leadId), isWA = channel === "whatsapp";
    openModal(`
      <h3><i class="${isWA ? "fab fa-whatsapp" : "fas fa-envelope"}" style="color:${isWA ? "#25d366" : "#ea4335"}"></i> ${isWA ? "WhatsApp" : "Email"} · ${esc(l ? l.name : "Quick Send")}</h3>
      <p>${l ? esc(isWA ? l.phone : l.email) : "Send a message with dynamic {{variables}}."}</p>
      ${!l ? `<label>${isWA ? "Phone (with country code)" : "Recipient Email"}</label><input id="qmTo" placeholder="${isWA ? "+919876543210" : "name@company.com"}">` : ""}
      ${!isWA ? `<label>Subject</label><input id="qmSubj" value="Regarding {{product_name}} — {{company_name}}">` : ""}
      <div class="var-chips" id="qmChips"></div>
      <label>Message</label><textarea id="qmBody" placeholder="Hi {{customer_name}}, …"></textarea>
      <div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn ${isWA ? "btn-wa" : "btn-em"}" id="qmSend">Send ${isWA ? "WhatsApp" : "Email"}</button></div>
    `);
    renderChips($("#qmChips"), $("#qmBody"));
    $("#qmSend").onclick = async () => {
      const target = l || { id: null, name: "Customer", phone: $("#qmTo")?.value || "", email: $("#qmTo")?.value || "" };
      const body = $("#qmBody").value.trim(); if (!body) return toast("Write a message first", "err");
      await dispatchMessage(channel, target, body, $("#qmSubj")?.value || "");
      closeModal(); if (S.page === "inbox") renderInbox();
    };
  }

  function bindEvents() {
    $("#overlay").onclick = (e) => { if (e.target.id === "overlay") closeModal(); };
    $$("[data-ql]").forEach((b) => { b.onclick = () => { const [e, p] = b.dataset.ql.split("|"); $("#loginEmail").value = e; $("#loginPass").value = p; }; });
    $("#loginForm").onsubmit = async (e) => { e.preventDefault(); try { const u = await window.NexoraDB.login($("#loginEmail").value, $("#loginPass").value); toast(`Welcome, ${u.name}!`); await bootUser(u); } catch (err) { toast(err.message, "err"); } };
    $("#btnLogout").onclick = () => { localStorage.removeItem(SESSION_KEY); location.reload(); };

    $$(".nav-item").forEach((n) => { n.onclick = () => go(n.dataset.page); });
    document.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) go(g.dataset.goto); });
    $("#btnSync").onclick = () => loadAll(true);
    $("#btnAddLead").onclick = () => openAddEditLeadModal(null);
    $("#btnTopWA").onclick = () => openQuickMsgModal("whatsapp", null);
    $("#btnTopEM").onclick = () => openQuickMsgModal("email", null);
    $("#globalSearch").oninput = () => { if (S.page === "pipeline") renderPipeline(); if (S.page === "leaddb") renderLeadDB(); };

    $("#btnAddVar").onclick = () => { if (!Array.isArray(S.settings.dynamic_variables)) S.settings.dynamic_variables = []; S.settings.dynamic_variables.push({ key: "custom_key", label: "Label", value: "" }); renderDash(); };
    $("#btnSaveVars").onclick = async () => {
      const vars = $$("#dashVarsList .var-row").map((r) => ({ key: r.querySelector(".v-k").value.trim().replace(/[^a-zA-Z0-9_]/g, "_"), label: r.querySelector(".v-l").value.trim(), value: r.querySelector(".v-v").value.trim() })).filter((v) => v.key);
      S.settings = await window.NexoraDB.saveSettings(S.companyId, { dynamic_variables: vars });
      renderDash(); toast("Dynamic WP & Mail variables saved to DB!");
    };
    $("#dashVarTest").oninput = () => { $("#dashVarPreview").textContent = resolveVars($("#dashVarTest").value); };

    $("#pipeSelect").onchange = (e) => { S.activePipeId = e.target.value; renderPipeline(); };
    $("#btnNewStage").onclick = async () => {
      if (!S.activePipeId) return toast("Create a pipeline first", "err");
      const name = prompt("New stage name:"); if (!name?.trim()) return;
      await window.NexoraDB.addStage(S.companyId, S.activePipeId, name.trim(), "#a855f7");
      toast("Stage added!"); await loadAll();
    };
    $("#btnNewPipe").onclick = () => {
      openModal(`<h3>Create New Pipeline</h3><form id="mPipeForm"><label>Pipeline Name *</label><input id="mpName" required placeholder="e.g. Commercial Sales"><label>Linked Product</label><select id="mpProd"><option value="">General</option>${S.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select><label>Stages (comma-separated)</label><input id="mpStages" value="New Inquiry, Contacted, Qualified, Proposal, Closed Won"><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Create</button></div></form>`);
      $("#mPipeForm").onsubmit = async (e) => { e.preventDefault(); const pipe = await window.NexoraDB.createPipeline(S.companyId, { name: $("#mpName").value, product_id: $("#mpProd").value || null, stagesList: $("#mpStages").value.split(",").map((x) => x.trim()).filter(Boolean) }); S.activePipeId = pipe.id; closeModal(); toast("Pipeline created!"); await loadAll(); };
    };

    ["#dbFilterProd", "#dbFilterForm", "#dbFilterAssign"].forEach((s) => { $(s).onchange = renderLeadDB; });
    $("#btnDbReset").onclick = () => { $("#dbFilterProd").value = ""; $("#dbFilterForm").value = ""; $("#dbFilterAssign").value = ""; $("#globalSearch").value = ""; S.selectedLeads.clear(); renderLeadDB(); };
    $("#btnAutoAssignAll").onclick = async () => {
      const list = S.leads.filter((l) => l.assigned_type === "unassigned" || !l.assigned_name || l.assigned_name === "Unassigned");
      if (!list.length) return toast("All leads are already assigned!");
      for (const l of list) { const res = await window.NexoraDB.resolveAssignment(S.companyId, l); await window.NexoraDB.updateLead(l.id, { assigned_type: res.assigned_type, assigned_user_id: res.assigned_user_id, assigned_name: res.assigned_name, ai_mode: res.ai_mode }); }
      toast(`Auto-assigned ${list.length} lead(s)!`); await loadAll();
    };
    $("#btnBulkWA").onclick = () => { if (!S.selectedLeads.size) return toast("Select at least one lead first", "err"); openQuickMsgModal("whatsapp", [...S.selectedLeads][0]); };
    $("#btnExportCsv").onclick = () => {
      const leads = visibleLeads(), dynKeys = [...new Set(leads.flatMap((l) => Object.keys(l.custom_fields || {})))];
      const headers = ["Name", "Phone", "Email", "Product", "Stage", "Assigned", "Value", ...dynKeys];
      const rows = leads.map((l) => [l.name, l.phone, l.email, prodName(l.product_id), stageName(l.stage_id), l.assigned_name, l.deal_value, ...dynKeys.map((k) => (l.custom_fields || {})[k] || "")].map((v) => '"' + String(v || "").replace(/"/g, '""') + '"').join(","));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv" })); a.download = "nexus-leads.csv"; a.click(); toast("CSV exported!");
    };

    $("#btnNewProductModal").onclick = () => {
      openModal(`<h3>Add Product / Service</h3><form id="mProdForm"><label>Product Name *</label><input id="mprName" required><div class="fgrid"><div class="ff"><label>Category</label><input id="mprCat" placeholder="Real Estate / SaaS"></div><div class="ff"><label>Price (₹)</label><input id="mprPrice" type="number" value="0"></div></div><label>Color</label><input id="mprCol" type="color" value="#6366f1" style="height:40px"><label>Description</label><textarea id="mprDesc"></textarea><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Create Product</button></div></form>`);
      $("#mProdForm").onsubmit = async (e) => { e.preventDefault(); await window.NexoraDB.createProduct(S.companyId, { name: $("#mprName").value, category: $("#mprCat").value, price: $("#mprPrice").value, color: $("#mprCol").value, description: $("#mprDesc").value }); closeModal(); toast("Product added!"); await loadAll(); };
    };

    $("#btnResetFormBuilder").onclick = () => { $("#fbTitle").textContent = "Dynamic Form Builder"; $("#fbId").value = ""; $("#formBuilderForm").reset(); S.fbFields = []; renderFbFields(); };
    $("#btnAddFbField").onclick = () => { S.fbFields.push({ key: "field_" + (S.fbFields.length + 1), label: "Custom Field", type: "text", placeholder: "Enter value…", options: "", required: false }); renderFbFields(); };
    $("#formBuilderForm").onsubmit = async (e) => {
      e.preventDefault();
      const fields = $$("#fbFieldsWrap .fb-row").map((r, i) => {
        const label = r.querySelector(".fl-lbl").value.trim() || `Field ${i + 1}`;
        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `field_${i + 1}`;
        return { key, label, type: r.querySelector(".fl-typ").value, placeholder: r.querySelector(".fl-ph").value.trim(), options: r.querySelector(".fl-opt").value.trim(), required: r.querySelector(".fl-req").checked };
      });
      await window.NexoraDB.saveForm(S.companyId, { id: $("#fbId").value || null, name: $("#fbName").value, product_id: $("#fbProd").value || null, pipeline_id: $("#fbPipe").value || null, description: $("#fbDesc").value, fields });
      toast("Form published!"); await loadAll();
    };

    $("#chatTplSelect").onchange = (e) => { const t = S.templates.find((x) => x.id === e.target.value), l = S.leads.find((x) => x.id === S.inboxLeadId); if (!t) return; $("#chatSubject").value = resolveVars(t.subject || "", l); $("#chatInput").value = resolveVars(t.body || "", l); };
    $("#chatAiMode").onchange = async (e) => { if (!S.inboxLeadId) return; await window.NexoraDB.updateLead(S.inboxLeadId, { ai_mode: e.target.value }); toast("AI mode updated"); await loadAll(); };
    $("#btnAiDraft").onclick = async () => {
      const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return;
      const btn = $("#btnAiDraft"); btn.disabled = true; btn.textContent = "Thinking…";
      try {
        const msgs = await window.NexoraDB.fetchMessages(l.id).catch(() => []);
        const lastIn = [...msgs].reverse().find((m) => m.direction === "inbound");
        const r = await fetch("/api/ai-reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: S.companyId, channel: S.inboxChannel, lead: { ...l, product_name: prodName(l.product_id), stage_name: stageName(l.stage_id) }, customerMessage: lastIn?.body || "", dynamicVars: getVarMap(l) }) });
        const d = await r.json(); if (!r.ok || !d.ok) throw new Error(d.error || "AI error");
        $("#chatInput").value = d.reply;
        toast(d.needsHandover ? "Handover Alert: Human review recommended!" : "AI draft ready!", d.needsHandover ? "err" : "ok");
      } catch (err) { toast(err.message, "err"); }
      finally { btn.disabled = false; btn.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i> AI Draft'; }
    };
    $("#chatForm").onsubmit = async (e) => { e.preventDefault(); const l = S.leads.find((x) => x.id === S.inboxLeadId); if (!l) return; const body = $("#chatInput").value.trim(); if (!body) return; await dispatchMessage(S.inboxChannel, l, body, $("#chatSubject").value.trim()); $("#chatInput").value = ""; $("#chatSubject").value = ""; renderInbox(); };

    $("#btnNewCompanyModal").onclick = () => {
      openModal(`<h3>Provision New Company</h3><form id="mCompForm"><label>Company Name *</label><input id="mcName" required><div class="fgrid"><div class="ff"><label>Industry</label><input id="mcInd" value="Universal"></div><div class="ff"><label>Plan</label><select id="mcPlan"><option>Starter</option><option selected>Pro</option><option>Enterprise</option></select></div></div><label>Company Admin Name *</label><input id="mcAName" required><div class="fgrid"><div class="ff"><label>Admin Email *</label><input id="mcAEmail" type="email" required></div><div class="ff"><label>Password *</label><input id="mcAPass" value="admin123" required></div></div><div class="modal-ft"><button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-p">Create Company</button></div></form>`);
      $("#mCompForm").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.createCompanyWithAdmin({ name: $("#mcName").value, industry: $("#mcInd").value, plan: $("#mcPlan").value, adminName: $("#mcAName").value, adminEmail: $("#mcAEmail").value, adminPassword: $("#mcAPass").value }); S.companies = await window.NexoraDB.fetchCompanies(); closeModal(); toast("Company created!"); renderTeam(); } catch (err) { toast(err.message, "err"); } };
    };
    $("#empForm").onsubmit = async (e) => { e.preventDefault(); try { await window.NexoraDB.createUser(S.companyId, { name: $("#empName").value, email: $("#empEmail").value, password: $("#empPass").value, role: $("#empRole").value, department: $("#empDept").value, skills: $("#empSkills").value }); e.target.reset(); toast("Employee created!"); await loadAll(); } catch (err) { toast(err.message, "err"); } };
    $("#ruleForm").onsubmit = async (e) => { e.preventDefault(); await window.NexoraDB.createAssignmentRule(S.companyId, { name: $("#rName").value, product_id: $("#rProd").value || null, min_deal_value: $("#rMinVal").value, strategy: $("#rStrat").value, target_user_id: $("#rTarget").value || null, priority_order: $("#rOrder").value, source_match: $("#rSource").value }); e.target.reset(); toast("Assignment rule saved!"); await loadAll(); };
    $("#ticketForm").onsubmit = async (e) => { e.preventDefault(); await window.NexoraDB.createTicket(S.companyId, { customer_name: $("#tktCust").value, contact: $("#tktContact").value, category: $("#tktCat").value, priority: $("#tktPrio").value, description: $("#tktDesc").value }); e.target.reset(); toast("Ticket logged!"); await loadAll(); };
    $("#connectForm").onsubmit = async (e) => { e.preventDefault(); S.settings = await window.NexoraDB.saveSettings(S.companyId, { wp_phone_id: $("#cWpPhone").value.trim(), wp_api_version: $("#cWpVer").value.trim() || "v26.0", wp_verify_token: $("#cWpVerify").value.trim(), wp_access_token: $("#cWpToken").value.trim(), mail_provider: $("#cMailProv").value, mail_from_name: $("#cMailFrom").value.trim(), gmail_user: $("#cGmailUser").value.trim(), gmail_app_password: $("#cGmailPass").value.trim(), mail_webhook_url: $("#cMailHook").value.trim(), ai_provider: $("#cAiProv").value, ai_model: $("#cAiModel").value.trim() || "gemini-4-hydrogen", ai_api_key: $("#cAiKey").value.trim(), ai_knowledge_base: $("#cAiKb").value.trim(), n8n_webhook_url: $("#cN8nUrl").value.trim() }); toast("All integrations saved to DB!"); };
    $("#tplForm").onsubmit = async (e) => { e.preventDefault(); await window.NexoraDB.saveTemplate(S.companyId, { channel: $("#tCh").value, name: $("#tName").value, subject: $("#tSubj").value, body: $("#tBody").value }); e.target.reset(); toast("Template saved!"); await loadAll(); };
  }

  document.addEventListener("DOMContentLoaded", async () => {
    window.NexoraDB.init();
    bindEvents();
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) { try { await bootUser(JSON.parse(saved)); } catch { localStorage.removeItem(SESSION_KEY); } }
  });
})();
