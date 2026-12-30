const { sbGet, sbPost, sbPatch, sbDelete, resolveWabaConfig } = require("./_db");
const { requireAuth } = require("./_auth");

module.exports = async function handler(req, res) {
  const sess = requireAuth(req, res); if (!sess) return;
  try {
    const companyId = req.query.company_id || req.body?.companyId || sess.cid;
    if (!companyId) return res.status(400).json({ ok: false, error: "companyId required." });
    const cfg = await resolveWabaConfig(companyId);
    if (!cfg || !cfg.waba_id || !cfg.access_token) {
      return res.status(400).json({ ok: false, error: "Set Meta WABA Account ID (WABA ID) and Access Token in Settings -> Meta WABA first." });
    }
    const base = `https://graph.facebook.com/${encodeURIComponent(cfg.api_version)}/${encodeURIComponent(cfg.waba_id)}/message_templates`;
    const headers = { Authorization: `Bearer ${cfg.access_token}`, "Content-Type": "application/json" };

    // GET: Sync templates & approval statuses from Meta WABA into Supabase
    if (req.method === "GET") {
      const r = await fetch(`${base}?limit=100`, { headers });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "Meta sync failed" });
      const metaList = Array.isArray(data.data) ? data.data : [];
      const existing = await sbGet(`nexora_templates?company_id=eq.${encodeURIComponent(companyId)}&channel=eq.whatsapp`);
      let synced = 0;
      for (const mt of metaList) {
        const bodyComp = (mt.components || []).find((c) => c.type === "BODY");
        const bodyText = bodyComp?.text || "";
        const found = existing.find((e) => e.meta_template_name === mt.name || e.meta_template_id === mt.id);
        const rec = {
          meta_template_id: mt.id,
          meta_template_name: mt.name,
          meta_category: mt.category || "UTILITY",
          meta_language: mt.language || "en_US",
          approval_status: mt.status || "PENDING",
          rejection_reason: mt.rejected_reason || null,
          body: bodyText || found?.body || ""
        };
        if (found) await sbPatch(`nexora_templates?id=eq.${found.id}`, rec);
        else await sbPost("nexora_templates", { company_id: companyId, channel: "whatsapp", category: mt.category || "UTILITY", name: mt.name, ...rec });
        synced++;
      }
      return res.status(200).json({ ok: true, synced, count: metaList.length });
    }

    // POST: Submit a new template to Meta WABA for approval
    if (req.method === "POST") {
      const { name, meta_template_name, meta_category = "UTILITY", meta_language = "en_US", body, param_map = [], sample_values = [] } = req.body || {};
      const cleanMetaName = String(meta_template_name || name || "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_|_$/g, "");
      if (!cleanMetaName || !body) return res.status(400).json({ ok: false, error: "Template name and body are required." });

      const bodyComp = { type: "BODY", text: body };
      const varMatches = body.match(/\{\{\d+\}\}/g) || [];
      if (varMatches.length) {
        bodyComp.example = { body_text: [varMatches.map((_, i) => sample_values[i] || `Sample_${i + 1}`)] };
      }

      const r = await fetch(base, {
        method: "POST",
        headers,
        body: JSON.stringify({ name: cleanMetaName, category: meta_category, language: meta_language, components: [bodyComp] })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "Meta template submission failed", details: data });

      const saved = await sbPost("nexora_templates", {
        company_id: companyId, channel: "whatsapp", category: meta_category,
        name: name || cleanMetaName, meta_template_id: data.id || null,
        meta_template_name: cleanMetaName, meta_category, meta_language,
        approval_status: data.status || "PENDING", body, param_map
      });
      return res.status(200).json({ ok: true, template: saved, meta: data });
    }

    // DELETE: Remove template from Meta & Supabase
    if (req.method === "DELETE") {
      const { id, meta_template_name } = req.body || {};
      if (meta_template_name) {
        await fetch(`${base}?name=${encodeURIComponent(meta_template_name)}`, { method: "DELETE", headers }).catch(() => {});
      }
      if (id) await sbDelete(`nexora_templates?id=eq.${encodeURIComponent(id)}`);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ ok: false, error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
