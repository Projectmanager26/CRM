(function () {
  const S = {
    page: "dashboard",
    companyId: null,
    companies: [],
    settings: {},
    channels: [],
    pipelines: [],
    stages: [],
    products: [],
    forms: [],
    leads: [],
    inquiries: [],
    messages: [],
    templates: [],
    workflows: [],
    wfRuns: [],
    users: [],
    rules: [],
    tickets: [],
    feedback: [],
    activities: [],
    notifications: [],
    webhookLogs: [],
    meetings: [],
    documents: [],
    teamMsgs: [],
    activePipeId: null,
    waTab: "inquiries",
    activeWaId: null,
    activeEmThread: null,
    tplCh: "whatsapp",
    activeWfId: null,
    settingsTab: "personal_wp",
    activeRoom: "#general",
    pipeFilter: "all"
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const curSym = () => (S.settings.currency === "USD" ? "$" : (window.NEXORA_CONFIG?.CURRENCY_SYMBOL || "₹"));
  const fmtMoney = (n) => curSym() + Number(n || 0).toLocaleString();

  function toast(msg, type = "ok") {
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.textContent = msg;
    $("#toasts").appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  window.toast = toast;

  function openModal(html) { $("#modal").innerHTML = html; $("#overlay").classList.add("on"); }
  window.closeModal = () => $("#overlay").classList.remove("on");
  $("#overlay").onclick = (e) => { if (e.target === e.currentTarget) window.closeModal(); };

  // Theme toggle
  $("#btnTheme").onclick = () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    $("#btnTheme").innerHTML = next === "dark" ? `<i class="fas fa-sun"></i> Light` : `<i class="fas fa-moon"></i> Dark`;
  };

  async function syncAll() {
    const live = NexoraDB.init();
    $("#dbModeBadge").textContent = live ? "Live Supabase" : "Not Connected";
    $("#dbModeBadge").className = `mode-pill ${live ? "live" : "demo"}`;
    if (!live) { renderCurrent(); return; }

    S.companies = await NexoraDB.fetchCompanies();
    if (!S.companyId) S.companyId = localStorage.getItem("nexus_company_id") || S.companies[0]?.id || "7b1be812-83fd-4367-9262-1ebad5ff005c";
    const comp = S.companies.find((c) => c.id === S.companyId);
    $("#compBadge").textContent = comp?.name || "Workspace";

    const cid = S.companyId;
    const eq = (q) => q.eq("company_id", cid);
    const [
      settings, channels, pipelines, stages, products, forms, leads, inquiries,
      messages, templates, workflows, wfRuns, users, rules, tickets, feedback,
      activities, notifications, webhookLogs, meetings, documents, teamMsgs
    ] = await Promise.all([
      NexoraDB.select("nexora_settings", (q) => eq(q).limit(1)),
      NexoraDB.select("nexora_channels", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_pipelines", (q) => eq(q).order("created_at", { ascending: true })),
      NexoraDB.select("nexora_stages", (q) => eq(q).order("position", { ascending: true })),
      NexoraDB.select("nexora_products", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_forms", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_leads", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_inquiries", (q) => eq(q).eq("status", "open").order("updated_at", { ascending: false })),
      NexoraDB.select("nexora_messages", (q) => eq(q).order("created_at", { ascending: true }).limit(400)),
      NexoraDB.select("nexora_templates", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_workflows", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_workflow_runs", (q) => eq(q).order("created_at", { ascending: false }).limit(20)),
      NexoraDB.select("nexora_users", (q) => eq(q)),
      NexoraDB.select("nexora_assignment_rules", (q) => eq(q)),
      NexoraDB.select("nexora_tickets", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_feedback", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_activities", (q) => eq(q).order("created_at", { ascending: false }).limit(20)),
      NexoraDB.select("nexora_notifications", (q) => eq(q).order("created_at", { ascending: false }).limit(15)),
      NexoraDB.select("nexora_webhook_logs", (q) => eq(q).order("created_at", { ascending: false }).limit(20)),
      NexoraDB.select("nexora_meetings", (q) => eq(q).order("meeting_date", { ascending: true })),
      NexoraDB.select("nexora_documents", (q) => eq(q).order("created_at", { ascending: false })),
      NexoraDB.select("nexora_team_messages", (q) => eq(q).order("created_at", { ascending: true }).limit(100))
    ]);

    S.settings = settings[0] || {};
    S.channels = channels;
    S.pipelines = pipelines;
    S.stages = stages;
    S.products = products;
    S.forms = forms;
    S.leads = leads;
    S.inquiries = inquiries;
    S.messages = messages;
    S.templates = templates;
    S.workflows = workflows;
    S.wfRuns = wfRuns;
    S.users = users;
    S.rules = rules;
    S.tickets = tickets;
    S.feedback = feedback;
    S.activities = activities;
    S.notifications = notifications;
    S.webhookLogs = webhookLogs;
    S.meetings = meetings;
    S.documents = documents;
    S.teamMsgs = teamMsgs;

    if (!S.activePipeId && S.pipelines[0]) S.activePipeId = S.pipelines[0].id;
    if (!S.activeWfId && S.workflows[0]) S.activeWfId = S.workflows[0].id;

    $("#waInqBadge").textContent = S.inquiries.length || "";
    $("#waInqBadge").style.display = S.inquiries.length ? "inline-block" : "none";
    $("#bellDot").style.display = S.notifications.some((n) => !n.is_read) ? "block" : "none";

    renderCurrent();
  }
  $("#btnSync").onclick = () => { toast("Syncing..."); syncAll(); };

  function go(page) {
    S.page = page;
    $$(".nav-item").forEach((n) => n.classList.toggle("on", n.dataset.page === page));
    $$(".page").forEach((p) => p.classList.toggle("hide", p.id !== "pg-" + page));
    const el = $(`.nav-item[data-page="${page}"]`);
    $("#pageTitle").textContent = el ? el.textContent.replace(/\d+$/, "").trim() : "NexusCRM";
    renderCurrent();
  }
  window.go = go;
  $$(".nav-item").forEach((n) => (n.onclick = () => go(n.dataset.page)));

  function renderCurrent() {
    const map = {
      dashboard: renderDashboard,
      pipeline: renderPipeline,
      leaddb: renderLeadDb,
      "wa-inbox": renderWaInbox,
      "email-inbox": renderEmailInbox,
      templates: renderTemplates,
      workflows: renderWorkflows,
      forecast: renderForecast,
      reports: renderReports,
      calendar: renderCalendar,
      documents: renderDocuments,
      teamchat: renderTeamChat,
      support: renderSupport,
      settings: renderSettings
    };
    if (map[S.page]) map[S.page]();
  }

  // ===== DASHBOARD =====
  function renderDashboard() {
    const total = S.leads.reduce((a, l) => a + Number(l.deal_value || 0), 0);
    const waCount = S.messages.filter((m) => m.channel === "whatsapp").length;
    const emCount = S.messages.filter((m) => m.channel === "email").length;
    const kpis = [
      { l: "Pipeline Value", v: fmtMoney(total), d: `${S.leads.length} qualified leads`, ic: "fa-chart-pie", c: "#818cf8", bg: "#6366f122" },
      { l: "Open Inquiries", v: S.inquiries.length, d: "Awaiting lead conversion", ic: "fa-user-clock", c: "#f59e0b", bg: "#f59e0b22" },
      { l: "WhatsApp Chats", v: waCount, d: "2-way messages", ic: "fa-whatsapp", c: "#25d366", bg: "#25d36622" },
      { l: "Email Messages", v: emCount, d: "Synced & sent", ic: "fa-envelope", c: "#ea4335", bg: "#ea433522" }
    ];
    $("#kpis").innerHTML = kpis.map((k) => `<div class="kpi"><div class="kpi-top"><span class="kpi-lbl">${k.l}</span><span class="kpi-ic" style="background:${k.bg};color:${k.c}"><i class="fas ${k.ic}"></i></span></div><div class="kpi-val">${k.v}</div><div class="kpi-d">${k.d}</div></div>`).join("");

    const sts = S.stages.filter((s) => !S.activePipeId || s.pipeline_id === S.activePipeId);
    const max = Math.max(...sts.map((st) => S.leads.filter((l) => l.stage_id === st.id).length), 1);
    $("#stageBars").innerHTML = sts.length
      ? sts.map((st) => {
          const ls = S.leads.filter((l) => l.stage_id === st.id);
          const sum = ls.reduce((a, l) => a + Number(l.deal_value || 0), 0);
          return `<div class="sb"><span class="sb-name">${st.name}</span><div class="sb-track"><div class="sb-fill" style="width:${Math.max((ls.length / max) * 100, 12)}%;background:${st.color || "#6366f1"}">${fmtMoney(sum)}</div></div><span class="sb-count">${ls.length}</span></div>`;
        }).join("")
      : `<div class="empty">No stages yet. Open Pipelines to create one.</div>`;

    const acts = S.notifications.slice(0, 10);
    $("#actList").innerHTML = acts.length
      ? acts.map((a) => `<div class="act"><div class="act-ic" style="background:${a.color || "#6366f1"}22;color:${a.color || "#6366f1"}"><i class="fas ${a.icon || "fa-bell"}"></i></div><div><div class="act-txt">${a.text}</div><div class="act-time">${new Date(a.created_at).toLocaleString()}</div></div></div>`).join("")
      : `<div class="empty">No recent activity yet.</div>`;
  }

  // ===== PIPELINES =====
  function renderPipeline() {
    $("#pipeSelect").innerHTML = S.pipelines.map((p) => `<option value="${p.id}" ${p.id === S.activePipeId ? "selected" : ""}>${p.name}</option>`).join("");
    $("#pipeSelect").onchange = (e) => { S.activePipeId = e.target.value; renderPipeline(); };

    const sts = S.stages.filter((s) => !S.activePipeId || s.pipeline_id === S.activePipeId);
    $("#kanban").innerHTML = sts.map((st) => {
      const ds = S.leads.filter((l) => l.stage_id === st.id);
      const sum = ds.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<div class="kcol" data-stage="${st.id}" data-sname="${st.name}">
        <div class="kcol-h"><span class="st"><span class="dot" style="background:${st.color || "#6366f1"}"></span>${st.name}</span><span class="num">${ds.length}</span></div>
        <div class="kcol-sum">${fmtMoney(sum)} total</div>
        ${ds.map((l) => `<div class="kcard" draggable="true" data-id="${l.id}">
          <div class="kc-top"><div><div class="kc-title">${l.name}</div><div class="kc-co">${l.phone || l.email || ""}</div></div><span class="prio p-${(l.priority || "medium").toLowerCase()}">${l.priority || "Medium"}</span></div>
          <div class="kc-amt">${fmtMoney(l.deal_value)}</div>
          <div class="kc-foot"><span style="font-size:11px;color:var(--muted)">${l.assigned_name || "AI Agent"}</span>
            <div style="display:flex;gap:4px">
              <button class="ic-btn" onclick="openLeadWa('${l.id}')"><i class="fab fa-whatsapp"></i></button>
              <button class="ic-btn" onclick="go('email-inbox')"><i class="fas fa-envelope"></i></button>
            </div>
          </div>
        </div>`).join("")}
      </div>`;
    }).join("");

    let dragId = null;
    $$(".kcard").forEach((c) => (c.ondragstart = () => { dragId = c.dataset.id; }));
    $$(".kcol").forEach((col) => {
      col.ondragover = (e) => { e.preventDefault(); col.classList.add("drag-over"); };
      col.ondragleave = () => col.classList.remove("drag-over");
      col.ondrop = async (e) => {
        e.preventDefault(); col.classList.remove("drag-over");
        if (!dragId) return;
        const lead = S.leads.find((x) => x.id === dragId);
        if (lead && lead.stage_id !== col.dataset.stage) {
          await NexoraDB.update("nexora_leads", lead.id, { stage_id: col.dataset.stage });
          await NexoraDB.api("/api/trigger-workflow", { companyId: S.companyId, triggerType: "stage_change", leadId: lead.id, leadName: lead.name, stageName: col.dataset.sname });
          toast(`Moved ${lead.name} -> ${col.dataset.sname}`);
          syncAll();
        }
      };
    });
  }
  window.openLeadWa = (id) => { S.waTab = "leads"; S.activeWaId = id; go("wa-inbox"); };
  $("#btnNewPipe").onclick = async () => {
    const name = prompt("New Pipeline Name:");
    if (!name) return;
    const p = await NexoraDB.insert("nexora_pipelines", { company_id: S.companyId, name });
    S.activePipeId = p.id;
    toast("Pipeline created"); syncAll();
  };
  $("#btnNewStage").onclick = async () => {
    const name = prompt("New Stage Name:");
    if (!name || !S.activePipeId) return;
    await NexoraDB.insert("nexora_stages", { company_id: S.companyId, pipeline_id: S.activePipeId, name, position: S.stages.length + 1 });
    toast("Stage added"); syncAll();
  };

  // ===== LEAD DB =====
  function renderLeadDb() {
    const q = ($("#globalSearch")?.value || "").toLowerCase();
    const list = S.leads.filter((l) => !q || (l.name || "").toLowerCase().includes(q) || (l.phone || "").includes(q) || (l.email || "").toLowerCase().includes(q));
    $("#leadDbHead").innerHTML = `<tr><th>Lead</th><th>Phone</th><th>Email</th><th>Stage</th><th>Value</th><th>Assignee</th><th>Source</th></tr>`;
    $("#leadDbBody").innerHTML = list.map((l) => {
      const st = S.stages.find((s) => s.id === l.stage_id);
      return `<tr><td><strong>${l.name}</strong></td><td>${l.phone || "-"}</td><td>${l.email || "-"}</td><td><span class="tbl-badge b-new">${st?.name || "-"}</span></td><td><strong>${fmtMoney(l.deal_value)}</strong></td><td>${l.assigned_name || "AI"}</td><td>${l.source || "-"}</td></tr>`;
    }).join("");
  }
  $("#globalSearch").oninput = () => { if (S.page === "leaddb") renderLeadDb(); };
  $("#btnExportCsv").onclick = () => {
    const csv = "Name,Phone,Email,DealValue,Source\n" + S.leads.map((l) => `"${l.name}","${l.phone || ""}","${l.email || ""}",${l.deal_value || 0},"${l.source || ""}"`).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "leads.csv"; a.click();
  };

  // ===== SEPARATE WHATSAPP INBOX =====
  window.setWaTab = (t) => { S.waTab = t; S.activeWaId = null; renderWaInbox(); };
  function renderWaInbox() {
    $("#waTabInq").classList.toggle("on", S.waTab === "inquiries");
    $("#waTabLeads").classList.toggle("on", S.waTab === "leads");
    const items = S.waTab === "inquiries" ? S.inquiries : S.leads.filter((l) => l.phone || l.remote_jid);
    if (!S.activeWaId && items[0]) S.activeWaId = items[0].id;

    $("#waConvList").innerHTML = items.length
      ? items.map((x) => `<div class="conv ${x.id === S.activeWaId ? "on" : ""}" onclick="selectWa('${x.id}')">
          <div style="display:flex;justify-content:space-between"><strong>${S.waTab === "inquiries" ? (x.contact_name || x.phone) : x.name}</strong><span class="tbl-badge ${S.waTab === "inquiries" ? "b-warn" : "b-act"}">${S.waTab === "inquiries" ? "Inquiry" : (x.ai_mode || "hybrid")}</span></div>
          <div style="font-size:11px;color:var(--muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${S.waTab === "inquiries" ? (x.last_message || x.phone) : (x.phone || "")}</div>
        </div>`).join("")
      : `<div class="empty">No ${S.waTab} yet.</div>`;

    const waTpls = S.templates.filter((t) => t.channel === "whatsapp");
    $("#waTplSelect").innerHTML = `<option value="">Load WhatsApp Template…</option>` + waTpls.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");

    const active = items.find((x) => x.id === S.activeWaId);
    if (!active) { $("#waChatHead").innerHTML = `<span style="color:var(--muted);font-size:12px">Select a WhatsApp chat</span>`; $("#waChatBody").innerHTML = ""; return; }

    if (S.waTab === "inquiries") {
      $("#waChatHead").innerHTML = `<div><strong>${active.contact_name || active.phone}</strong><div style="font-size:11px;color:#f59e0b">Unverified Inquiry · ${active.phone || active.remote_jid}</div></div>
        <button class="btn btn-p btn-sm" onclick="convertInq('${active.id}')"><i class="fas fa-user-plus"></i> + Convert to Lead</button>`;
    } else {
      $("#waChatHead").innerHTML = `<div><strong>${active.name}</strong><div style="font-size:11px;color:var(--muted)">${active.phone || ""}</div></div>
        <select class="sel" style="width:auto" onchange="setAiMode('${active.id}',this.value)">
          <option value="hybrid" ${active.ai_mode === "hybrid" ? "selected" : ""}>Hybrid</option>
          <option value="ai" ${active.ai_mode === "ai" ? "selected" : ""}>AI Only</option>
          <option value="human" ${active.ai_mode === "human" ? "selected" : ""}>Human</option>
        </select>`;
    }

    const msgs = S.messages.filter((m) => m.channel === "whatsapp" && (S.waTab === "inquiries" ? m.inquiry_id === active.id : m.lead_id === active.id));
    $("#waChatBody").innerHTML = msgs.length
      ? msgs.map((m) => `<div class="bubble ${m.direction === "inbound" ? "in" : "out wa"}">${m.body}<span class="bt">${m.is_ai ? "🤖 AI · " : ""}${m.status || ""} · ${new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>`).join("")
      : `<div class="empty">No messages yet.</div>`;
    $("#waChatBody").scrollTop = $("#waChatBody").scrollHeight;
  }
  window.selectWa = (id) => { S.activeWaId = id; renderWaInbox(); };
  window.applyWaTpl = () => { const t = S.templates.find((x) => x.id === $("#waTplSelect").value); if (t) $("#waInput").value = t.body; };
  window.setAiMode = async (id, mode) => { await NexoraDB.update("nexora_leads", id, { ai_mode: mode }); toast("AI mode updated"); syncAll(); };
  window.convertInq = async (inqId) => {
    const res = await NexoraDB.api("/api/inquiries-convert", { companyId: S.companyId, inquiryId: inqId });
    if (res.ok) { toast("Converted to Lead!"); S.waTab = "leads"; S.activeWaId = res.lead?.id; syncAll(); }
    else toast(res.error || "Conversion failed", "err");
  };
  $("#btnWaAiDraft").onclick = async () => {
    const active = (S.waTab === "inquiries" ? S.inquiries : S.leads).find((x) => x.id === S.activeWaId);
    if (!active) return;
    toast("Drafting with AI...");
    const res = await NexoraDB.api("/api/ai-reply", {
      companyId: S.companyId, channel: "whatsapp",
      lead: S.waTab === "leads" ? active : { name: active.contact_name },
      inquiryId: S.waTab === "inquiries" ? active.id : null
    });
    if (res.ok && res.reply) $("#waInput").value = res.reply;
    else toast(res.error || "AI error", "err");
  };
  $("#waForm").onsubmit = async (e) => {
    e.preventDefault();
    const active = (S.waTab === "inquiries" ? S.inquiries : S.leads).find((x) => x.id === S.activeWaId);
    const message = $("#waInput").value.trim();
    if (!active || !message) return;
    $("#waInput").value = "";
    const res = await NexoraDB.api("/api/send-whatsapp", { companyId: S.companyId, to: active.phone, remoteJid: active.remote_jid || null, message });
    await NexoraDB.insert("nexora_messages", {
      company_id: S.companyId, lead_id: S.waTab === "leads" ? active.id : null, inquiry_id: S.waTab === "inquiries" ? active.id : null,
      channel: "whatsapp", direction: "outbound", recipient: active.phone || "", remote_jid: active.remote_jid || null,
      body: message, status: res.ok ? "sent" : "logged"
    });
    toast(res.ok ? "WhatsApp sent!" : `Logged (${res.error})`, res.ok ? "ok" : "err");
    syncAll();
  };

  // ===== SEPARATE EMAIL INBOX =====
  function renderEmailInbox() {
    const emTpls = S.templates.filter((t) => t.channel === "email");
    $("#emTplSelect").innerHTML = `<option value="">Load Email Template…</option>` + emTpls.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");

    const ems = S.messages.filter((m) => m.channel === "email");
    const map = {};
    ems.forEach((m) => {
      const tid = m.thread_id || m.subject || m.recipient || m.id;
      if (!map[tid]) map[tid] = { id: tid, subject: m.subject || "(No Subject)", recipient: m.recipient || "", lead_id: m.lead_id, msgs: [] };
      map[tid].msgs.push(m);
    });
    const threads = Object.values(map).reverse();
    if (!S.activeEmThread && threads[0]) S.activeEmThread = threads[0].id;

    $("#emThreadList").innerHTML = threads.length
      ? threads.map((t) => `<div class="conv ${t.id === S.activeEmThread ? "on" : ""}" onclick="selectEm('${t.id.replace(/'/g, "")}')">
          <div style="font-size:12.5px;font-weight:700">${t.subject}</div>
          <div style="font-size:11px;color:var(--muted)">${t.recipient}</div>
        </div>`).join("")
      : `<div class="empty">No email threads yet. Click Sync Gmail Inbox or Compose Email.</div>`;

    const active = threads.find((t) => t.id === S.activeEmThread);
    if (!active) { $("#emSubjHead").textContent = "Select an email thread"; $("#emMetaHead").textContent = ""; $("#emThreadBody").innerHTML = ""; return; }
    $("#emSubjHead").textContent = active.subject;
    $("#emMetaHead").textContent = `Contact: ${active.recipient} · ${active.msgs.length} message(s)`;
    $("#emReplySubj").value = active.subject.startsWith("Re:") ? active.subject : `Re: ${active.subject}`;
    $("#emThreadBody").innerHTML = active.msgs.map((m) => `<div class="email-card">
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--border)">
        <span><strong>${m.direction === "outbound" ? "You" : m.recipient}</strong></span>
        <span>${new Date(m.created_at).toLocaleString()}</span>
      </div>
      <div style="font-size:13px;line-height:1.5;white-space:pre-wrap">${m.body || ""}</div>
    </div>`).join("");
  }
  window.selectEm = (id) => { S.activeEmThread = id; renderEmailInbox(); };
  window.applyEmTpl = () => { const t = S.templates.find((x) => x.id === $("#emTplSelect").value); if (t) { if (t.subject) $("#emReplySubj").value = t.subject; $("#emReplyBody").value = t.body; } };
  $("#btnSyncGmail").onclick = async () => {
    toast("Syncing Gmail via IMAP...");
    const res = await NexoraDB.api("/api/sync-emails", { companyId: S.companyId });
    toast(res.ok ? `Synced ${res.synced || 0} new email(s)` : res.error || "Sync failed", res.ok ? "ok" : "err");
    syncAll();
  };
  $("#emReplyForm").onsubmit = async (e) => {
    e.preventDefault();
    const to = $("#emMetaHead").textContent.replace("Contact: ", "").split(" · ")[0];
    const subject = $("#emReplySubj").value.trim(), body = $("#emReplyBody").value.trim();
    if (!to || !body) return;
    const res = await NexoraDB.api("/api/send-email", { companyId: S.companyId, to, subject, body });
    await NexoraDB.insert("nexora_messages", {
      company_id: S.companyId, channel: "email", direction: "outbound", recipient: to,
      subject, thread_id: S.activeEmThread, body, status: res.ok ? "sent" : "logged"
    });
    $("#emReplyBody").value = "";
    toast(res.ok ? "Email sent!" : `Logged (${res.error})`, res.ok ? "ok" : "err");
    syncAll();
  };
  window.openComposeEmail = () => {
    openModal(`<h3>Compose Email</h3>
      <label>To *</label><input id="ceTo" placeholder="client@company.com">
      <label>Subject *</label><input id="ceSubj" placeholder="Proposal">
      <label>Message *</label><textarea id="ceBody" rows="4"></textarea>
      <div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-em" onclick="sendComposedEmail()">Send</button></div>`);
  };
  window.sendComposedEmail = async () => {
    const to = $("#ceTo").value.trim(), subject = $("#ceSubj").value.trim(), body = $("#ceBody").value.trim();
    if (!to || !body) return;
    const res = await NexoraDB.api("/api/send-email", { companyId: S.companyId, to, subject, body });
    await NexoraDB.insert("nexora_messages", {
      company_id: S.companyId, channel: "email", direction: "outbound", recipient: to, subject,
      thread_id: subject.replace(/^re:\s*/i, "").toLowerCase(), body, status: res.ok ? "sent" : "logged"
    });
    window.closeModal(); toast(res.ok ? "Email sent!" : `Logged (${res.error})`, res.ok ? "ok" : "err"); syncAll();
  };

  // ===== PRIMARY TEMPLATES =====
  window.setTplCh = (ch) => { S.tplCh = ch; renderTemplates(); };
  function renderTemplates() {
    $("#tplBtnWA").className = S.tplCh === "whatsapp" ? "btn btn-wa btn-sm" : "btn btn-g btn-sm";
    $("#tplBtnEM").className = S.tplCh === "email" ? "btn btn-em btn-sm" : "btn btn-g btn-sm";
    $("#tplFormTitle").textContent = S.tplCh === "email" ? "New Email Template" : "New WhatsApp Template";
    $("#tSubjWrap").style.display = S.tplCh === "email" ? "flex" : "none";
    const vars = ["{{customer_name}}", "{{product_name}}", "{{stage_name}}", "{{deal_value}}", "{{booking_link}}", "{{company_name}}"];
    $("#tplVarChips").innerHTML = vars.map((v) => `<span class="vchip" onclick="insVar('${v}')">${v}</span>`).join("");
    const list = S.templates.filter((t) => t.channel === S.tplCh);
    $("#tplCount").textContent = list.length;
    $("#tplList").innerHTML = list.length
      ? list.map((t) => `<div style="padding:12px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;background:var(--inp)">
          <div style="display:flex;justify-content:space-between;align-items:center"><strong>[${t.category || "General"}] ${t.name}</strong><button class="btn btn-d btn-sm" onclick="delTpl('${t.id}')"><i class="fas fa-trash"></i></button></div>
          ${t.subject ? `<div style="font-size:11px;color:var(--brand);margin-top:3px">Subject: ${t.subject}</div>` : ""}
          <div style="font-size:12px;color:var(--muted);margin-top:4px;white-space:pre-wrap">${t.body}</div>
        </div>`).join("")
      : `<div class="empty">No ${S.tplCh} templates yet.</div>`;
  }
  window.insVar = (v) => { $("#tBody").value += ($("#tBody").value ? " " : "") + v; $("#tBody").focus(); };
  window.delTpl = async (id) => { await NexoraDB.remove("nexora_templates", id); toast("Deleted"); syncAll(); };
  $("#tplForm").onsubmit = async (e) => {
    e.preventDefault();
    await NexoraDB.insert("nexora_templates", {
      company_id: S.companyId, channel: S.tplCh, name: $("#tName").value.trim(),
      category: $("#tCat").value, subject: S.tplCh === "email" ? $("#tSubj").value.trim() : null, body: $("#tBody").value.trim()
    });
    e.target.reset(); toast("Template saved!"); syncAll();
  };

  // ===== WORKFLOWS =====
  function renderWorkflows() {
    $("#wfSidebarList").innerHTML = S.workflows.map((w) => `<div class="conv ${w.id === S.activeWfId ? "on" : ""}" onclick="selWf('${w.id}')"><strong>${w.name}</strong><div style="font-size:11px;color:var(--muted)">${w.trigger_type} · ${w.active ? "Active" : "Paused"}</div></div>`).join("") || `<div class="empty">No workflows yet.</div>`;
    $("#wfRunsList").innerHTML = S.wfRuns.map((r) => `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:11.5px"><strong>${r.workflow_name}</strong> (${r.status})<div style="color:var(--muted)">${(r.logs || []).join(" → ")}</div></div>`).join("") || `<div class="empty">No runs yet.</div>`;
    const wf = S.workflows.find((x) => x.id === S.activeWfId);
    if (!wf) { $("#wfCanvas").innerHTML = `<div class="empty">Select or create a workflow.</div>`; return; }
    $("#wfActiveName").value = wf.name;
    $("#wfActiveToggle").checked = Boolean(wf.active);
    const steps = Array.isArray(wf.steps) ? wf.steps : [];
    $("#wfCanvas").innerHTML = `<div class="wf-node trigger"><div><strong>Trigger: ${wf.trigger_type}</strong><div style="font-size:11px;color:var(--muted)">${wf.trigger_config?.stage_name || "Any matching event"}</div></div></div>` +
      steps.map((st, idx) => `<div class="wf-line"></div><div class="wf-node ${st.type === "delay" ? "delay" : "action"}"><div style="flex:1"><strong>Step ${idx + 1}: ${st.type}</strong><div style="font-size:11px;color:var(--muted)">${st.message || (st.delay_value ? `${st.delay_value} ${st.delay_unit}` : st.channel || "")}</div></div><button class="btn btn-d btn-sm" onclick="rmWfStep(${idx})"><i class="fas fa-times"></i></button></div>`).join("") +
      `<div class="wf-line"></div><button class="wf-plus" onclick="addWfStepModal()">+</button>`;
  }
  window.selWf = (id) => { S.activeWfId = id; renderWorkflows(); };
  window.rmWfStep = async (idx) => {
    const wf = S.workflows.find((x) => x.id === S.activeWfId);
    if (!wf) return;
    const steps = [...(wf.steps || [])]; steps.splice(idx, 1);
    await NexoraDB.update("nexora_workflows", wf.id, { steps }); syncAll();
  };
  window.addWfStepModal = () => {
    openModal(`<h3>Add Workflow Step</h3>
      <label>Step Type</label><select id="wsType"><option value="ai_reply">AI Agent Reply (WhatsApp)</option><option value="whatsapp">Send WhatsApp</option><option value="email">Send Email</option><option value="delay">Delay</option><option value="assign">Auto-Assign Lead</option></select>
      <label>Message (for WhatsApp/Email)</label><textarea id="wsMsg" rows="3"></textarea>
      <label>Delay Value (for Delay)</label><input id="wsDelVal" type="number" value="2">
      <label>Delay Unit</label><select id="wsDelUnit"><option value="minutes">Minutes</option><option value="hours">Hours</option><option value="days">Days</option></select>
      <div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveWfStep()">Add Step</button></div>`);
  };
  window.saveWfStep = async () => {
    const wf = S.workflows.find((x) => x.id === S.activeWfId);
    if (!wf) return;
    const type = $("#wsType").value;
    const step = type === "delay" ? { type, delay_value: +$("#wsDelVal").value || 1, delay_unit: $("#wsDelUnit").value }
      : type === "ai_reply" ? { type, channel: "whatsapp" }
      : { type, message: $("#wsMsg").value.trim() };
    await NexoraDB.update("nexora_workflows", wf.id, { steps: [...(wf.steps || []), step] });
    window.closeModal(); toast("Step added"); syncAll();
  };
  $("#btnNewWorkflow").onclick = async () => {
    const name = prompt("Workflow Name:", "Incoming Message AI Reply");
    if (!name) return;
    const trig = prompt("Trigger type (on_message, new_lead, stage_change):", "on_message") || "on_message";
    const wf = await NexoraDB.insert("nexora_workflows", { company_id: S.companyId, name, trigger_type: trig, steps: [{ type: "ai_reply", channel: "whatsapp" }], active: true });
    S.activeWfId = wf.id; toast("Workflow created"); syncAll();
  };
  $("#btnSaveWf").onclick = async () => {
    if (!S.activeWfId) return;
    await NexoraDB.update("nexora_workflows", S.activeWfId, { name: $("#wfActiveName").value.trim(), active: $("#wfActiveToggle").checked });
    toast("Workflow saved"); syncAll();
  };
  $("#btnDeleteWf").onclick = async () => {
    if (!S.activeWfId) return;
    await NexoraDB.remove("nexora_workflows", S.activeWfId);
    S.activeWfId = null; toast("Workflow deleted"); syncAll();
  };
  $("#btnProcessQueue").onclick = async () => {
    const res = await NexoraDB.api("/api/run-workflows", null, "GET");
    toast(`Processed ${res.processed || 0} delayed run(s)`); syncAll();
  };

  // ===== FORECAST, REPORTS, CALENDAR, DOCUMENTS, TEAM CHAT, SUPPORT =====
  function renderForecast() {
    const raw = S.leads.reduce((a, l) => a + Number(l.deal_value || 0), 0);
    $("#fcMetrics").innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">
      <div><div style="font-size:11px;color:var(--muted)">RAW PIPELINE</div><div style="font-size:24px;font-weight:800">${fmtMoney(raw)}</div></div>
      <div><div style="font-size:11px;color:var(--muted)">COMMIT (75%)</div><div style="font-size:24px;font-weight:800;color:#10b981">${fmtMoney(Math.round(raw * 0.75))}</div></div>
      <div><div style="font-size:11px;color:var(--muted)">BEST CASE (95%)</div><div style="font-size:24px;font-weight:800;color:#818cf8">${fmtMoney(Math.round(raw * 0.95))}</div></div>
    </div>`;
  }
  function renderReports() {
    $("#repBox").innerHTML = `<h3>Omnichannel Summary</h3><p style="font-size:13px;color:var(--muted);margin-top:8px">Leads: <b>${S.leads.length}</b> · Open Inquiries: <b>${S.inquiries.length}</b> · Total Messages: <b>${S.messages.length}</b> · Workflows: <b>${S.workflows.length}</b></p>`;
  }
  function renderCalendar() {
    $("#calGrid").innerHTML = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => `<div class="cal-dow">${d}</div>`).join("") +
      Array.from({ length: 31 }, (_, i) => `<div class="cal-day ${i + 1 === 17 ? "today" : ""}">${i + 1}</div>`).join("");
    $("#meetingsList").innerHTML = S.meetings.map((m) => `<div style="padding:9px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px"><strong>${m.title}</strong><div style="font-size:11px;color:var(--muted)">${m.meeting_date} · ${m.meeting_time} · ${m.contact_name || ""}</div></div>`).join("") || `<div class="empty">No meetings yet.</div>`;
  }
  window.openNewMeeting = () => {
    openModal(`<h3>Schedule Meeting</h3><label>Title</label><input id="mtTitle"><label>Contact</label><input id="mtWith"><label>Date</label><input id="mtDate" type="date" value="2026-12-17"><label>Time</label><input id="mtTime" value="14:00"><div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="saveMeeting()">Save</button></div>`);
  };
  window.saveMeeting = async () => {
    await NexoraDB.insert("nexora_meetings", { company_id: S.companyId, title: $("#mtTitle").value.trim(), contact_name: $("#mtWith").value.trim(), meeting_date: $("#mtDate").value, meeting_time: $("#mtTime").value });
    window.closeModal(); toast("Meeting scheduled"); syncAll();
  };
  function renderDocuments() {
    $("#docsGrid").innerHTML = S.documents.map((d) => `<div class="card"><strong>${d.name}</strong><div style="font-size:11px;color:var(--muted);margin-top:4px">${d.doc_type} · ${d.file_size}</div></div>`).join("") || `<div class="empty">No documents yet.</div>`;
  }
  window.openNewDoc = async () => {
    const name = prompt("Document Name (e.g. Proposal_v1.pdf):");
    if (!name) return;
    await NexoraDB.insert("nexora_documents", { company_id: S.companyId, name, doc_type: "Proposal" });
    toast("Document added"); syncAll();
  };
  function renderTeamChat() {
    const rooms = ["#general", "#deals", "#support", "#random"];
    $("#chatRooms").innerHTML = rooms.map((r) => `<div class="room ${r === S.activeRoom ? "on" : ""}" onclick="setRoom('${r}')">${r}</div>`).join("");
    const msgs = S.teamMsgs.filter((m) => m.room === S.activeRoom);
    $("#tcBody").innerHTML = msgs.map((m) => `<div class="bubble in"><strong>${m.author}:</strong> ${m.body}</div>`).join("") || `<div class="empty">No messages in ${S.activeRoom}</div>`;
  }
  window.setRoom = (r) => { S.activeRoom = r; renderTeamChat(); };
  window.sendTeamMsg = async () => {
    const body = $("#tcInput").value.trim(); if (!body) return;
    $("#tcInput").value = "";
    await NexoraDB.insert("nexora_team_messages", { company_id: S.companyId, room: S.activeRoom, author: "Pranav", body });
    syncAll();
  };
  function renderSupport() {
    $("#ticketsBody").innerHTML = S.tickets.map((t) => `<tr><td>${t.customer_name}</td><td>${t.category}</td><td>${t.description}</td><td>${t.priority}</td><td><span class="tbl-badge b-new">${t.status}</span></td></tr>`).join("");
    $("#csatList").innerHTML = S.feedback.map((f) => `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12px"><strong>${f.customer_name}</strong> (${"★".repeat(f.rating || 5)}) — ${f.comment || ""}</div>`).join("") || `<div class="empty">No feedback yet.</div>`;
  }
  $("#ticketForm").onsubmit = async (e) => {
    e.preventDefault();
    await NexoraDB.insert("nexora_tickets", { company_id: S.companyId, customer_name: $("#tktCust").value, contact: $("#tktContact").value, category: $("#tktCat").value, priority: $("#tktPrio").value, description: $("#tktDesc").value });
    e.target.reset(); toast("Ticket logged"); syncAll();
  };

  // ===== CLEAN MODULAR SETTINGS (9 INDIVIDUAL TABS) =====
  $$("#settingsTabs .stab").forEach((b) => (b.onclick = () => { S.settingsTab = b.dataset.st; renderSettings(); }));
  function renderSettings() {
    $$("#settingsTabs .stab").forEach((b) => b.classList.toggle("on", b.dataset.st === S.settingsTab));
    const el = $("#settingsBody"), s = S.settings || {};

    if (S.settingsTab === "personal_wp") {
      const evo = S.channels.find((c) => c.channel_type === "whatsapp" && c.provider === "evolution_api");
      const cfg = evo?.config || {};
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Personal WhatsApp (Evolution API / Docker QR Bridge)</h3></div>
        <div class="fgrid">
          <div class="ff full"><label>Account Label</label><input class="inp" id="evoLabel" value="${evo?.label || "Personal WhatsApp (nexus)"}"></div>
          <div class="ff full"><label>Evolution Public URL (Cloudflare Tunnel / VPS)</label><input class="inp" id="evoUrl" value="${cfg.evo_api_url || s.evo_api_url || ""}" placeholder="https://xxxx.trycloudflare.com"></div>
          <div class="ff"><label>Instance Name</label><input class="inp" id="evoInst" value="${cfg.evo_instance_name || s.evo_instance_name || "nexus"}"></div>
          <div class="ff"><label>Evolution Global / Instance API Key</label><input class="inp" type="password" id="evoKey" value="${cfg.evo_api_key || s.evo_api_key || ""}"></div>
          <div class="ff full"><button class="btn btn-wa btn-sm" style="justify-self:start" onclick="saveChannelTab('whatsapp','evolution_api','${evo?.id || ""}')"><i class="fab fa-whatsapp"></i> Save Personal WhatsApp</button></div>
        </div></div>`;
    } else if (S.settingsTab === "waba") {
      const waba = S.channels.find((c) => c.channel_type === "whatsapp" && c.provider === "meta_cloud");
      const cfg = waba?.config || {};
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Official Meta WhatsApp Business API (WABA)</h3></div>
        <div class="fgrid">
          <div class="ff"><label>Phone Number ID</label><input class="inp" id="wabaPhone" value="${cfg.wp_phone_id || s.wp_phone_id || ""}"></div>
          <div class="ff"><label>Graph API Version</label><input class="inp" id="wabaVer" value="${cfg.wp_api_version || "v26.0"}"></div>
          <div class="ff"><label>Webhook Verify Token</label><input class="inp" id="wabaVerify" value="${cfg.wp_verify_token || "nexora_verify_123"}"></div>
          <div class="ff"><label>Permanent Access Token</label><input class="inp" type="password" id="wabaTok" value="${cfg.wp_access_token || s.wp_access_token || ""}"></div>
          <div class="ff full"><button class="btn btn-p btn-sm" style="justify-self:start" onclick="saveChannelTab('whatsapp','meta_cloud','${waba?.id || ""}')">Save Meta WABA</button></div>
        </div></div>`;
    } else if (S.settingsTab === "mail") {
      const em = S.channels.find((c) => c.channel_type === "email");
      const cfg = em?.config || {};
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Mail Settings (Gmail SMTP / Webhook)</h3></div>
        <div class="fgrid">
          <div class="ff"><label>Provider</label><select class="sel" id="mProv"><option value="gmail_smtp" ${em?.provider !== "webhook" ? "selected" : ""}>Gmail SMTP + IMAP Sync</option><option value="webhook" ${em?.provider === "webhook" ? "selected" : ""}>Custom Mail Webhook</option></select></div>
          <div class="ff"><label>Sender Name</label><input class="inp" id="mFrom" value="${cfg.mail_from_name || s.mail_from_name || "NexusCRM Team"}"></div>
          <div class="ff"><label>Gmail Address</label><input class="inp" id="mUser" value="${cfg.gmail_user || s.gmail_user || ""}"></div>
          <div class="ff"><label>Gmail App Password</label><input class="inp" type="password" id="mPass" value="${cfg.gmail_app_password || s.gmail_app_password || ""}"></div>
          <div class="ff full"><label>Optional Mail Webhook URL</label><input class="inp" id="mHook" value="${cfg.mail_webhook_url || ""}"></div>
          <div class="ff full"><button class="btn btn-em btn-sm" style="justify-self:start" onclick="saveChannelTab('email',document.getElementById('mProv').value,'${em?.id || ""}')">Save Mail Settings</button></div>
        </div></div>`;
    } else if (S.settingsTab === "ai") {
      el.innerHTML = `<div class="card"><div class="card-h"><h3>AI Engine &amp; Knowledge Base</h3></div>
        <div class="fgrid">
          <div class="ff"><label>AI Provider</label><select class="sel" id="aiProv"><option value="gemini" ${s.ai_provider !== "openai" ? "selected" : ""}>Google Gemini</option><option value="openai" ${s.ai_provider === "openai" ? "selected" : ""}>OpenAI</option></select></div>
          <div class="ff"><label>AI Model</label><input class="inp" id="aiMod" value="${s.ai_model || "gemini-3.5-flash-lite"}"></div>
          <div class="ff full"><label>AI API Key</label><input class="inp" type="password" id="aiKey" value="${s.ai_api_key || ""}"></div>
          <div class="ff full"><label>AI Knowledge Base &amp; Rules</label><textarea class="txt" id="aiKb" rows="5">${s.ai_knowledge_base || ""}</textarea></div>
          <div class="ff full"><button class="btn btn-p btn-sm" style="justify-self:start" onclick="saveAiTab()">Save AI Settings</button></div>
        </div></div>`;
    } else if (S.settingsTab === "webhooks") {
      const waHook = `${location.origin}/api/whatsapp-webhook?company_id=${S.companyId}`;
      const emHook = `${location.origin}/api/email-webhook?company_id=${S.companyId}`;
      el.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3>Incoming Webhook Endpoints</h3></div>
        <div class="ff" style="margin-bottom:10px"><label>WhatsApp Webhook (Evolution API / Meta WABA)</label><input class="inp" readonly value="${waHook}" onclick="this.select();document.execCommand('copy');toast('Copied WhatsApp Webhook!')"></div>
        <div class="ff"><label>Email Webhook</label><input class="inp" readonly value="${emHook}" onclick="this.select();document.execCommand('copy');toast('Copied Email Webhook!')"></div>
      </div>
      <div class="card"><div class="card-h"><h3>Recent Webhook Events (Live)</h3></div>
        <table class="tbl"><thead><tr><th>Source</th><th>Event</th><th>Payload</th><th>Time</th></tr></thead>
        <tbody>${S.webhookLogs.map((l) => `<tr><td>${l.source}</td><td>${l.event_type}</td><td style="font-size:11px;color:var(--muted)">${JSON.stringify(l.payload || {}).slice(0, 90)}</td><td>${new Date(l.created_at).toLocaleTimeString()}</td></tr>`).join("")}</tbody></table>
      </div>`;
    } else if (S.settingsTab === "vars") {
      const vars = Array.isArray(s.dynamic_variables) ? s.dynamic_variables : [];
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Dynamic Variables</h3><button class="btn btn-p btn-sm" onclick="addDynVar()">+ Add Variable</button></div>
        ${vars.map((v, i) => `<div class="var-row"><input class="inp" value="${v.key}" data-vk="${i}"><input class="inp" value="${v.value}" data-vv="${i}"><button class="btn btn-d btn-sm" onclick="rmDynVar(${i})">×</button></div>`).join("") || `<div class="empty">No variables yet.</div>`}
        <button class="btn btn-p btn-sm" style="margin-top:10px" onclick="saveDynVars()">Save Variables</button></div>`;
    } else if (S.settingsTab === "products") {
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Products &amp; Public Forms</h3><button class="btn btn-p btn-sm" onclick="addProduct()">+ Add Product</button></div>
        <div class="grid-3">${S.products.map((p) => `<div class="card"><strong>${p.name}</strong><div style="color:#10b981;font-weight:700;margin-top:4px">${fmtMoney(p.price)}</div></div>`).join("") || `<div class="empty">No products yet.</div>`}</div></div>`;
    } else if (S.settingsTab === "team") {
      el.innerHTML = `<div class="card"><div class="card-h"><h3>Team Members</h3><button class="btn btn-p btn-sm" onclick="addTeamUser()">+ Add Member</button></div>
        ${S.users.map((u) => `<div style="padding:8px 0;border-bottom:1px solid var(--border)"><strong>${u.name}</strong> · ${u.email || ""} (${u.department || "Sales"})</div>`).join("") || `<div class="empty">No team members yet.</div>`}</div>`;
    } else {
      el.innerHTML = `<div class="card"><div class="card-h"><h3>General &amp; Lead Gatekeeping</h3></div>
        <div class="fgrid">
          <div class="ff"><label>Currency</label><select class="sel" id="wsCurr"><option value="INR" ${s.currency !== "USD" ? "selected" : ""}>INR (₹)</option><option value="USD" ${s.currency === "USD" ? "selected" : ""}>USD ($)</option></select></div>
          <div class="ff"><label>WhatsApp Lead Gatekeeping</label><select class="sel" id="wsAutoLead"><option value="false" ${!s.auto_create_lead_on_wa ? "selected" : ""}>Route unknown numbers to Inquiries (Recommended)</option><option value="true" ${s.auto_create_lead_on_wa ? "selected" : ""}>Auto-add every texter to Leads</option></select></div>
          <div class="ff full"><button class="btn btn-p btn-sm" style="justify-self:start" onclick="saveGeneralTab()">Save General Settings</button></div>
        </div></div>`;
    }
  }

  window.saveChannelTab = async (channelType, provider, existingId) => {
    let label = provider, config = {};
    if (provider === "evolution_api") {
      label = $("#evoLabel").value.trim() || "Personal WhatsApp";
      config = { evo_api_url: $("#evoUrl").value.trim(), evo_instance_name: $("#evoInst").value.trim(), evo_api_key: $("#evoKey").value.trim() };
    } else if (provider === "meta_cloud") {
      label = "Meta WABA";
      config = { wp_phone_id: $("#wabaPhone").value.trim(), wp_api_version: $("#wabaVer").value.trim(), wp_verify_token: $("#wabaVerify").value.trim(), wp_access_token: $("#wabaTok").value.trim() };
    } else {
      label = $("#mUser").value.trim() || "Primary Email";
      config = { mail_from_name: $("#mFrom").value.trim(), gmail_user: $("#mUser").value.trim(), gmail_app_password: $("#mPass").value.trim(), mail_webhook_url: $("#mHook").value.trim() };
    }
    if (existingId) await NexoraDB.update("nexora_channels", existingId, { label, provider, config, active: true });
    else await NexoraDB.insert("nexora_channels", { company_id: S.companyId, channel_type: channelType, provider, label, config, active: true, is_default: true });
    toast("Saved channel independently!"); syncAll();
  };
  window.saveAiTab = async () => {
    await NexoraDB.upsertSettings(S.companyId, { ai_provider: $("#aiProv").value, ai_model: $("#aiMod").value.trim(), ai_api_key: $("#aiKey").value.trim(), ai_knowledge_base: $("#aiKb").value.trim() });
    toast("AI Settings saved!"); syncAll();
  };
  window.saveGeneralTab = async () => {
    await NexoraDB.upsertSettings(S.companyId, { currency: $("#wsCurr").value, auto_create_lead_on_wa: $("#wsAutoLead").value === "true" });
    toast("General settings saved!"); syncAll();
  };
  window.addDynVar = async () => {
    const vars = [...(S.settings.dynamic_variables || []), { key: "company_name", value: "NexusCRM" }];
    await NexoraDB.upsertSettings(S.companyId, { dynamic_variables: vars }); syncAll();
  };
  window.rmDynVar = async (i) => {
    const vars = [...(S.settings.dynamic_variables || [])]; vars.splice(i, 1);
    await NexoraDB.upsertSettings(S.companyId, { dynamic_variables: vars }); syncAll();
  };
  window.saveDynVars = async () => {
    const ks = $$("[data-vk]").map((x) => x.value.trim()), vs = $$("[data-vv]").map((x) => x.value.trim());
    const vars = ks.map((k, i) => ({ key: k, value: vs[i] || "" })).filter((x) => x.key);
    await NexoraDB.upsertSettings(S.companyId, { dynamic_variables: vars }); toast("Variables saved!"); syncAll();
  };
  window.addProduct = async () => {
    const name = prompt("Product Name:"); if (!name) return;
    const price = +prompt("Price:", "2499") || 0;
    await NexoraDB.insert("nexora_products", { company_id: S.companyId, name, price }); toast("Product added"); syncAll();
  };
  window.addTeamUser = async () => {
    const name = prompt("Member Name:"); if (!name) return;
    const email = prompt("Email:", "");
    await NexoraDB.insert("nexora_users", { company_id: S.companyId, name, email }); toast("Member added"); syncAll();
  };

  // Topbar Add Lead + Notifications
  $("#btnAddLead").onclick = () => {
    openModal(`<h3>Add Qualified Lead</h3>
      <label>Full Name *</label><input id="nlName">
      <label>WhatsApp Phone</label><input id="nlPhone" placeholder="+919876543210">
      <label>Email</label><input id="nlEmail">
      <label>Deal Value</label><input id="nlVal" type="number" value="0">
      <div class="modal-ft"><button class="btn btn-g" onclick="closeModal()">Cancel</button><button class="btn btn-p" onclick="submitNewLead()">Save Lead</button></div>`);
  };
  window.submitNewLead = async () => {
    const name = $("#nlName").value.trim(); if (!name) return;
    const st = S.stages.find((s) => s.pipeline_id === S.activePipeId) || S.stages[0];
    await NexoraDB.createLead(S.companyId, {
      name, phone: $("#nlPhone").value.trim() || null, email: $("#nlEmail").value.trim() || null,
      deal_value: +$("#nlVal").value || 0, pipeline_id: st?.pipeline_id || null, stage_id: st?.id || null, source: "Manual"
    }, true);
    window.closeModal(); toast("Lead created!"); syncAll();
  };
  $("#bellBtn").onclick = (e) => {
    e.stopPropagation();
    $("#notifPanel").innerHTML = `<h4 style="font-size:13px;margin-bottom:8px">Notifications</h4>` +
      (S.notifications.map((n) => `<div style="padding:7px 0;border-bottom:1px solid var(--border);font-size:12px">${n.text}</div>`).join("") || `<div class="empty">No notifications</div>`);
    $("#notifPanel").classList.toggle("on");
  };
  document.addEventListener("click", (e) => { if (!e.target.closest("#notifPanel") && !e.target.closest("#bellBtn")) $("#notifPanel").classList.remove("on"); });

  syncAll();
})();
