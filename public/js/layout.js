window.NexusUI = (function () {
  const THEME_KEY = "nexus_v7_theme";
  const COMP_KEY = "nexus_v7_company_id";

  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const money = (n) => ((window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹") + Number(n || 0).toLocaleString("en-IN");
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; } };

  function toast(msg, type = "ok") {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; document.body.appendChild(box); }
    const el = document.createElement("div"); el.className = "toast " + type; el.textContent = msg;
    box.appendChild(el); setTimeout(() => el.remove(), 3800);
  }

  function openModal(html) {
    let ov = document.getElementById("overlay");
    if (!ov) { ov = document.createElement("div"); ov.id = "overlay"; ov.className = "overlay"; ov.innerHTML = '<div class="modal" id="modal"></div>'; document.body.appendChild(ov); ov.onclick = (e) => { if (e.target.id === "overlay") closeModal(); }; }
    document.getElementById("modal").innerHTML = html; ov.classList.add("on");
  }
  function closeModal() { const ov = document.getElementById("overlay"); if (ov) ov.classList.remove("on"); }
  window.closeModal = closeModal;

  async function bootPage(activePage, pageTitle) {
    const mode = window.NexoraDB.init();
    const applyTheme = (t) => {
      document.documentElement.setAttribute("data-theme", t);
      localStorage.setItem(THEME_KEY, t);
      const b = document.getElementById("btnTheme");
      if (b) b.innerHTML = t === "light" ? '<i class="fas fa-moon"></i> Dark' : '<i class="fas fa-sun"></i> Light';
    };

    const sideEl = document.getElementById("appSidebar");
    if (sideEl) {
      sideEl.className = "side";
      sideEl.innerHTML = `
        <a class="brand" href="index.html"><div class="brand-mark">N</div><div class="brand-name">Nexus<span>CRM</span></div></a>
        <div class="nav-grp">Operate</div>
        <nav class="nav">
          <a class="nav-item ${activePage === "dashboard" ? "on" : ""}" href="index.html"><i class="fas fa-th-large"></i> Dashboard</a>
          <a class="nav-item ${activePage === "pipelines" ? "on" : ""}" href="pipelines.html"><i class="fas fa-columns"></i> Pipelines</a>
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

    const topEl = document.getElementById("appTopbar");
    if (topEl) {
      topEl.className = "topbar";
      topEl.innerHTML = `
        <h1>${esc(pageTitle)}</h1>
        <span class="mode-pill" id="compBadge">Workspace</span>
        <span class="mode-pill ${mode === "supabase" ? "live" : "demo"}">${mode === "supabase" ? "Live Supabase" : "Demo Mode"}</span>
        <div class="top-actions">
          <button class="btn btn-g btn-sm" id="btnTheme"></button>
        </div>`;
      applyTheme(localStorage.getItem(THEME_KEY) || "light");
      document.getElementById("btnTheme").onclick = () => applyTheme(document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light");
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

    return { companyId, companies, mode, setCompanyId: (id) => { localStorage.setItem(COMP_KEY, id); location.reload(); } };
  }

  return { esc, money, fmtTime, toast, openModal, closeModal, bootPage };
})();
