/* NexusCRM V8.0 — Icons, Validators, Template Variable Engine & Lead Assignment Engine */
window.NexusIcons = (function () {
  const ICONS = {
    dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    product:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
    pipeline:'<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
    forms:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    leads:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    waba:'<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="m2.5 7 9.5 6 9.5-6"/>',
    template:'<path d="M4 4h16v4.5H4zM4 12h7v8H4zM15 12h5v8h-5z"/>',
    workflow:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="12" r="2.5"/><circle cx="5" cy="18" r="2.5"/><path d="M7.5 6h4a3 3 0 0 1 3 3 3 3 0 0 0 3 3M7.5 18h4a3 3 0 0 0 3-3 3 3 0 0 1 3-3"/>',
    assign:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 11 2 2 4-4"/>',
    support:'<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    config:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    edit:'<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    x:'<path d="M18 6 6 18M6 6l12 12"/>',
    copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    eye:'<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/>',
    send:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    check:'<path d="M20 6 9 17l-5-5"/>',
    refresh:'<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
    play:'<path d="M6 3v18l14-9z"/>',
    bolt:'<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    chart:'<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
    warn:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    branch:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="12" r="3"/><path d="M6 9v6M9 6h3a3 3 0 0 1 3 3 3 3 0 0 0 0 6"/>',
    menu:'<path d="M3 12h18M3 6h18M3 18h18"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    moon:'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    video:'<path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    ext:'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
    code:'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    shuffle:'<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    scale:'<path d="M12 3v18M5 8h14M8 8l-3 6a3 3 0 0 0 6 0zM16 8l-3 6a3 3 0 0 0 6 0z"/>',
    map:'<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4z"/><path d="M8 2v16M16 6v16"/>',
    download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
    source:'<path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    campaign:'<path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    import:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    brain:'<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.54z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.54z"/>'
  };
  return (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`;
})();

/* ============ VALIDATORS (enforced dependency chain) ============ */
window.NexusValidators = (function () {
  function formFields(f) {
    if (f?.settings?.steps && Array.isArray(f.settings.steps)) {
      return f.settings.steps.flatMap((s) => s.fields || []);
    }
    return Array.isArray(f?.fields) ? f.fields : [];
  }

  return {
    product(p, allProducts = []) {
      if (!String(p.name || '').trim()) return 'Product name is required';
      if (p.price == null || p.price === '') return 'Price is required';
      if (Number(p.price) <= 0) return 'Price must be greater than 0';
      const dup = allProducts.some((x) => x.id !== p.id && String(x.name || '').trim().toLowerCase() === String(p.name).trim().toLowerCase());
      if (dup) return 'A product with this name already exists';
      return null;
    },

    pipeline(pl, products = [], allPipelines = []) {
      if (!pl.product_id) return 'Product is required';
      if (!products.some((p) => p.id === pl.product_id)) return 'Selected product does not exist';
      if (!String(pl.name || '').trim()) return 'Pipeline name is required';
      const dup = allPipelines.some((x) => x.id !== pl.id && x.product_id === pl.product_id && String(x.name || '').trim().toLowerCase() === String(pl.name).trim().toLowerCase());
      if (dup) return 'A pipeline with this name already exists for this product';
      const stages = pl.stages || [];
      if (!stages.length) return 'At least one stage is required';
      if (stages.some((s) => !String(s.name || '').trim())) return 'Every stage must have a name';
      if (!stages.some((s) => (s.stage_type || 'open') === 'won')) return 'At least one "won" stage is required';
      if (!stages.some((s) => (s.stage_type || 'open') === 'lost')) return 'At least one "lost" stage is required';
      return null;
    },

    deal(d, pipelines = [], stages = []) {
      if (!d.pipeline_id) return 'Pipeline is required';
      if (!pipelines.some((p) => p.id === d.pipeline_id)) return 'Pipeline does not exist';
      if (!String(d.name || '').trim()) return 'Lead / Deal name is required';
      if (!d.stage_id) return 'Stage is required';
      const pipeStages = stages.filter((s) => s.pipeline_id === d.pipeline_id);
      if (pipeStages.length && !pipeStages.some((s) => s.id === d.stage_id)) return 'Stage does not belong to this pipeline';
      if (d.deal_value != null && d.deal_value !== '' && Number(d.deal_value) < 0) return 'Deal value cannot be negative';
      return null;
    },

    form(f, products = []) {
      if (!f.product_id) return 'Product is required';
      if (products.length && !products.some((p) => p.id === f.product_id)) return 'Selected product does not exist';
      if (!String(f.name || '').trim()) return 'Form name is required';
      const inputs = formFields(f).filter((x) => x.type !== 'heading' && x.type !== 'divider');
      if (!inputs.length) return 'Add at least one input field';
      if (inputs.some((x) => !String(x.label || '').trim())) return 'Every field must have a label';
      const labels = inputs.map((x) => String(x.label || '').trim().toLowerCase());
      if (new Set(labels).size !== labels.length) return 'Field labels must be unique';
      return null;
    },

    template(t) {
      if (!String(t.name || '').trim()) return 'Template name is required';
      if (!String(t.body || '').trim()) return 'Body is required';
      if (t.channel === 'email' && !String(t.subject || '').trim()) return 'Subject is required for email templates';
      const tokens = window.NexusTemplates.tokens(t.body);
      const vars = Array.isArray(t.variables) ? t.variables : [];
      const defined = vars.map((v) => String(v.key || '').trim()).filter(Boolean);
      const definedSet = new Set(defined);
      const missing = tokens.filter((tok) => !definedSet.has(tok));
      if (missing.length) return `Undefined variables in body: ${missing.map((x) => '{{' + x + '}}').join(', ')}`;
      if (new Set(defined).size !== defined.length) return 'Variable keys must be unique';
      for (const v of vars) {
        if (String(v.key || '').trim() && !v.source) return `Variable "${v.key}" has no source`;
      }
      const btns = Array.isArray(t.buttons) ? t.buttons : [];
      if (btns.filter((b) => b.type === 'QUICK_REPLY').length > 3) return 'Max 3 quick reply buttons';
      if (btns.filter((b) => b.type === 'URL').length > 2) return 'Max 2 URL buttons';
      if (btns.filter((b) => b.type === 'PHONE').length > 1) return 'Max 1 phone button';
      if (btns.filter((b) => b.type === 'COPY_CODE').length > 1) return 'Max 1 copy code button';
      if (btns.length > 10) return 'Max 10 buttons total';
      return null;
    },

    workflow(w, { products = [], pipelines = [], forms = [], templates = [], assignmentRules = [] } = {}) {
      if (!w.product_id) return 'Product is required';
      if (!products.some((p) => p.id === w.product_id)) return 'Selected product does not exist';
      if (!String(w.name || '').trim()) return 'Workflow name is required';
      const nodes = w.graph_data?.nodes || [];
      const edges = w.graph_data?.edges || [];
      if (!nodes.some((n) => n.type === 'trigger')) return 'At least one trigger node is required';
      const nodeIds = new Set(nodes.map((n) => n.id));
      for (const e of edges) {
        if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) return 'Some connections reference deleted nodes';
      }
      const prodPipeIds = new Set(pipelines.filter((p) => p.product_id === w.product_id).map((p) => p.id));
      for (const n of nodes) {
        const c = n.config || {};
        if (n.subtype === 'form_submitted' && c.formId) {
          const f = forms.find((x) => x.id === c.formId);
          if (!f) return 'A form trigger references a deleted form';
          if (f.product_id !== w.product_id) return `Form "${f.name}" does not belong to this product`;
        }
        if ((n.subtype === 'send_whatsapp' || n.subtype === 'send_email') && c.templateId) {
          const t = templates.find((x) => x.id === c.templateId);
          if (!t) return 'An action references a deleted template';
          if (t.product_id && t.product_id !== w.product_id) return `Template "${t.name}" does not belong to this product`;
        }
        if (n.subtype === 'assign_lead' && c.ruleId) {
          const r = assignmentRules.find((x) => x.id === c.ruleId);
          if (!r) return 'Assignment action references a deleted rule';
          if (prodPipeIds.size && !prodPipeIds.has(r.pipeline_id)) return 'Assignment rule does not belong to this product';
        }
      }
      return null;
    },

    assignment(r) {
      if (!r.pipeline_id) return 'Pipeline is required';
      if (!String(r.name || '').trim()) return 'Rule name is required';
      const t = r.rule_type || r.type;
      if (t === 'round_robin' || t === 'load_balanced') {
        if (!(r.config?.userIds || []).length) return 'Select at least one user';
      }
      if (t === 'manual' && !r.config?.userId) return 'Select a user';
      if (t === 'territory' && !Object.keys(r.config?.territories || {}).length) return 'Define at least one territory mapping';
      return null;
    },

    source(s, allSources = []) {
      const name = String(s.name || '').trim();
      if (!name) return 'Source name is required';
      const dup = allSources.some((x) => x.id !== s.id && String(x.name || '').trim().toLowerCase() === name.toLowerCase());
      if (dup) return 'A source with this name already exists';
      const utm = String(s.utm_value || '').trim().toLowerCase();
      if (utm) {
        const dupUtm = allSources.some((x) => x.id !== s.id && String(x.utm_value || '').trim().toLowerCase() === utm);
        if (dupUtm) return 'A source with this UTM value already exists';
      }
      return null;
    },

    marketingCampaign(c, allCampaigns = []) {
      const name = String(c.name || '').trim();
      if (!name) return 'Campaign name is required';
      const dup = allCampaigns.some((x) => x.id !== c.id && String(x.name || '').trim().toLowerCase() === name.toLowerCase());
      if (dup) return 'A campaign with this name already exists';
      if (c.budget != null && c.budget !== '' && Number(c.budget) < 0) return 'Budget cannot be negative';
      if (c.start_date && c.end_date && c.end_date < c.start_date) return 'End date cannot be before start date';
      return null;
    }
  };
})();

/* ============ SOURCES & ATTRIBUTION ENGINE ============ */
window.NexusSources = (function () {
  function getUnknown(sources = []) {
    return sources.find((s) => s.is_system || String(s.name || '').toLowerCase() === 'unknown') || { id: null, name: 'Unknown', color: '#64748b', utm_value: 'unknown', is_system: true };
  }

  // Resolution priority: exact name -> UTM value -> fuzzy substring -> Unknown (flagged)
  function resolveSource(raw, sources = [], fallbackId = null) {
    const unknown = getUnknown(sources);
    const fallback = (fallbackId && sources.find((s) => s.id === fallbackId)) || unknown;
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return { source: fallback, resolved: false, method: 'empty' };

    const active = sources.filter((s) => s.active !== false);
    const pool = active.length ? active : sources;

    // 1. Exact name
    const byName = pool.find((s) => String(s.name || '').trim().toLowerCase() === q);
    if (byName) return { source: byName, resolved: true, method: 'exact_name' };

    // 2. Exact UTM value
    const qSlug = q.replace(/[\s-]+/g, '_');
    const byUtm = pool.find((s) => {
      const u = String(s.utm_value || '').trim().toLowerCase();
      return u && (u === q || u === qSlug);
    });
    if (byUtm) return { source: byUtm, resolved: true, method: 'utm' };

    // 3. Fuzzy substring
    const byFuzzy = pool.find((s) => {
      if (s.is_system || String(s.name || '').toLowerCase() === 'unknown') return false;
      const n = String(s.name || '').toLowerCase();
      const u = String(s.utm_value || '').toLowerCase();
      return (n && (n.includes(q) || q.includes(n))) || (u && (u.includes(qSlug) || qSlug.includes(u)));
    });
    if (byFuzzy) return { source: byFuzzy, resolved: true, method: 'fuzzy' };

    return { source: fallback, resolved: false, method: 'unresolved' };
  }

  function resolveCampaign(raw, campaigns = []) {
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return null;
    const qSlug = q.replace(/[\s-]+/g, '_');
    return campaigns.find((c) => String(c.utm_campaign || '').trim().toLowerCase() === q || String(c.utm_campaign || '').trim().toLowerCase() === qSlug)
      || campaigns.find((c) => String(c.name || '').trim().toLowerCase() === q)
      || campaigns.find((c) => String(c.name || '').toLowerCase().includes(q) || (c.utm_campaign && String(c.utm_campaign).toLowerCase().includes(qSlug)))
      || null;
  }

  function resolveFormAttribution(form, utmSource, utmCampaign, sources = [], campaigns = []) {
    const mode = form?.source_mode || 'auto';
    let source = null, method = 'fallback';
    if (mode === 'locked' && form?.source_id) {
      source = sources.find((s) => s.id === form.source_id) || getUnknown(sources);
      method = 'locked';
    } else if (utmSource) {
      // First prefer the sources explicitly attached to this form (multi-source form support)
      const attachedIds = Array.isArray(form?.source_ids) ? form.source_ids : [];
      const attached = attachedIds.length ? sources.filter((s) => attachedIds.includes(s.id)) : [];
      if (attached.length) {
        const ra = resolveSource(utmSource, attached, null);
        if (ra.resolved) { source = ra.source; method = `attached:${ra.method}`; }
      }
      if (!source) {
        const r = resolveSource(utmSource, sources, form?.fallback_source_id || null);
        source = r.source;
        method = r.resolved ? `utm:${r.method}` : 'fallback';
      }
    } else {
      source = (form?.fallback_source_id && sources.find((s) => s.id === form.fallback_source_id))
        || (form?.source_id && sources.find((s) => s.id === form.source_id))
        || getUnknown(sources);
      method = 'fallback';
    }
    const camp = (utmCampaign ? resolveCampaign(utmCampaign, campaigns) : null)
      || (form?.campaign_id ? campaigns.find((c) => c.id === form.campaign_id) : null)
      || null;
    return { source, campaign: camp, method };
  }

  function badgeHtml(src, fallbackLabel = 'Unknown') {
    const name = src?.name || fallbackLabel;
    const color = src?.color || '#64748b';
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return `<span class="badge" style="background:${color}1f;color:${color};border:1px solid ${color}40">${esc(name)}</span>`;
  }

  return { getUnknown, resolveSource, resolveCampaign, resolveFormAttribution, badgeHtml };
})();

/* ============ NAMED TEMPLATE VARIABLE ENGINE ============ */
window.NexusTemplates = (function () {
  function tokens(body) {
    return [...new Set((String(body || '').match(/\{\{(\w+)\}\}/g) || []).map((x) => x.slice(2, -2)))];
  }

  function resolveVariable(v, ctx = {}) {
    if (!v) return '';
    if (!v.source || v.source === 'static') return v.default || '';
    if (v.source.startsWith('form:')) {
      const [, formId, fieldId] = v.source.split(':');
      const fd = ctx.formData?.[formId];
      if (fd && fd[fieldId] != null && fd[fieldId] !== '') return String(fd[fieldId]);
      return v.default || '';
    }
    const parts = v.source.split('.');
    let cur = ctx;
    for (const p of parts) { cur = cur?.[p]; if (cur == null) break; }
    if (cur == null || cur === '') return v.default || '';
    return String(cur);
  }

  function resolveText(text, variables = [], ctx = {}) {
    return String(text || '').replace(/\{\{(\w+)\}\}/g, (m, key) => {
      const v = (variables || []).find((x) => x.key === key);
      if (!v) return m;
      return resolveVariable(v, ctx);
    });
  }

  function sampleContext(tpl, { products = [], pipelines = [], leads = [] } = {}) {
    const product = products.find((p) => p.id === tpl.product_id) || products[0] || { name: 'Your Product', price: 0 };
    const lead = leads[0] || { name: 'Aarav Sharma', email: 'aarav@example.com', phone: '+91 98765 43210', company: 'BrightLoop', country: 'IN', deal_value: 25000, source: 'Form' };
    const prodPipeIds = new Set(pipelines.filter((p) => p.product_id === product.id).map((p) => p.id));
    const deal = leads.find((l) => prodPipeIds.has(l.pipeline_id)) || lead;
    return {
      contact: { name: lead.name, email: lead.email || '', phone: lead.phone || '', company: lead.company || '', country: lead.country || '' },
      product: { name: product.name, price: product.price },
      deal: { title: deal.name, value: deal.deal_value || 0, source: deal.source || 'Form' },
      formData: {}
    };
  }

  function sourceOptions(tpl, { products = [], pipelines = [], forms = [] } = {}) {
    const opts = [
      { value: 'contact.name', label: 'Contact → Name', group: 'Contact' },
      { value: 'contact.email', label: 'Contact → Email', group: 'Contact' },
      { value: 'contact.phone', label: 'Contact → Phone', group: 'Contact' },
      { value: 'contact.company', label: 'Contact → Company', group: 'Contact' },
      { value: 'contact.country', label: 'Contact → Country', group: 'Contact' }
    ];
    if (tpl.product_id) {
      if (products.some((p) => p.id === tpl.product_id)) {
        opts.push({ value: 'product.name', label: 'Product → Name', group: 'Product' });
        opts.push({ value: 'product.price', label: 'Product → Price', group: 'Product' });
      }
      if (pipelines.some((p) => p.product_id === tpl.product_id)) {
        opts.push({ value: 'deal.title', label: 'Deal → Title', group: 'Deal' });
        opts.push({ value: 'deal.value', label: 'Deal → Value', group: 'Deal' });
        opts.push({ value: 'deal.source', label: 'Deal → Source', group: 'Deal' });
      }
      forms.filter((f) => f.product_id === tpl.product_id).forEach((f) => {
        const allF = f.settings?.steps ? f.settings.steps.flatMap((s) => s.fields || []) : (f.fields || []);
        allF.filter((ff) => ff.type !== 'heading' && ff.type !== 'divider').forEach((ff) => {
          opts.push({ value: `form:${f.id}:${ff.id}`, label: `${f.name} → ${ff.label}`, group: 'Form fields' });
        });
      });
    }
    opts.push({ value: 'static', label: 'Static text', group: 'Other' });
    return opts;
  }

  function sourceLabel(src, forms = []) {
    if (!src) return '—';
    if (src === 'static') return 'Static text';
    if (src.startsWith('form:')) {
      const [, formId, fieldId] = src.split(':');
      const f = forms.find((x) => x.id === formId);
      const allF = f?.settings?.steps ? f.settings.steps.flatMap((s) => s.fields || []) : (f?.fields || []);
      const fld = allF.find((x) => x.id === fieldId);
      return f ? `${f.name} → ${fld?.label || fieldId}` : 'Form field';
    }
    const map = {
      'contact.name': 'Contact → Name', 'contact.email': 'Contact → Email', 'contact.phone': 'Contact → Phone',
      'contact.company': 'Contact → Company', 'contact.country': 'Contact → Country',
      'product.name': 'Product → Name', 'product.price': 'Product → Price',
      'deal.title': 'Deal → Title', 'deal.value': 'Deal → Value', 'deal.source': 'Deal → Source'
    };
    return map[src] || src;
  }

  return {
    tokens, resolveVariable, resolveText, sampleContext, sourceOptions, sourceLabel,
    resolveTemplate: (tpl, ctx) => resolveText(tpl.body, tpl.variables, ctx),
    resolveSubject: (tpl, ctx) => resolveText(tpl.subject, tpl.variables, ctx),
    resolveHeader: (tpl, ctx) => (tpl.header?.type === 'text' ? resolveText(tpl.header.text, tpl.variables, ctx) : '')
  };
})();

/* ============ LEAD ASSIGNMENT ENGINE ============ */
window.NexusAssignment = (function () {
  function isActiveDeal(lead, stages = []) {
    const st = stages.find((s) => s.id === lead.stage_id);
    return (st?.stage_type || 'open') === 'open';
  }

  function matches(conditions, ctx) {
    if (!conditions) return true;
    if (conditions.formId && ctx.formId !== conditions.formId) return false;
    if (conditions.sourceId && ctx.sourceId !== conditions.sourceId) return false;
    if (conditions.campaignId && ctx.campaignId !== conditions.campaignId) return false;
    if (conditions.source && ctx.source && conditions.source !== ctx.source) return false;
    if (conditions.minValue && Number(ctx.value || 0) < Number(conditions.minValue)) return false;
    if (conditions.maxValue && Number(conditions.maxValue) > 0 && Number(ctx.value || 0) > Number(conditions.maxValue)) return false;
    return true;
  }

  function pickUser(rule, ctx, leads = [], stages = []) {
    const c = rule.config || {};
    const type = rule.rule_type || rule.type;
    if (type === 'round_robin') {
      const users = c.userIds || [];
      if (!users.length) return { userId: null, nextPointer: 0 };
      const idx = (Number(rule.pointer || 0)) % users.length;
      return { userId: users[idx], nextPointer: (idx + 1) % users.length };
    }
    if (type === 'load_balanced') {
      const users = c.userIds || [];
      if (!users.length) return { userId: null };
      const loads = users.map((u) => ({
        userId: u,
        count: leads.filter((d) => !d.is_hidden && d.owner_id === u && isActiveDeal(d, stages)).length
      }));
      loads.sort((a, b) => a.count - b.count);
      return { userId: loads[0].userId };
    }
    if (type === 'manual') return { userId: c.userId || null };
    if (type === 'territory') {
      const map = c.territories || {};
      const country = String(ctx.country || '').trim().toUpperCase();
      return { userId: map[country] || c.fallbackUserId || null };
    }
    if (type === 'skill_based') {
      for (const s of (c.skills || [])) {
        if (s.minValue && Number(ctx.value || 0) >= Number(s.minValue)) return { userId: s.userId };
      }
      return { userId: c.fallbackUserId || null };
    }
    if (type === 'time_based') {
      const now = new Date();
      const h = now.getHours(), d = now.getDay();
      for (const s of (c.schedules || [])) {
        if ((s.days || []).includes(d) && h >= s.startHour && h < s.endHour) return { userId: s.userId };
      }
      return { userId: c.fallbackUserId || null };
    }
    return { userId: null };
  }

  async function assignAndLog(companyId, deal, ctx) {
    const [rules, users, leads, stages] = await Promise.all([
      window.NexoraDB.fetchAssignmentRules(companyId),
      window.NexoraDB.fetchUsers(companyId),
      window.NexoraDB.fetchLeads(companyId),
      window.NexoraDB.fetchStages(companyId)
    ]);
    const active = rules
      .filter((r) => r.pipeline_id === deal.pipeline_id && r.active !== false)
      .sort((a, b) => Number(a.priority || 99) - Number(b.priority || 99));

    for (const rule of active) {
      if (!matches(rule.conditions, ctx)) continue;
      const { userId, nextPointer } = pickUser(rule, ctx, leads, stages);
      if (!userId) continue;
      const user = users.find((u) => u.id === userId);
      if (nextPointer !== undefined && rule.id) {
        await window.NexoraDB.updateAssignmentRule(rule.id, { pointer: nextPointer });
      }
      await window.NexoraDB.updateLead(deal.id, { owner_id: userId, assigned_name: user?.name || 'Rep', assigned_type: 'employee' });
      await window.NexoraDB.logAssignment(companyId, {
        pipeline_id: deal.pipeline_id, deal_id: deal.id, deal_title: deal.name,
        rule_id: rule.id, rule_name: rule.name, rule_type: rule.rule_type,
        user_id: userId, user_name: user?.name || 'Unknown'
      });
      if (typeof fetch === 'function') {
        const doFetch = (typeof window !== 'undefined' && window.NexusAuth && window.NexusAuth.authFetch) || fetch;
        doFetch('/api/trigger-workflow', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyId, triggerType: 'lead_assigned',
            productId: deal.product_id || null,
            sourceId: deal.source_id || ctx?.sourceId || null,
            campaignId: deal.campaign_id || ctx?.campaignId || null,
            leadId: deal.id, leadName: deal.name,
            dealValue: Number(deal.deal_value ?? ctx?.value ?? 0),
            assignedUserId: userId, assignedUserName: user?.name || 'Rep'
          })
        }).catch(() => {});
      }
      return { rule, user };
    }
    return null;
  }

  return {
    isActiveDeal, matches, pickUser, assignAndLog,
    ruleTypeLabel: (t) => ({ round_robin: 'Round Robin', load_balanced: 'Load Balanced', manual: 'Manual', territory: 'Territory', skill_based: 'Skill Based', time_based: 'Time Based' }[t] || t),
    ruleTypeIcon: (t) => ({ round_robin: 'shuffle', load_balanced: 'scale', manual: 'users', territory: 'map', skill_based: 'bolt', time_based: 'clock' }[t] || 'zap'),
    ruleTypeColor: (t) => ({ round_robin: 'var(--info)', load_balanced: 'var(--success)', manual: 'var(--text-muted)', territory: 'var(--purple)', skill_based: 'var(--warning)', time_based: 'var(--pink)' }[t] || 'var(--primary)')
  };
})();
