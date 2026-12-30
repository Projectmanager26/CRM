/* NexusCRM V8.0 — Shared Layout Shell, Theme, Accent, Modals, Toasts & Global Add Lead */
window.NexusUI = (function () {
  const THEME_KEY = "nexus_v8_theme";
  const ACCENT_KEY = "nexus_v8_accent";
  const COMP_KEY = "nexus_v7_company_id";
  const SIDE_KEY = "nexus_v8_side_hidden";
  const TOKEN_KEY = "nexus_auth_token";
  const USER_KEY = "nexus_auth_user";

  const getToken = () => localStorage.getItem(TOKEN_KEY) || "";
  const getCachedUser = () => { try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; } };
  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem("nexus_comps_cache");
    location.href = "login.html";
  };
  const authFetch = (url, opts = {}) => {
    const t = getToken();
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    if (t) headers.Authorization = `Bearer ${t}`;
    return fetch(url, { ...opts, headers });
  };
  window.NexusAuth = { getToken, getCachedUser, logout, authFetch };

  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  // Allow only harmless inline formatting tags (<b>, <strong>, <i>, <code>) in activity/notification strings
  const sanitizeHtml = (s) => esc(s).replace(/&lt;(\/?(?:b|strong|i|code))&gt;/gi, "<$1>");
  const money = (n) => ((window.NEXORA_CONFIG && window.NEXORA_CONFIG.CURRENCY_SYMBOL) || "₹") + Number(n || 0).toLocaleString("en-IN");
  const num = (n) => Number(n || 0).toLocaleString("en-IN");
  const initials = (n) => String(n || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; } };
  const timeAgo = (iso) => {
    const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (Number.isNaN(s) || s < 0) return "just now";
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    if (s < 2592000) return Math.floor(s / 86400) + "d ago";
    return fmtTime(iso);
  };
  const icon = (name, cls = "") => (window.NexusIcons ? window.NexusIcons(name, cls) : "");

  function toast(msg, type = "ok") {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; document.body.appendChild(box); }
    const el = document.createElement("div");
    el.className = "toast " + (type === "err" ? "err" : type === "info" ? "info" : "ok");
    el.innerHTML = `<span>${type === "err" ? "⚠️" : type === "info" ? "ℹ️" : "✅"}</span><span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateX(24px)"; el.style.transition = ".22s"; setTimeout(() => el.remove(), 240); }, 3200);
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

  function openModal(arg, opts) {
    let ov = document.getElementById("overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "overlay";
      ov.className = "modal-overlay";
      ov.innerHTML = '<div class="modal" id="modal"></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", (e) => { if (e.target.id === "overlay") closeModal(); });
    }
    const modal = document.getElementById("modal");
    if (typeof arg === "object" && arg !== null) {
      modal.style.maxWidth = (arg.width || 560) + "px";
      modal.classList.remove("pad");
      modal.innerHTML = `
        <div class="modal-head"><h3>${esc(arg.title || "")}</h3><button class="btn icon ghost" onclick="closeModal()">${icon("x")}</button></div>
        <div class="modal-body">${arg.body || ""}</div>
        ${arg.footer ? `<div class="modal-foot">${arg.footer}</div>` : ""}`;
      ov.classList.add("open", "on");
      if (typeof arg.onMount === "function") arg.onMount(modal);
    } else {
      modal.style.maxWidth = (opts?.width || 540) + "px";
      modal.classList.add("pad");
      modal.innerHTML = arg;
      ov.classList.add("open", "on");
    }
  }
  function closeModal() {
    const ov = document.getElementById("overlay");
    if (ov) ov.classList.remove("open", "on");
  }
  window.closeModal = closeModal;
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    document.body.classList.toggle("dark", t === "dark");
    localStorage.setItem(THEME_KEY, t);
    const b = document.getElementById("btnTheme");
    if (b) b.innerHTML = t === "light" ? icon("moon") : icon("sun");
    window.dispatchEvent(new CustomEvent("nexus-theme-change", { detail: { theme: t } }));
  }

  function applyAccent(hex) {
    if (!hex) return;
    document.documentElement.style.setProperty("--primary", hex);
    localStorage.setItem(ACCENT_KEY, hex);
  }

  function lockedState({ title, message, ctaLabel, ctaHref, iconName = "product" }) {
    return `<div class="locked">
      <div style="display:inline-grid;place-items:center;width:52px;height:52px;border-radius:14px;background:var(--surface);border:1px solid var(--border);color:var(--primary)">${icon(iconName)}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      ${ctaHref ? `<a class="btn primary" href="${ctaHref}">${icon("plus")} ${esc(ctaLabel || "Get Started")}</a>` : ""}
    </div>`;
  }

  function emptyState(title, message, iconName = "forms", actionHtml = "") {
    return `<div class="empty">
      <div style="display:inline-flex;color:var(--text-dim);margin-bottom:10px">${icon(iconName)}</div>
      <h3>${esc(title)}</h3>
      <p style="font-size:13px;margin-bottom:16px">${esc(message)}</p>
      ${actionHtml}
    </div>`;
  }

  async function openGlobalAddLeadModal(companyId) {
    const [products, pipes, stages, users, sources, campaigns] = await Promise.all([
      window.NexoraDB.fetchProducts(companyId),
      window.NexoraDB.fetchPipelines(companyId),
      window.NexoraDB.fetchStages(companyId),
      window.NexoraDB.fetchUsers(companyId),
      window.NexoraDB.fetchSources(companyId),
      window.NexoraDB.fetchMarketingCampaigns(companyId)
    ]);
    if (!products.length) {
      toast("Add a product first before creating leads.", "err");
      location.href = "products.html";
      return;
    }
    if (!pipes.length) {
      toast("Create a pipeline first before creating leads.", "err");
      location.href = "pipelines.html";
      return;
    }
    const prodOpts = products.map((p) => `<option value="${p.id}" data-price="${p.price || 0}" data-name="${esc(p.name)}">${esc(p.name)} (${money(p.price)})</option>`).join("");
    const userOpts = `<option value="">Auto-assign (use rules)</option>` + users.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join("");
    const srcList = sources.filter((s) => s.active !== false);
    const srcOpts = srcList.map((s) => `<option value="${s.id}" data-name="${esc(s.name)}">${esc(s.name)}</option>`).join("") || `<option value="" data-name="Unknown">Unknown</option>`;
    const campOpts = `<option value="">— None —</option>` + campaigns.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");

    openModal({
      title: "Add New Deal / Lead",
      width: 580,
      body: `<form id="globalAddLeadForm">
        <div class="grid g2">
          <label class="field"><span>Product <span class="req">*</span></span><select class="select" id="glProd">${prodOpts}</select></label>
          <label class="field"><span>Pipeline <span class="req">*</span></span><select class="select" id="glPipe"></select></label>
        </div>
        <div class="grid g2">
          <label class="field"><span>Stage <span class="req">*</span></span><select class="select" id="glStage"></select></label>
          <label class="field"><span>Owner</span><select class="select" id="glOwner">${userOpts}</select></label>
        </div>
        <div class="grid g2">
          <label class="field"><span>Name / Deal Title <span class="req">*</span></span><input class="input" id="glName" required placeholder="e.g. Rahul Sharma — Starter"></label>
          <label class="field"><span>Phone / WhatsApp</span><input class="input" id="glPhone" placeholder="+91 9876543210"></label>
        </div>
        <div class="grid g2">
          <label class="field"><span>Email</span><input class="input" type="email" id="glEmail" placeholder="name@company.com"></label>
          <label class="field"><span>Company</span><input class="input" id="glCompany" placeholder="Company name"></label>
        </div>
        <div class="grid g2">
          <label class="field"><span>Source</span><select class="select" id="glSource">${srcOpts}</select></label>
          <label class="field"><span>Campaign (optional)</span><select class="select" id="glCamp">${campOpts}</select></label>
        </div>
        <div class="grid g2">
          <label class="field"><span>Deal Value</span><input class="input" type="number" id="glVal" value="0" min="0"></label>
          <label class="field"><span>Country</span><input class="input" id="glCountry" placeholder="IN / US / GB"></label>
        </div>
        <label class="field"><span>Notes</span><textarea class="textarea" id="glNotes" style="min-height:60px"></textarea></label>
      </form>`,
      footer: `<button type="button" class="btn" onclick="closeModal()">Cancel</button>
               <button type="button" class="btn primary" id="glSubmitBtn">${icon("plus")} Create Deal</button>`,
      onMount: () => {
        const prodSel = document.getElementById("glProd");
        const pipeSel = document.getElementById("glPipe");
        const stageSel = document.getElementById("glStage");
        const valInp = document.getElementById("glVal");

        const syncStages = () => {
          const filtered = stages.filter((s) => s.pipeline_id === pipeSel.value).sort((a, b) => (a.position || 0) - (b.position || 0));
          stageSel.innerHTML = filtered.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("") || `<option value="">—</option>`;
        };
        const syncPipes = () => {
          const filtered = pipes.filter((p) => p.product_id === prodSel.value || !p.product_id);
          pipeSel.innerHTML = filtered.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("") || `<option value="">No pipeline</option>`;
          const opt = prodSel.selectedOptions[0];
          if (opt && Number(opt.dataset.price) > 0 && !Number(valInp.value)) valInp.value = opt.dataset.price;
          syncStages();
        };
        prodSel.onchange = syncPipes;
        pipeSel.onchange = syncStages;
        syncPipes();

        document.getElementById("glSubmitBtn").onclick = async () => {
          const btn = document.getElementById("glSubmitBtn");
          const opt = prodSel.selectedOptions[0];
          const srcSel = document.getElementById("glSource");
          const srcOpt = srcSel.selectedOptions[0];
          const campId = document.getElementById("glCamp").value || null;
          const draft = {
            product_id: prodSel.value || null,
            product_name: opt?.dataset?.name || "",
            pipeline_id: pipeSel.value || null,
            stage_id: stageSel.value || null,
            owner_id: document.getElementById("glOwner").value || null,
            name: document.getElementById("glName").value.trim(),
            phone: document.getElementById("glPhone").value.trim(),
            email: document.getElementById("glEmail").value.trim(),
            company: document.getElementById("glCompany").value.trim(),
            country: document.getElementById("glCountry").value.trim().toUpperCase(),
            deal_value: Number(valInp.value || 0),
            source_id: srcSel.value || null,
            source: srcOpt?.dataset?.name || "Unknown",
            campaign_id: campId,
            notes: document.getElementById("glNotes").value.trim()
          };
          const err = window.NexusValidators?.deal(draft, pipes, stages);
          if (err) { toast(err, "err"); return; }

          setBtnLoading(btn, true, "Saving...");
          try {
            const created = await window.NexoraDB.createLead(companyId, draft);
            if (!draft.owner_id && window.NexusAssignment) {
              const res = await window.NexusAssignment.assignAndLog(companyId, created, {
                source: draft.source, sourceId: draft.source_id, campaignId: draft.campaign_id, value: draft.deal_value, country: draft.country
              });
              if (res?.user) toast(`Assigned to ${res.user.name} via ${res.rule.name}`, "info");
            }
            await window.NexoraDB.addActivity(companyId, created.id, "deal", `New deal <b>${esc(created.name)}</b> created (${money(created.deal_value)})`);
            authFetch("/api/trigger-workflow", {
              method: "POST",
              body: JSON.stringify({
                companyId, triggerType: "new_lead",
                productId: created.product_id, sourceId: created.source_id, campaignId: created.campaign_id,
                leadId: created.id, leadName: created.name, dealValue: Number(created.deal_value || 0)
              })
            }).catch(() => {});
            toast("Deal created!");
            closeModal();
            window.dispatchEvent(new CustomEvent("nexus-lead-created", { detail: created }));
          } catch (e) {
            toast("Error: " + e.message, "err");
            setBtnLoading(btn, false);
          }
        };
      }
    });
  }

  const NAV_KEY = "nexus_v9_nav_open";
  const NAV_TOP = [
    { id: "dashboard", label: "Dashboard", href: "index.html", icon: "dashboard" }
  ];
  const NAV_GROUPS = [
    { key: "pipeline", label: "Pipeline & Sales", icon: "pipeline", items: [
      { id: "pipelines", label: "Pipeline", href: "pipelines.html", icon: "pipeline" },
      { id: "leads", label: "Lead DB", href: "leads.html", icon: "leads" },
      { id: "products", label: "Products", href: "products.html", icon: "product" }
    ]},
    { key: "capture", label: "Lead Capture", icon: "forms", items: [
      { id: "form-builder", label: "Form Builder", href: "form-builder.html", icon: "forms" },
      { id: "sources", label: "Sources", href: "sources.html", icon: "source" },
      { id: "campaigns", label: "Campaigns", href: "campaigns.html", icon: "campaign" },
      { id: "import", label: "Import Leads", href: "import.html", icon: "import" }
    ]},
    { key: "messaging", label: "Messaging", icon: "waba", items: [
      { id: "wa-inbox", label: "WABA", href: "wa-inbox.html", icon: "waba" },
      { id: "email-inbox", label: "Mail", href: "email-inbox.html", icon: "mail" },
      { id: "templates", label: "Templates", href: "templates.html", icon: "template" }
    ]},
    { key: "automation", label: "Automation", icon: "workflow", items: [
      { id: "workflows", label: "Workflows", href: "workflows.html", icon: "workflow" },
      { id: "assignment", label: "Lead Assignment", href: "assignment.html", icon: "assign" }
    ]},
    { key: "system", label: "System", icon: "config", items: [
      { id: "support", label: "Support", href: "support.html", icon: "support" },
      { id: "settings", label: "Config", href: "settings.html", icon: "config" }
    ]}
  ];

  function loadNavOpen(activePage) {
    let open = {};
    try { open = JSON.parse(localStorage.getItem(NAV_KEY) || "null") || {}; } catch { open = {}; }
    if (!Object.keys(open).length) {
      open = { pipeline: true, capture: false, messaging: false, automation: false, system: false };
    }
    NAV_GROUPS.forEach((g) => {
      if (g.items.some((it) => it.id === activePage)) open[g.key] = true;
    });
    return open;
  }

  function showTopLoader(show) {
    let bar = document.getElementById("nxTopLoader");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "nxTopLoader";
      bar.className = "nx-progress-bar";
      bar.innerHTML = "<i></i>";
      document.body.appendChild(bar);
    }
    bar.classList.toggle("on", !!show);
  }

  function showPageLoader(show) {
    let ov = document.getElementById("nxPageLoader");
    if (!ov && show) {
      ov = document.createElement("div");
      ov.id = "nxPageLoader";
      ov.className = "nx-loader-overlay";
      ov.innerHTML = `<div class="nx-loader-box"><div class="nx-spinner"></div><div class="nx-loader-txt">Loading workspace…</div></div>`;
      const host = document.querySelector(".main") || document.body;
      host.appendChild(ov);
    }
    if (ov) {
      if (show) ov.classList.add("on");
      else { ov.classList.remove("on"); setTimeout(() => ov.remove(), 220); }
    }
  }

  function openChangePasswordModal(mode) {
    openModal({
      title: "Account & Password",
      width: 440,
      body: `
        <form id="cpwForm">
          <label class="field"><span>Current Password</span><input class="input" type="password" id="cpwCur" required autocomplete="current-password"></label>
          <label class="field"><span>New Password (min 6 chars)</span><input class="input" type="password" id="cpwNew" required minlength="6" autocomplete="new-password"></label>
          <label class="field"><span>Confirm New Password</span><input class="input" type="password" id="cpwConf" required minlength="6" autocomplete="new-password"></label>
          <div class="hint">Stored securely using random salt + scrypt hash.</div>
        </form>`,
      footer: `<button type="button" class="btn danger-soft" id="btnDoLogout" style="margin-right:auto">Sign Out</button>
        <button type="button" class="btn" onclick="closeModal()">Cancel</button>
        <button type="button" class="btn primary" id="btnSavePsw">Update Password</button>`,
      onMount: (m) => {
        m.querySelector("#btnDoLogout").onclick = logout;
        m.querySelector("#btnSavePsw").onclick = async () => {
          const cur = m.querySelector("#cpwCur").value;
          const nw = m.querySelector("#cpwNew").value;
          const cf = m.querySelector("#cpwConf").value;
          if (!cur || nw.length < 6) return toast("Enter current password and new password (min 6 chars).", "err");
          if (nw !== cf) return toast("New passwords do not match.", "err");
          if (mode === "demo") { toast("Password updated (Demo Mode)!"); closeModal(); return; }
          const btn = m.querySelector("#btnSavePsw");
          setBtnLoading(btn, true, "Updating…");
          try {
            const r = await authFetch("/api/auth", { method: "POST", body: JSON.stringify({ action: "change_password", currentPassword: cur, newPassword: nw }) });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.ok) { toast(d.error || "Failed to update password.", "err"); setBtnLoading(btn, false); return; }
            toast("Password changed securely!"); closeModal();
          } catch (e) { toast(e.message, "err"); setBtnLoading(btn, false); }
        };
      }
    });
  }

  async function bootPage(activePage, pageTitle) {
    const mode = window.NexoraDB.init();
    applyTheme(localStorage.getItem(THEME_KEY) || "light");
    const savedAccent = localStorage.getItem(ACCENT_KEY);
    if (savedAccent) applyAccent(savedAccent);

    showTopLoader(true);
    showPageLoader(true);

    // Auth check (enforced in Live Supabase mode)
    let currentUser = getCachedUser();
    if (mode === "supabase") {
      const token = getToken();
      if (!token) {
        location.replace(`login.html?next=${encodeURIComponent(location.pathname.split("/").pop() || "index.html")}`);
        return { companyId: null };
      }
      // Verify session softly (use cached user for fast paint, redirect on 401)
      authFetch("/api/auth", { method: "POST", body: JSON.stringify({ action: "me" }) })
        .then((r) => {
          if (r.status === 401) { logout(); return null; }
          return r.json();
        })
        .then((d) => {
          if (d?.ok && d?.user) {
            currentUser = d.user;
            localStorage.setItem(USER_KEY, JSON.stringify(d.user));
            const nm = document.getElementById("sideUserName");
            const rl = document.getElementById("sideUserRole");
            const av = document.getElementById("sideUserAv");
            if (nm) nm.textContent = d.user.name || d.user.email;
            if (rl) rl.textContent = d.user.role || "User";
            if (av) av.textContent = initials(d.user.name || d.user.email);
          }
        }).catch(() => {});
    } else if (!currentUser) {
      currentUser = { id: "u-1", name: "Demo Admin", email: "demo@nexuscrm.io", role: "Admin", isAdmin: true };
    }

    const sideEl = document.getElementById("appSidebar");
    if (sideEl) {
      const openState = loadNavOpen(activePage);
      sideEl.className = "sidebar side";
      sideEl.innerHTML = `
        <a class="brand" href="index.html"><div class="logo">N</div><span>NexusCRM</span></a>
        <button class="side-add-btn" id="btnGlobalAddLead">${icon("plus")} Add Deal</button>
        <nav class="nav">
          ${NAV_TOP.map((n) => `<a class="nav-item ${activePage === n.id ? "active on" : ""}" href="${n.href}">${icon(n.icon)}<span>${n.label}</span></a>`).join("")}
          <div class="nav-sep"></div>
          ${NAV_GROUPS.map((g) => {
            const hasActive = g.items.some((it) => it.id === activePage);
            const isOpen = !!openState[g.key];
            return `<div class="nav-section ${isOpen ? "open" : ""} ${hasActive ? "has-active" : ""}" data-nav-sec="${g.key}">
              <button type="button" class="nav-parent" data-nav-toggle="${g.key}" aria-expanded="${isOpen}">
                ${icon(g.icon)}
                <span class="nav-parent-lbl">${g.label}</span>
                <svg class="nav-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <div class="nav-sub">
                ${g.items.map((it) => `<a class="nav-item sub ${activePage === it.id ? "active on" : ""}" href="${it.href}">${icon(it.icon)}<span>${it.label}</span></a>`).join("")}
              </div>
            </div>`;
          }).join("")}
        </nav>
        <div class="sidebar-foot">
          <button type="button" class="nav-user-btn" id="btnAccountMenu" title="Change password or sign out">
            <div class="avatar" id="sideUserAv">${esc(initials(currentUser?.name || "U"))}</div>
            <div style="flex:1;min-width:0;text-align:left">
              <div style="font-weight:700;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)" id="sideUserName">${esc(currentUser?.name || "Workspace User")}</div>
              <div style="font-size:11px;color:var(--text-dim)" id="sideUserRole">${esc(currentUser?.role || (mode === "supabase" ? "User" : "Demo Admin"))}</div>
            </div>
          </button>
        </div>`;

      sideEl.querySelectorAll("[data-nav-toggle]").forEach((btn) => {
        btn.onclick = () => {
          const k = btn.dataset.navToggle;
          const sec = sideEl.querySelector(`[data-nav-sec="${k}"]`);
          if (!sec) return;
          const nextOpen = !sec.classList.contains("open");
          sec.classList.toggle("open", nextOpen);
          btn.setAttribute("aria-expanded", String(nextOpen));
          openState[k] = nextOpen;
          saveNavOpen(openState);
        };
      });
      const accBtn = document.getElementById("btnAccountMenu");
      if (accBtn) accBtn.onclick = () => openChangePasswordModal(mode);
    }

    const shell = document.querySelector(".shell, .app");
    const applySideState = (hidden) => {
      if (shell) shell.classList.toggle("side-hidden", hidden);
      localStorage.setItem(SIDE_KEY, hidden ? "1" : "0");
    };
    applySideState(localStorage.getItem(SIDE_KEY) === "1");

    const topEl = document.getElementById("appTopbar");
    if (topEl) {
      topEl.className = "topbar";
      topEl.innerHTML = `
        <button class="btn icon ghost" id="btnToggleSide" title="Toggle sidebar">${icon("menu")}</button>
        <div class="crumb">${esc(pageTitle)}</div>
        <div class="spacer"></div>
        <span class="mode-pill" id="compBadge">Workspace</span>
        <span class="mode-pill ${mode === "supabase" ? "live" : "demo"}">${mode === "supabase" ? "Live Supabase" : "Demo Mode"}</span>
        <button class="btn icon ghost" id="btnNotif" title="Notifications">${icon("bell")}</button>
        <button class="btn icon ghost" id="btnTheme" title="Toggle light / dark mode">${icon(localStorage.getItem(THEME_KEY) === "dark" ? "sun" : "moon")}</button>`;
      document.getElementById("btnTheme").onclick = () => {
        const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
        applyTheme(next);
      };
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
      companyId = currentUser?.company_id || companies[0]?.id || null;
      if (companyId) localStorage.setItem(COMP_KEY, companyId);
    }
    const comp = companies.find((c) => c.id === companyId);
    const badge = document.getElementById("compBadge");
    if (badge && comp) badge.textContent = comp.name;

    const notifBtn = document.getElementById("btnNotif");
    if (notifBtn && companyId) {
      notifBtn.onclick = async () => {
        const acts = await window.NexoraDB.fetchActivities(companyId);
        openModal({
          title: "Notifications & Activity",
          width: 460,
          body: `<div class="feed">${acts.slice(0, 12).map((a) => `<div class="feed-item"><div class="feed-dot"></div><div><div>${sanitizeHtml(a.content)}</div><div class="t">${timeAgo(a.created_at)}</div></div></div>`).join("") || '<div class="empty">No recent activity.</div>'}</div>`
        });
      };
    }

    const addBtn = document.getElementById("btnGlobalAddLead");
    if (addBtn && companyId) addBtn.onclick = () => openGlobalAddLeadModal(companyId);

    showTopLoader(false);
    showPageLoader(false);

    return {
      companyId, companies, mode, currentUser, authToken: getToken(), authFetch, logout,
      openChangePasswordModal: () => openChangePasswordModal(mode),
      openGlobalAddLeadModal: () => openGlobalAddLeadModal(companyId),
      setCompanyId: (id) => { localStorage.setItem(COMP_KEY, id); location.reload(); }
    };
  }

  return {
    esc, sanitizeHtml, money, num, initials, fmtTime, timeAgo, icon,
    toast, setBtnLoading, skeletonRows, openModal, closeModal,
    showTopLoader, showPageLoader,
    applyTheme, applyAccent, lockedState, emptyState, bootPage
  };
})();
