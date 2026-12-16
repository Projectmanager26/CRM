/**
 * NEXORA CRM V0.1 — Application Controller
 */
(function () {
  const state = {
    stages: [],
    leads: [],
    currentView: "dashboard",
    selectedLeadId: null,
    draggedLeadId: null
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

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
    setTimeout(() => el.remove(), 3200);
  }

  function formatDate(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch { return iso; }
  }

  function updateModePill() {
    const mode = window.NexoraDB.getMode();
    const pill = $("#modePill");
    if (mode === "supabase") {
      pill.className = "mode-pill live";
      pill.innerHTML = '<span class="mode-dot"></span> Live Supabase';
    } else {
      pill.className = "mode-pill demo";
      pill.innerHTML = '<span class="mode-dot"></span> Demo Mode · Connect DB';
    }
  }

  async function loadAllData(showToast = false) {
    try {
      const [stages, leads] = await Promise.all([
        window.NexoraDB.fetchStages(),
        window.NexoraDB.fetchLeads()
      ]);
      state.stages = stages;
      state.leads = leads;
      populateStageSelects();
      renderCurrentView();
      if (showToast) toast("Data synced");
    } catch (err) {
      console.error(err);
      toast("Database error: " + (err.message || err), "error");
    }
  }

  function populateStageSelects() {
    const filterEl = $("#filterStage");
    const modalEl = $("#leadStage");
    const prevFilter = filterEl.value;
    filterEl.innerHTML = '<option value="">All Stages</option>' +
      state.stages.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
    filterEl.value = prevFilter;

    modalEl.innerHTML = state.stages.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
  }

  function switchView(viewName) {
    state.currentView = viewName;
    $$(".nav-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.view === viewName));
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + viewName));
    const titles = {
      dashboard: "Overview Dashboard",
      pipeline: "Sales Pipeline",
      leads: "All Leads",
      forms: "Lead Capture Form",
      settings: "Workspace & Supabase Settings",
      roadmap: "Upcoming Modules"
    };
    $("#pageTitle").textContent = titles[viewName] || "NEXORA CRM";
    renderCurrentView();
  }

  function renderCurrentView() {
    if (state.currentView === "dashboard") renderDashboard();
    if (state.currentView === "pipeline") renderPipeline();
    if (state.currentView === "leads") renderLeadsTable();
    if (state.currentView === "forms") renderFormBuilderInfo();
    if (state.currentView === "settings") renderSettings();
  }

  function getStageName(stageId) {
    const st = state.stages.find(s => s.id === stageId);
    return st ? st.name : "Unassigned";
  }

  function renderDashboard() {
    const total = state.leads.length;
    const newStage = state.stages[0];
    const wonStage = state.stages.find(s => s.name.toLowerCase().includes("won")) || state.stages[state.stages.length - 1];
    const qualifiedStage = state.stages.find(s => s.name.toLowerCase().includes("qualified"));

    const newCount = newStage ? state.leads.filter(l => l.stage_id === newStage.id).length : 0;
    const qualCount = qualifiedStage ? state.leads.filter(l => l.stage_id === qualifiedStage.id).length : 0;
    const wonLeads = wonStage ? state.leads.filter(l => l.stage_id === wonStage.id) : [];
    const wonRev = wonLeads.reduce((sum, l) => sum + Number(l.deal_value || 0), 0);
    const totalPipelineVal = state.leads.reduce((sum, l) => sum + Number(l.deal_value || 0), 0);
    const convRate = total > 0 ? ((wonLeads.length / total) * 100).toFixed(1) : "0.0";

    $("#kpiTotal").textContent = total;
    $("#kpiTotalSub").textContent = "Pipeline value: " + currency(totalPipelineVal);
    $("#kpiNew").textContent = newCount;
    $("#kpiQualified").textContent = qualCount;
    $("#kpiConversion").textContent = convRate + "%";
    $("#kpiRevenue").textContent = currency(wonRev);

    // Stage breakdown bars
    const barsEl = $("#stageBreakdown");
    if (!state.stages.length) {
      barsEl.innerHTML = '<div class="empty-state">No pipeline stages found. Run supabase/schema.sql first.</div>';
    } else {
      barsEl.innerHTML = state.stages.map(st => {
        const stLeads = state.leads.filter(l => l.stage_id === st.id);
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
    }

    // Recent leads
    const recentEl = $("#recentLeadsList");
    const recent = state.leads.slice(0, 6);
    if (!recent.length) {
      recentEl.innerHTML = '<div class="empty-state">No leads yet. Click "+ New Lead" to add one.</div>';
    } else {
      recentEl.innerHTML = recent.map(l => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #f1f5f9; cursor:pointer;" data-open-lead="${l.id}">
          <div>
            <div style="font-weight:700;">${escapeHtml(l.name)}</div>
            <div style="font-size:12px; color:#64748b;">${escapeHtml(l.source)} · ${escapeHtml(getStageName(l.stage_id))}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700;">${currency(l.deal_value)}</div>
            <span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span>
          </div>
        </div>`).join("");

      recentEl.querySelectorAll("[data-open-lead]").forEach(el => {
        el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead));
      });
    }
  }

  function renderPipeline() {
    const board = $("#kanbanBoard");
    if (!state.stages.length) {
      board.innerHTML = '<div class="empty-state">No stages found. Run <code>supabase/schema.sql</code> in Supabase SQL Editor.</div>';
      return;
    }

    board.innerHTML = state.stages.map(st => {
      const colLeads = state.leads.filter(l => l.stage_id === st.id);
      const colSum = colLeads.reduce((s, l) => s + Number(l.deal_value || 0), 0);
      const cardsHtml = colLeads.map(l => `
        <div class="lead-card" draggable="true" data-lead-id="${l.id}">
          <div class="lead-card-top">
            <div class="lead-name">${escapeHtml(l.name)}</div>
            <span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span>
          </div>
          <div class="lead-meta">
            ${l.phone ? `<span>📞 ${escapeHtml(l.phone)}</span>` : ""}
            <span>🏷️ ${escapeHtml(l.source || "Manual")} · 👤 ${escapeHtml(l.assigned_to || "Unassigned")}</span>
          </div>
          <div class="lead-card-footer">
            <span class="deal-val">${currency(l.deal_value)}</span>
            <button class="btn btn-sm" data-open-lead="${l.id}">Details</button>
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

    // Bind drag-and-drop
    board.querySelectorAll(".lead-card").forEach(card => {
      card.addEventListener("dragstart", () => {
        state.draggedLeadId = card.dataset.leadId;
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        state.draggedLeadId = null;
      });
    });

    board.querySelectorAll("[data-open-lead]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openLeadDrawer(btn.dataset.openLead);
      });
    });

    board.querySelectorAll(".kanban-col").forEach(col => {
      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        col.classList.add("drag-over");
      });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const targetStageId = col.dataset.stageId;
        const leadId = state.draggedLeadId;
        if (!leadId || !targetStageId) return;
        const lead = state.leads.find(l => l.id === leadId);
        if (!lead || lead.stage_id === targetStageId) return;

        const oldStageName = getStageName(lead.stage_id);
        const newStageName = getStageName(targetStageId);
        lead.stage_id = targetStageId;
        renderPipeline();

        try {
          await window.NexoraDB.updateLead(leadId, { stage_id: targetStageId });
          await window.NexoraDB.addActivity(leadId, "stage_change", `Moved from "${oldStageName}" to "${newStageName}"`);
          toast(`Moved ${lead.name} → ${newStageName}`);
        } catch (err) {
          toast("Failed to move lead: " + err.message, "error");
          loadAllData();
        }
      });
    });
  }

  function renderLeadsTable() {
    const q = ($("#searchLeads").value || "").toLowerCase().trim();
    const stFilter = $("#filterStage").value;
    const prioFilter = $("#filterPriority").value;

    const filtered = state.leads.filter(l => {
      const matchQ = !q || [l.name, l.phone, l.email, l.source, l.assigned_to].some(v => String(v || "").toLowerCase().includes(q));
      const matchSt = !stFilter || l.stage_id === stFilter;
      const matchPr = !prioFilter || l.priority === prioFilter;
      return matchQ && matchSt && matchPr;
    });

    const tbody = $("#leadsTableBody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No matching leads found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(l => {
      const cleanPhone = String(l.phone || "").replace(/[^0-9]/g, "");
      const waHref = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent("Hello " + l.name + ", following up on your inquiry.")}` : "";
      const mailHref = l.email ? `mailto:${l.email}?subject=${encodeURIComponent("Following up on your inquiry")}` : "";
      return `
        <tr>
          <td>
            <div style="font-weight:700; cursor:pointer; color:var(--brand);" data-open-lead="${l.id}">${escapeHtml(l.name)}</div>
            <div style="font-size:12px; color:#64748b;">${escapeHtml(l.email || l.phone || "-")}</div>
          </td>
          <td>${escapeHtml(getStageName(l.stage_id))}</td>
          <td><span class="badge badge-${escapeHtml(l.priority)}">${escapeHtml(l.priority)}</span></td>
          <td style="font-weight:700;">${currency(l.deal_value)}</td>
          <td>${escapeHtml(l.source || "Manual")}</td>
          <td>
            <div class="quick-links">
              ${waHref ? `<a class="icon-chip wa" href="${waHref}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
              ${mailHref ? `<a class="icon-chip mail" href="${mailHref}">Email</a>` : ""}
            </div>
          </td>
          <td>
            <button class="btn btn-sm" data-open-lead="${l.id}">Open</button>
          </td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-open-lead]").forEach(el => {
      el.addEventListener("click", () => openLeadDrawer(el.dataset.openLead));
    });
  }

  function renderFormBuilderInfo() {
    const baseUrl = window.location.origin + window.location.pathname.replace(/index\.html$/, "");
    const formUrl = baseUrl + "form.html?source=Website%20Form";
    $("#directFormUrl").textContent = formUrl;
    $("#iframeEmbedCode").textContent = `<iframe
  src="${formUrl}"
  width="100%"
  height="580"
  style="border:1px solid #e2e8f0; border-radius:12px;"
  frameborder="0">
</iframe>`;
  }

  function renderSettings() {
    const creds = window.NexoraDB.getCredentials();
    $("#cfgSupabaseUrl").value = creds.url;
    $("#cfgSupabaseKey").value = creds.key;
  }

  // Modal: Add / Edit Lead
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

  function closeLeadModal() {
    $("#leadModalOverlay").classList.remove("open");
  }

  async function saveLeadForm(e) {
    e.preventDefault();
    const id = $("#leadId").value;
    const stageId = $("#leadStage").value;
    const stageObj = state.stages.find(s => s.id === stageId);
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
        toast("New lead created");
      }
      closeLeadModal();
      await loadAllData();
      if (state.selectedLeadId && id === state.selectedLeadId) {
        openLeadDrawer(id);
      }
    } catch (err) {
      toast("Save failed: " + err.message, "error");
    }
  }

  // Slide-over Drawer: Lead Details & Timeline (on-click activity fetch!)
  async function openLeadDrawer(leadId) {
    const lead = state.leads.find(l => l.id === leadId);
    if (!lead) return;
    state.selectedLeadId = leadId;
    $("#drawerLeadName").textContent = lead.name;
    $("#drawerLeadMeta").innerHTML = `
      <span class="badge badge-${escapeHtml(lead.priority)}">${escapeHtml(lead.priority)}</span>
      <span style="margin-left:8px; font-weight:700;">${currency(lead.deal_value)}</span>
      <span style="margin-left:8px; color:#64748b;">${escapeHtml(getStageName(lead.stage_id))}</span>
    `;
    $("#drawerInfo").innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:13px; background:#f8fafc; padding:12px; border-radius:10px; border:1px solid var(--border);">
        <div><span style="color:#64748b; display:block; font-size:11px;">Phone</span>${escapeHtml(lead.phone || "-")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Email</span>${escapeHtml(lead.email || "-")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Source</span>${escapeHtml(lead.source || "Manual")}</div>
        <div><span style="color:#64748b; display:block; font-size:11px;">Assigned To</span>${escapeHtml(lead.assigned_to || "Unassigned")}</div>
        <div style="grid-column:1/-1;"><span style="color:#64748b; display:block; font-size:11px;">Notes</span>${escapeHtml(lead.notes || "No notes added.")}</div>
      </div>
    `;
    $("#activityList").innerHTML = '<div class="empty-state" style="padding:14px;">Loading timeline...</div>';
    $("#leadDrawerOverlay").classList.add("open");

    try {
      const acts = await window.NexoraDB.fetchActivities(leadId);
      renderTimeline(acts);
    } catch (err) {
      $("#activityList").innerHTML = '<div class="empty-state">Failed to load activities.</div>';
    }
  }

  function renderTimeline(acts) {
    const el = $("#activityList");
    if (!acts.length) {
      el.innerHTML = '<div class="empty-state" style="padding:14px;">No activity logged yet.</div>';
      return;
    }
    el.innerHTML = acts.map(a => `
      <div class="timeline-item">
        <div class="timeline-meta">
          <span class="timeline-type">${escapeHtml(a.type)}</span>
          <span>${formatDate(a.created_at)}</span>
        </div>
        <div>${escapeHtml(a.content)}</div>
      </div>
    `).join("");
  }

  function exportCsv() {
    const headers = ["Name", "Phone", "Email", "Stage", "Priority", "Deal Value", "Source", "Assigned To", "Created At"];
    const rows = state.leads.map(l => [
      l.name, l.phone, l.email, getStageName(l.stage_id), l.priority, l.deal_value, l.source, l.assigned_to, l.created_at
    ].map(v => '"' + String(v || "").replace(/"/g, '""') + '"').join(","));
    const csv = [headers.join(","), ...rows].join("
");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nexora-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported leads CSV");
  }

  // Event Wiring
  function bindEvents() {
    $$(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.classList.contains("locked")) {
          toast("Planned for Phase 2+ — focus on V0.1 core first!", "success");
          return;
        }
        switchView(btn.dataset.view);
      });
    });

    $("#modePill").addEventListener("click", () => switchView("settings"));
    $("#btnRefresh").addEventListener("click", () => loadAllData(true));
    $("#btnAddLead").addEventListener("click", () => openLeadModal(null));
    $("#btnCloseModal").addEventListener("click", closeLeadModal);
    $("#btnCancelModal").addEventListener("click", closeLeadModal);
    $("#leadForm").addEventListener("submit", saveLeadForm);

    $("#btnCloseDrawer").addEventListener("click", () => $("#leadDrawerOverlay").classList.remove("open"));
    $("#leadDrawerOverlay").addEventListener("click", (e) => {
      if (e.target.id === "leadDrawerOverlay") $("#leadDrawerOverlay").classList.remove("open");
    });

    $("#btnEditDrawerLead").addEventListener("click", () => {
      const lead = state.leads.find(l => l.id === state.selectedLeadId);
      if (lead) openLeadModal(lead);
    });

    $("#btnDeleteDrawerLead").addEventListener("click", async () => {
      const lead = state.leads.find(l => l.id === state.selectedLeadId);
      if (!lead) return;
      try {
        await window.NexoraDB.deleteLead(lead.id);
        $("#leadDrawerOverlay").classList.remove("open");
        toast("Lead deleted");
        await loadAllData();
      } catch (err) {
        toast("Delete failed: " + err.message, "error");
      }
    });

    $("#activityForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const content = $("#activityContent").value.trim();
      const type = $("#activityType").value;
      if (!content || !state.selectedLeadId) return;
      try {
        await window.NexoraDB.addActivity(state.selectedLeadId, type, content);
        $("#activityContent").value = "";
        const acts = await window.NexoraDB.fetchActivities(state.selectedLeadId);
        renderTimeline(acts);
        toast("Activity logged");
      } catch (err) {
        toast("Failed to log activity", "error");
      }
    });

    $("#searchLeads").addEventListener("input", renderLeadsTable);
    $("#filterStage").addEventListener("change", renderLeadsTable);
    $("#filterPriority").addEventListener("change", renderLeadsTable);
    $("#btnExportCsv").addEventListener("click", exportCsv);

    $("#btnCopyEmbed").addEventListener("click", () => {
      navigator.clipboard.writeText($("#iframeEmbedCode").textContent);
      toast("Embed code copied!");
    });
    $("#btnCopyFormUrl").addEventListener("click", () => {
      navigator.clipboard.writeText($("#directFormUrl").textContent);
      toast("Direct Form URL copied!");
    });

    $("#settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = $("#cfgSupabaseUrl").value.trim();
      const key = $("#cfgSupabaseKey").value.trim();
      window.NexoraDB.saveCredentials(url, key);
      updateModePill();
      if (url && key) {
        const res = await window.NexoraDB.testConnection();
        toast(res.message, res.ok ? "success" : "error");
      } else {
        toast("Switched to Demo Mode");
      }
      await loadAllData();
    });

    $("#btnResetDemo").addEventListener("click", async () => {
      window.NexoraDB.resetDemoData();
      toast("Demo data reset");
      await loadAllData();
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    window.NexoraDB.init();
    updateModePill();
    bindEvents();
    await loadAllData();
  });
})();
