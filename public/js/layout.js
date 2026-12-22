window.NexusUI = (function () {
  const THEME_KEY = "nexus_v7_theme";
  const COMP_KEY = "nexus_v7_company_id";
  const SIDE_KEY = "nexus_v7_side_hidden";

  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => ((window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹") + Number(n || 0).toLocaleString("en-IN");
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; } };

  function toast(msg, type = "ok") {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; document.body.appendChild(box); }
    const el = document.createElement("div"); el.className = "toast " + type; el.textContent = msg;
    box.appendChild(el); setTimeout(() => el.remove(), 3800);
  }

  function setBtnLoading(btn, loading, label) {
    if (!btn) return;
    if (loading) {
      btn.dataset._origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<i class="fas fa-circle-notch nx-spin"></i> ${esc(label || "Loading...")}`;
    } else {
      btn.disabled = false;
      if (btn.dataset._origHtml) btn.innerHTML = btn.dataset._origHtml;
    }
  }

  function skeletonRows(count = 4, cols = 5) {
    return Array.from({ length: count }).map(() =>
      `<tr>${Array.from({ length: cols }).map(() => `<td><div class="skel"></div></td>`).join("")}</tr>`
    ).join("");
  }

  function openModal(html) {
    let ov = document.getElementById("overlay");
    if (!ov) { ov = document.createElement("div"); ov.id = "overlay"; ov.className = "overlay"; ov.innerHTML = '<div class="modal" id="modal"></div>'; document.body.appendChild(ov); ov.onclick = (e) => { if (e.target.id === "overlay") closeModal(); }; }
    document.getElementById("modal").innerHTML = html; ov.classList.add("on");
  }
  function closeModal() { const ov = document.getElementById("overlay"); if (ov) ov.classList.remove("on"); }
  window.closeModal = closeModal;

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    document.body.classList.toggle("dark", t === "dark");
    localStorage.setItem(THEME_KEY, t);
    const b = document.getElementById("btnTheme");
    if (b) b.innerHTML = t === "light" ? '<i class="fas fa-moon"></i> Dark' : '<i class="fas fa-sun"></i> Light';
    window.dispatchEvent(new CustomEvent("nexus-theme-change", { detail: { theme: t } }));
  }

  async function openGlobalAddLeadModal(companyId) {
    const [pipes, stages, products] = await Promise.all([
      window.NexoraDB.fetchPipelines(companyId),
      window.NexoraDB.fetchStages(companyId),
      window.NexoraDB.fetchProducts(companyId)
    ]);
    const pipeOpts = pipes.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    const prodOpts = `<option value="">— None —</option>` + products.map((p) => `<option value="${p.id}" data-price="${p.price || 0}" data-name="${esc(p.name)}">${esc(p.name)} (${money(p.price)})</option>`).join("");

    openModal(`
      <div class="modal-h"><h3><i class="fas fa-user-plus" style="color:#6366f1"></i> Add New Lead</h3><button class="btn btn-g btn-sm" onclick="closeModal()"><i class="fas fa-times"></i></button></div>
      <form id="globalAddLeadForm" style="display:grid;gap:10px;margin-top:10px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Pipeline *</label><select class="inp" id="glPipe" required>${pipeOpts || '<option value="">No pipeline</option>'}</select></div>
          <div><label class="lbl">Stage *</label><select class="inp" id="glStage" required></select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Lead Name *</label><input class="inp" id="glName" required placeholder="e.g. Rahul Sharma"></div>
          <div><label class="lbl">Phone / WhatsApp</label><input class="inp" id="glPhone" placeholder="+91 9876543210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Email</label><input class="inp" type="email" id="glEmail" placeholder="name@company.com"></div>
          <div><label class="lbl">Product</label><select class="inp" id="glProd">${prodOpts}</select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label class="lbl">Deal Value (₹)</label><input class="inp" type="number" id="glVal" value="0"></div>
          <div><label class="lbl">Source</label><input class="inp" id="glSource" value="Manual"></div>
        </div>
        <div><label class="lbl">Notes</label><textarea class="inp" id="glNotes" rows="2" placeholder="Optional notes..."></textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
          <button type="button" class="btn btn-g" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-p" id="glSubmitBtn"><i class="fas fa-plus"></i> Create Lead</button>
        </div>
      </form>
    `);

    const pipeSel = document.getElementById("glPipe");
    const stageSel = document.getElementById("glStage");
    const prodSel = document.getElementById("glProd");
    const valInp = document.getElementById("glVal");

    const syncStages = () => {
      const pid = pipeSel.value;
      const filtered = stages.filter((s) => s.pipeline_id === pid).sort((a, b) => (a.position || 0) - (b.position || 0));
      stageSel.innerHTML = filtered.length
        ? filtered.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")
        : `<option value="">Default Stage</option>`;
    };
    pipeSel.onchange = syncStages;
    syncStages();

    prodSel.onchange = () => {
      const opt = prodSel.selectedOptions[0];
      if (opt && opt.dataset.price && Number(opt.dataset.price) > 0) valInp.value = opt.dataset.price;
    };

    document.getElementById("globalAddLeadForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("glSubmitBtn");
      setBtnLoading(btn, true, "Saving...");
      try {
        const opt = prodSel.selectedOptions[0];
        const created = await window.NexoraDB.createLead(companyId, {
          pipeline_id: pipeSel.value || null,
          stage_id: stageSel.value || null,
          name: document.getElementById("glName").value.trim(),
          phone: document.getElementById("glPhone").value.trim(),
          email: document.getElementById("glEmail").value.trim(),
          product_id: prodSel.value || null,
          product_name: opt?.dataset?.name || "",
          deal_value: Number(valInp.value || 0),
          source: document.getElementById("glSource").value.trim() || "Manual",
          notes: document.getElementById("glNotes").value.trim()
        });
        toast("Lead added to pipeline!");
        closeModal();
        window.dispatchEvent(new CustomEvent("nexus-lead-created", { detail: created }));
      } catch (err) {
        toast("Error: " + err.message, "err");
        setBtnLoading(btn, false);
      }
    };
  }

  async function bootPage(activePage, pageTitle) {
    const mode = window.NexoraDB.init();
    applyTheme(localStorage.getItem(THEME_KEY) || "light");

    const sideEl = document.getElementById("appSidebar");
    if (sideEl) {
      sideEl.className = "side";
      sideEl.innerHTML = `
        <a class="brand" href="index.html"><div class="brand-mark">N</div><div class="brand-name">Nexus<span>CRM</span></div></a>
        <button class="side-add-btn" id="btnGlobalAddLead"><i class="fas fa-plus"></i> Add Lead</button>
        <div class="nav-grp">Operate</div>
        <nav class="nav">
          <a class="nav-item ${activePage === "dashboard" ? "on" : ""}" href="index.html"><i class="fas fa-th-large"></i> Dashboard</a>
          <a class="nav-item ${activePage === "pipelines" ? "on" : ""}" href="pipelines.html"><i class="fas fa-columns"></i> Pipelines</a>
          <a class="nav-item ${activePage === "form-builder" ? "on" : ""}" href="form-builder.html"><i class="fas fa-wpforms"></i> Form Builder</a>
          <a class="nav-item ${activePage === "leads" ? "on" : ""}" href="leads.html"><i class="fas fa-database"></i> Lead DB</a>
        </nav>
        <div class="nav-grp">Communicate</div>
        <nav class="nav">
          <a class="nav-item ${activePage === "wa-inbox" ? "on" : ""}" href="wa-inbox.html"><i class="fab fa-whatsapp"></i> WABA Inbox</a>
          <a class="nav-item ${activePage === "email-inbox" ? "on" : ""}" href="email-inbox.html"><i class="fas fa-envelope"></i> Email Inbox</a>
        </nav>
        <div class="nav-grp">Automation</div>
        <nav class="nav">
          <a class="nav-item ${activePage === "templates" ? "on" : ""}" href="templates.html"><i class="fas fa-file-alt"></i> Templates</a>
          <a class="nav-item ${activePage === "workflows" ? "on" : ""}" href="workflows.html"><i class="fas fa-project-diagram"></i> Workflows</a>
          <a class="nav-item ${activePage === "support" ? "on" : ""}" href="support.html"><i class="fas fa-headset"></i> Support</a>
        </nav>
        <div class="side-foot">
          <a class="nav-item ${activePage === "settings" ? "on" : ""}" href="settings.html"><i class="fas fa-cog"></i> Settings</a>
        </div>`;
    }

    const shell = document.querySelector(".shell");
    const applySideState = (hidden) => {
      if (shell) shell.classList.toggle("side-hidden", hidden);
      localStorage.setItem(SIDE_KEY, hidden ? "1" : "0");
    };
    applySideState(localStorage.getItem(SIDE_KEY) === "1");

    const topEl = document.getElementById("appTopbar");
    if (topEl) {
      topEl.className = "topbar";
      topEl.innerHTML = `
        <button class="btn btn-g btn-sm" id="btnToggleSide" title="Hide / Show Menu"><i class="fas fa-bars"></i></button>
        <h1>${esc(pageTitle)}</h1>
        <span class="mode-pill" id="compBadge">Workspace</span>
        <span class="mode-pill ${mode === "supabase" ? "live" : "demo"}">${mode === "supabase" ? "Live Supabase" : "Demo Mode"}</span>
        <div class="top-actions">
          <button class="btn btn-g btn-sm" id="btnTheme"></button>
        </div>`;
      applyTheme(localStorage.getItem(THEME_KEY) || "light");
      document.getElementById("btnTheme").onclick = () => applyTheme(document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light");
      document.getElementById("btnToggleSide").onclick = () => applySideState(!(localStorage.getItem(SIDE_KEY) === "1"));
    }

    let companies = [];
    try {
      companies = await window.NexoraDB.fetchCompanies();
      if (!companies.length) {
        const c = await window.NexoraDB.createCompany({ name: "NexusCRM Workspace", industry: "Universal", plan: "Pro" });
        if (c) companies = [c];
      }
    } catch (err) { toast("Supabase error: " + err.message, "err"); }

    let companyId = localStorage.getItem(COMP_KEY);
    if (!companyId || !companies.some((c) => c.id === companyId)) {
      companyId = companies[0]?.id || null;
      if (companyId) localStorage.setItem(COMP_KEY, companyId);
    }
    const comp = companies.find((c) => c.id === companyId);
    const badge = document.getElementById("compBadge");
    if (badge && comp) badge.textContent = comp.name;

    const addBtn = document.getElementById("btnGlobalAddLead");
    if (addBtn && companyId) addBtn.onclick = () => openGlobalAddLeadModal(companyId);

    return { companyId, companies, mode, openGlobalAddLeadModal: () => openGlobalAddLeadModal(companyId), setCompanyId: (id) => { localStorage.setItem(COMP_KEY, id); location.reload(); } };
  }

  return { esc, money, fmtTime, toast, setBtnLoading, skeletonRows, openModal, closeModal, bootPage, applyTheme };
})();
