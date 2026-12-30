const nodemailer = require("nodemailer");

function getSupabaseEnv() {
  return {
    supaUrl: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, ""),
    supaKey: (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      ""
    ).trim()
  };
}

function sbHeaders() {
  const { supaKey } = getSupabaseEnv();
  const headers = {
    apikey: supaKey,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
  // Supabase REST API rejects sb_secret_ / sb_publishable_ keys inside Authorization: Bearer
  if (supaKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${supaKey}`;
  }
  return headers;
}

async function sbGetDetailed(path) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return { ok: false, status: 500, error: "SUPABASE_URL or SUPABASE_ANON_KEY missing in Vercel Environment Variables.", data: [] };
  const res = await fetch(`${supaUrl}/rest/v1/${path}`, { headers: sbHeaders() });
  const text = await res.text().catch(() => "");
  let parsed = [];
  try { parsed = text ? JSON.parse(text) : []; } catch { parsed = []; }
  if (!res.ok) {
    return { ok: false, status: res.status, error: parsed?.message || parsed?.hint || text || `Supabase HTTP ${res.status}`, data: [] };
  }
  return { ok: true, status: res.status, data: Array.isArray(parsed) ? parsed : [] };
}

async function sbGet(path) {
  const r = await sbGetDetailed(path);
  return r.data || [];
}

async function sbPost(table, payload) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return null;
  const res = await fetch(`${supaUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: sbHeaders(),
    body: JSON.stringify(payload)
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    console.error(`[Supabase POST ${table}] HTTP ${res.status}:`, text.slice(0, 400));
    return null;
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return Array.isArray(data) ? data[0] : data;
}

async function sbPatch(path, payload) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return null;
  const res = await fetch(`${supaUrl}/rest/v1/${path}`, {
    method: "PATCH",
    headers: sbHeaders(),
    body: JSON.stringify(payload)
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    console.error(`[Supabase PATCH ${path}] HTTP ${res.status}:`, text.slice(0, 400));
    return null;
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return Array.isArray(data) ? data[0] : data;
}

async function lookupSourceByUtmOrName(companyId, value) {
  if (!companyId || !value) return null;
  const q = String(value).trim().toLowerCase().replace(/[\s-]+/g, "_");
  const rows = await sbGet(`nexora_sources?company_id=eq.${encodeURIComponent(companyId)}&utm_value=eq.${encodeURIComponent(q)}&limit=1`);
  if (rows[0]) return rows[0];
  const byName = await sbGet(`nexora_sources?company_id=eq.${encodeURIComponent(companyId)}&name=ilike.${encodeURIComponent(String(value).trim())}&limit=1`);
  return byName[0] || null;
}

async function sbDelete(path) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return false;
  const res = await fetch(`${supaUrl}/rest/v1/${path}`, { method: "DELETE", headers: sbHeaders() });
  return res.ok;
}

async function fetchCompanySettings(companyId) {
  if (companyId) {
    const rows = await sbGet(`nexora_settings?company_id=eq.${encodeURIComponent(companyId)}&limit=1`);
    if (rows[0]) return rows[0];
  }
  // Fallback to first configured workspace row if companyId wasn't passed or mismatched
  const anyRows = await sbGet("nexora_settings?order=updated_at.desc&limit=1");
  return anyRows[0] || null;
}

async function resolveWabaConfig(companyId) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) {
    return { _error: "Vercel is missing SUPABASE_URL or SUPABASE_ANON_KEY. Add them in Vercel Settings -> Environment Variables and Redeploy." };
  }
  const check = await sbGetDetailed(companyId ? `nexora_settings?company_id=eq.${encodeURIComponent(companyId)}&limit=1` : "nexora_settings?order=updated_at.desc&limit=1");
  if (!check.ok) {
    return { _error: `Supabase read failed (${check.status}): ${check.error}` };
  }
  let s = check.data[0] || null;
  if (!s && companyId) {
    const fallback = await sbGetDetailed("nexora_settings?order=updated_at.desc&limit=1");
    s = fallback.data[0] || null;
  }
  if (!s) {
    return { _error: "No row found in nexora_settings. Open Settings -> Meta WABA and click Save." };
  }
  return {
    company_id: s.company_id,
    waba_id: String(s.wp_waba_id || "").replace(/[^0-9]/g, ""),
    phone_id: String(s.wp_phone_id || "").replace(/[^0-9]/g, ""),
    access_token: String(s.wp_access_token || "").trim(),
    api_version: String(s.wp_api_version || "v27.0").trim() || "v27.0",
    verify_token: String(s.wp_verify_token || "nexora_verify_123").trim()
  };
}

async function sendWhatsAppMessage({ companyId, to, message, template = null }) {
  const cleanTo = String(to || "").replace(/[^0-9]/g, "");
  if (!cleanTo) return { ok: false, status: 400, error: "Valid phone number with country code required (e.g. 919876543210)." };
  const cfg = await resolveWabaConfig(companyId);
  if (cfg?._error) return { ok: false, status: 500, error: cfg._error };
  if (!cfg || !cfg.phone_id || !cfg.access_token) {
    return { ok: false, status: 400, error: "Meta WABA Phone ID or Access Token missing in Settings -> Meta WABA." };
  }

  let payload;
  if (template && template.name) {
    const params = Array.isArray(template.params) ? template.params : [];
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanTo,
      type: "template",
      template: {
        name: template.name,
        language: { code: template.language || "en_US" },
        ...(params.length ? {
          components: [{
            type: "body",
            parameters: params.map((p) => ({ type: "text", text: String(p ?? "") }))
          }]
        } : {})
      }
    };
  } else {
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanTo,
      type: "text",
      text: { preview_url: true, body: String(message || "") }
    };
  }

  const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(cfg.api_version)}/${encodeURIComponent(cfg.phone_id)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: data?.error?.message || "Meta WABA API error", details: data };
  return { ok: true, status: 200, provider: "meta_cloud", messageId: data?.messages?.[0]?.id || null, data };
}

async function sendEmailMessage({ companyId, to, subject, body }) {
  if (!to || !body) return { ok: false, status: 400, error: "Recipient email and body required." };
  const s = await fetchCompanySettings(companyId);
  if (!s) return { ok: false, status: 400, error: "Email settings not configured." };
  const provider = String(s.mail_provider || "gmail_smtp").trim();
  const fromName = String(s.mail_from_name || "NexusCRM").trim();

  if (provider === "webhook" && s.mail_webhook_url) {
    const r = await fetch(s.mail_webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, subject: subject || "NexusCRM", body, fromName })
    });
    return { ok: r.ok, status: r.ok ? 200 : 502, error: r.ok ? null : "Mail webhook error" };
  }

  const user = String(s.gmail_user || "").trim();
  const pass = String(s.gmail_app_password || "").trim();
  if (!user || !pass) return { ok: false, status: 400, error: "Gmail address or App Password missing in Settings -> Mail." };
  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const info = await transporter.sendMail({
    from: fromName ? `"${fromName}" <${user}>` : user,
    to,
    subject: subject || "NexusCRM Update",
    text: body
  });
  return { ok: true, status: 200, messageId: info.messageId };
}

function normalizeContactKey(channel, value) {
  if (!value) return "";
  return channel === "email"
    ? String(value).trim().toLowerCase()
    : String(value).replace(/[^0-9]/g, "");
}

async function fetchAiMemory(companyId, channel, contactValue) {
  const key = normalizeContactKey(channel, contactValue);
  if (!companyId || !key) return null;
  const rows = await sbGet(
    `nexora_ai_memories?company_id=eq.${encodeURIComponent(companyId)}&channel=eq.${encodeURIComponent(channel)}&contact_key=eq.${encodeURIComponent(key)}&limit=1`
  );
  return rows[0] || null;
}

async function upsertAiMemory(companyId, { channel = "whatsapp", contactKey, leadId = null, inquiryId = null, summary = "", facts = {}, lastUserMessage = "", lastAiReply = "", turnCount = 1 }) {
  const key = normalizeContactKey(channel, contactKey);
  if (!companyId || !key) return null;
  const existing = await fetchAiMemory(companyId, channel, key);
  const payload = {
    company_id: companyId,
    channel,
    contact_key: key,
    lead_id: leadId || existing?.lead_id || null,
    inquiry_id: inquiryId || existing?.inquiry_id || null,
    summary: summary || existing?.summary || "",
    facts: { ...(existing?.facts || {}), ...(facts || {}) },
    last_user_message: lastUserMessage || existing?.last_user_message || "",
    last_ai_reply: lastAiReply || existing?.last_ai_reply || "",
    turn_count: Math.max(Number(turnCount || 0), Number(existing?.turn_count || 0)),
    updated_at: new Date().toISOString()
  };
  if (existing?.id) {
    return sbPatch(`nexora_ai_memories?id=eq.${encodeURIComponent(existing.id)}`, payload);
  }
  return sbPost("nexora_ai_memories", payload);
}

function parseApiKeys(raw) {
  return [...new Set(String(raw || "").split(/[\r\n,;]+/).map((s) => s.trim()).filter(Boolean))];
}

function clampInt(val, def, min, max) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function buildAiCandidates(s) {
  const primaryProv = String(s?.ai_provider || "gemini").trim().toLowerCase();
  const primaryModel = String(s?.ai_model || (primaryProv === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash-lite")).trim();
  const primaryKeys = parseApiKeys(s?.ai_api_key);
  const candidates = [];

  const pushTier = (tier, prov, model, rawKeys) => {
    const p = String(prov || "").trim().toLowerCase();
    const m = String(model || "").trim();
    if (!p || !m) return;
    let keys = parseApiKeys(rawKeys);
    if (!keys.length && p === primaryProv && primaryKeys.length) keys = primaryKeys;
    keys.forEach((apiKey, idx) => {
      candidates.push({ tier, provider: p, model: m, apiKey, keyIndex: idx });
    });
  };

  pushTier(0, primaryProv, primaryModel, s?.ai_api_key);
  pushTier(1, s?.ai_fallback_provider_1, s?.ai_fallback_model_1, s?.ai_fallback_api_key_1);
  pushTier(2, s?.ai_fallback_provider_2, s?.ai_fallback_model_2, s?.ai_fallback_api_key_2);
  return candidates;
}

async function callSingleLlm({ provider, apiKey, model, sys, usr, temperature = 0.4, maxOutputTokens = 250 }) {
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), 14000);
  try {
    if (provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: ac.signal,
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: sys }, { role: "user", content: usr }],
          temperature,
          max_tokens: maxOutputTokens
        })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || `OpenAI HTTP ${r.status}` };
      return {
        ok: true, status: 200,
        text: d.choices?.[0]?.message?.content?.trim() || "",
        tokensUsed: d.usage?.total_tokens || null
      };
    }
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      signal: ac.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts: [{ text: usr }] }],
        generationConfig: { maxOutputTokens, temperature }
      })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || `Gemini HTTP ${r.status}` };
    return {
      ok: true, status: 200,
      text: d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "",
      tokensUsed: d.usageMetadata?.totalTokenCount || null
    };
  } catch (err) {
    return { ok: false, status: 504, error: err.name === "AbortError" ? "AI timeout (14s)" : err.message };
  } finally {
    clearTimeout(tm);
  }
}

async function callLlmWithFallback({ settings, sys, usr, temperature = 0.4, maxOutputTokens = 250 }) {
  const candidates = buildAiCandidates(settings);
  if (!candidates.length) {
    return { ok: false, status: 400, error: "No AI API key configured in Config -> AI Setup." };
  }
  const errors = [];
  for (const c of candidates) {
    const out = await callSingleLlm({ provider: c.provider, apiKey: c.apiKey, model: c.model, sys, usr, temperature, maxOutputTokens });
    if (out.ok && out.text) {
      return {
        ...out,
        providerUsed: c.provider,
        modelUsed: c.model,
        fallbackTier: c.tier,
        attempts: errors.length + 1
      };
    }
    errors.push(`T${c.tier}/${c.provider}:${c.model}#${c.keyIndex + 1}: ${out.error || "empty"}`);
    console.warn("[AI Fallback]", errors[errors.length - 1]);
  }
  return { ok: false, status: 502, error: `All AI keys/models failed — ${errors.slice(-2).join(" | ")}` };
}

async function refreshMemoryWithLlm({ settings, existingMem, customerMessage, aiReply }) {
  const prevSummary = String(existingMem?.summary || "").slice(0, 500);
  const prevFacts = existingMem?.facts || {};
  const sys = `Maintain compact CRM memory for ONE customer. Output ONLY JSON: {"summary":"<=2 sentences","facts":{"intent":"","preferred_product":"","budget":"","timeline":"","city":"","language":"","objections":"","custom_notes":""}}`;
  const usr = `Prev: ${prevSummary || "None"} | Facts: ${JSON.stringify(prevFacts)}\nUser: ${String(customerMessage || "").slice(0, 300)}\nBot: ${String(aiReply || "").slice(0, 300)}`;
  const out = await callLlmWithFallback({ settings, sys, usr, temperature: 0.1, maxOutputTokens: 160 });
  if (!out.ok || !out.text) return null;
  try {
    const clean = out.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(clean);
    return {
      summary: String(parsed.summary || prevSummary).slice(0, 600),
      facts: (parsed.facts && typeof parsed.facts === "object") ? parsed.facts : prevFacts
    };
  } catch {
    return null;
  }
}

async function generateAiReply({ companyId, channel = "whatsapp", lead = {}, inquiryId = null, contactPhone = "", customerMessage = "", dynamicVars = {}, saveMemory = true }) {
  const s = await fetchCompanySettings(companyId);
  const maxOutputTokens = clampInt(s?.ai_max_output_tokens, 250, 64, 1024);
  const historyLimit = clampInt(s?.ai_history_limit, 6, 2, 20);
  const kbMaxChars = clampInt(s?.ai_kb_max_chars, 800, 100, 4000);
  const memEvery = clampInt(s?.ai_memory_refresh_every, 2, 1, 10);

  if (!buildAiCandidates(s).length) {
    return { ok: false, status: 400, error: "AI API Key not set in Config -> AI Setup." };
  }

  const contactKey = channel === "email"
    ? normalizeContactKey("email", lead?.email || "")
    : normalizeContactKey("whatsapp", contactPhone || lead?.phone || "");

  // Isolated per-contact memory lookup
  const mem = contactKey ? await fetchAiMemory(companyId, channel, contactKey) : null;

  // Token-efficient scoped history
  let historyText = "";
  const filterKey = lead?.id ? `lead_id=eq.${encodeURIComponent(lead.id)}` : inquiryId ? `inquiry_id=eq.${encodeURIComponent(inquiryId)}` : null;
  if (filterKey) {
    const recent = await sbGet(`nexora_messages?${filterKey}&channel=eq.${encodeURIComponent(channel)}&order=created_at.desc&limit=${historyLimit}`);
    historyText = recent.reverse().map((m) => `${m.direction === "inbound" ? "U" : "A"}: ${String(m.body || "").slice(0, 220)}`).join("\n");
  }

  const products = await sbGet(`nexora_products?company_id=eq.${encodeURIComponent(companyId)}&order=created_at.desc&limit=25`);
  const fmtPrice = (p) => {
    const cur = String(p.currency || "INR").toUpperCase();
    const sym = cur === "USD" ? "$" : cur === "EUR" ? "€" : cur === "GBP" ? "£" : cur === "AED" ? "AED " : "₹";
    return `${sym}${Number(p.price || 0).toLocaleString(cur === "INR" ? "en-IN" : "en-US")}`;
  };
  let focusProd = products.find((p) => lead?.product_id && p.id === lead.product_id) || null;
  if (!focusProd && lead?.product_name) {
    const ln = String(lead.product_name).toLowerCase();
    focusProd = products.find((p) => String(p.name || "").toLowerCase().includes(ln) || ln.includes(String(p.name || "").toLowerCase())) || null;
  }
  const focusBlock = focusProd
    ? `Focus Product: ${focusProd.name} [${focusProd.category || "Gen"}] ${fmtPrice(focusProd)} — ${String(focusProd.description || "").slice(0, 420)}\n`
    : "";
  const otherProds = products.filter((p) => !focusProd || p.id !== focusProd.id).slice(0, 8);
  const catalogBlock = otherProds.length
    ? "Other Products:\n" + otherProds.map((p) => `- ${p.name}: ${fmtPrice(p)}${p.description ? " | " + String(p.description).slice(0, 90) : ""}`).join("\n")
    : (!focusProd ? "No products yet." : "");

  const memoryBlock = mem && (mem.summary || Object.keys(mem.facts || {}).length)
    ? `Memory (${channel}): ${String(mem.summary || "").slice(0, 350)} | Facts: ${JSON.stringify(mem.facts || {})}`
    : "";
  const kbTrim = String(s?.ai_knowledge_base || "").trim().slice(0, kbMaxChars);
  const varsTrim = Object.keys(dynamicVars || {}).length ? `Vars: ${JSON.stringify(dynamicVars)}` : "";

  const sys = [
    `AI CRM Assistant for ${s?.ai_business_name || "NexusCRM"}. Channel: ${channel}. Tone: ${s?.ai_tone || "Helpful, concise"}.`,
    focusBlock + catalogBlock,
    kbTrim ? `KB: ${kbTrim}` : "",
    memoryBlock,
    varsTrim,
    `Lead: ${lead.name || "Customer"} | Source: ${lead.source || "Direct"}.`,
    `Rules: Quote exact prices/details. Never claim photos/PDFs/invites were already sent (text only). Reply in 2-4 short plain sentences.`
  ].filter(Boolean).join("\n");

  const usr = [
    historyText ? `History:\n${historyText}` : "",
    customerMessage ? `Customer: "${String(customerMessage).slice(0, 600)}"` : `Write a brief ${channel} follow-up.`
  ].filter(Boolean).join("\n\n");

  const out = await callLlmWithFallback({ settings: s, sys, usr, temperature: 0.4, maxOutputTokens });
  if (!out.ok) return out;

  const reply = out.text;
  const nextTurn = Number(mem?.turn_count || 0) + 1;
  if (saveMemory && contactKey && (customerMessage || reply)) {
    const shouldRefreshLlm = nextTurn === 1 || (nextTurn % memEvery === 0);
    const refreshed = shouldRefreshLlm
      ? await refreshMemoryWithLlm({ settings: s, existingMem: mem, customerMessage, aiReply: reply }).catch(() => null)
      : null;
    await upsertAiMemory(companyId, {
      channel,
      contactKey,
      leadId: lead?.id || null,
      inquiryId: inquiryId || null,
      summary: refreshed?.summary || (mem?.summary ? `${mem.summary}`.slice(0, 500) : String(customerMessage || "").slice(0, 180)),
      facts: refreshed?.facts || mem?.facts || {},
      lastUserMessage: String(customerMessage || "").slice(0, 400),
      lastAiReply: String(reply || "").slice(0, 400),
      turnCount: nextTurn
    }).catch(() => {});
  }

  return {
    ok: true, status: 200, reply,
    providerUsed: out.providerUsed,
    modelUsed: out.modelUsed,
    fallbackTier: out.fallbackTier,
    tokensUsed: out.tokensUsed,
    memoryUsed: Boolean(mem?.summary || Object.keys(mem?.facts || {}).length)
  };
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function createNotification(companyId, { icon = "fa-bell", color = "#6366f1", text }) {
  if (!companyId || !text) return null;
  return sbPost("nexora_notifications", { company_id: companyId, icon, color, text: String(text).slice(0, 500), is_read: false });
}


async function isBlockedContact(companyId, channel, value) {
  if (!companyId || !value) return false;
  const clean = channel === "email" ? String(value).trim().toLowerCase() : String(value).replace(/[^0-9]/g, "").slice(-10);
  if (!clean) return false;
  const rows = await sbGet(`nexora_blocked_contacts?company_id=eq.${encodeURIComponent(companyId)}&channel=eq.${encodeURIComponent(channel)}&contact_value=ilike.*${encodeURIComponent(clean)}*&limit=1`);
  return rows.length > 0;
}

module.exports = {
  isBlockedContact, lookupSourceByUtmOrName, escapeHtml,
  normalizeContactKey, fetchAiMemory, upsertAiMemory,
  parseApiKeys, buildAiCandidates, callLlmWithFallback,
  getSupabaseEnv, sbHeaders, sbGetDetailed, sbGet, sbPost, sbPatch, sbDelete,
  fetchCompanySettings, resolveWabaConfig,
  sendWhatsAppMessage, sendEmailMessage, generateAiReply, createNotification
};
