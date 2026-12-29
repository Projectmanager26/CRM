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

async function callLlm({ provider, apiKey, model, sys, usr, temperature = 0.4 }) {
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: usr }], temperature })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "OpenAI error" };
    return { ok: true, status: 200, text: d.choices?.[0]?.message?.content?.trim() || "" };
  }
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: usr }] }] })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "Gemini error" };
  return { ok: true, status: 200, text: d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "" };
}

async function refreshMemoryWithLlm({ provider, apiKey, model, existingMem, customerMessage, aiReply }) {
  const prevSummary = existingMem?.summary || "";
  const prevFacts = existingMem?.facts || {};
  const sys = `You maintain isolated CRM memory for ONE specific customer chat. Output ONLY valid JSON (no markdown fences): {"summary":"2-3 sentence rolling summary of everything important learned about this customer and what was agreed/asked","facts":{"intent":"","preferred_product":"","budget":"","timeline":"","city":"","language":"","objections":"","custom_notes":""}}. Keep previously known facts unless updated.`;
  const usr = `Previous summary: ${prevSummary || "None"}\nPrevious facts: ${JSON.stringify(prevFacts)}\nLatest Customer Message: ${customerMessage || ""}\nLatest Assistant Reply: ${aiReply || ""}`;
  const out = await callLlm({ provider, apiKey, model, sys, usr, temperature: 0.1 });
  if (!out.ok || !out.text) return null;
  try {
    const clean = out.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(clean);
    return {
      summary: String(parsed.summary || prevSummary).slice(0, 1200),
      facts: (parsed.facts && typeof parsed.facts === "object") ? parsed.facts : prevFacts
    };
  } catch {
    return null;
  }
}

async function generateAiReply({ companyId, channel = "whatsapp", lead = {}, inquiryId = null, contactPhone = "", customerMessage = "", dynamicVars = {}, saveMemory = true }) {
  const s = await fetchCompanySettings(companyId);
  const provider = String(s?.ai_provider || "gemini").trim();
  const apiKey = String(s?.ai_api_key || "").trim();
  const model = String(s?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-3.5-flash-lite")).trim();
  if (!apiKey) return { ok: false, status: 400, error: "AI API Key not set in Settings -> AI Setup." };

  const contactKey = channel === "email"
    ? normalizeContactKey("email", lead?.email || "")
    : normalizeContactKey("whatsapp", contactPhone || lead?.phone || "");

  // Isolated per-contact memory lookup
  const mem = contactKey ? await fetchAiMemory(companyId, channel, contactKey) : null;

  // Strictly scoped message history by BOTH contact AND channel (14 recent turns)
  let historyText = "";
  const filterKey = lead?.id ? `lead_id=eq.${encodeURIComponent(lead.id)}` : inquiryId ? `inquiry_id=eq.${encodeURIComponent(inquiryId)}` : null;
  if (filterKey) {
    const recent = await sbGet(`nexora_messages?${filterKey}&channel=eq.${encodeURIComponent(channel)}&order=created_at.desc&limit=14`);
    historyText = recent.reverse().map((m) => `${m.direction === "inbound" ? "Customer" : "Assistant"}: ${m.body}`).join("\n");
  }

  const products = await sbGet(`nexora_products?company_id=eq.${encodeURIComponent(companyId)}&order=created_at.desc&limit=50`);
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
    ? `PRIMARY PRODUCT FOR THIS CUSTOMER:\n- Name: ${focusProd.name}\n- Category: ${focusProd.category || "General"}\n- Price: ${fmtPrice(focusProd)} (${focusProd.currency || "INR"})\n- Full Details: ${focusProd.description || "Ask what specific details they need."}\n`
    : "";
  const productCatalogText = products.length
    ? products.map((p, i) => `${i + 1}) ${p.name} [${p.category || "General"}] — ${fmtPrice(p)}${p.description ? " | Details: " + p.description : ""}`).join("\n")
    : "No products listed yet.";

  const memoryBlock = mem && (mem.summary || Object.keys(mem.facts || {}).length)
    ? `Dedicated ${channel.toUpperCase()} Memory for THIS contact ONLY:\n- Summary: ${mem.summary || "None"}\n- Facts: ${JSON.stringify(mem.facts || {})}\n- Total prior turns: ${mem.turn_count || 0}`
    : `Dedicated ${channel.toUpperCase()} Memory: First conversation with this contact.`;

  const sys = `You are the AI CRM Assistant for ${s?.ai_business_name || "NexusCRM"}. Channel: ${channel.toUpperCase()}. Tone: ${s?.ai_tone || "Helpful and concise"}.
${focusBlock}${memoryBlock}
Full Product Catalog & Pricing (ALWAYS quote EXACT figures & descriptions from here):
${productCatalogText}
Additional Knowledge Base: ${s?.ai_knowledge_base || ""}
Variables: ${JSON.stringify(dynamicVars)}
Lead: ${lead.name || "Customer"}, Product Interest: ${focusProd?.name || lead.product_name || "General"}, Source: ${lead.source || "Direct"}.
RULES:
1) Answer questions directly using the exact product details, price, currency, and description above.
2) Use this contact's memory to stay consistent and never re-ask details already shared.
3) NEVER claim you already sent photos, PDFs, brochures, attachments, or calendar invites — you can only send text messages. If asked for photos/brochure, politely say the team will share them shortly and provide the key product details right now.
4) Keep WhatsApp replies natural, clear, and concise (2-4 short sentences, plain text).`;

  const usr = [historyText ? `Recent ${channel} chat history (this contact only):\n${historyText}` : "", customerMessage ? `Customer wrote: "${customerMessage}". Reply directly.` : `Write a personalized ${channel} follow-up for ${lead.name || "this lead"}.`].filter(Boolean).join("\n\n");

  const out = await callLlm({ provider, apiKey, model, sys, usr, temperature: 0.4 });
  if (!out.ok) return out;

  const reply = out.text;
  if (saveMemory && contactKey && (customerMessage || reply)) {
    const refreshed = await refreshMemoryWithLlm({ provider, apiKey, model, existingMem: mem, customerMessage, aiReply: reply }).catch(() => null);
    await upsertAiMemory(companyId, {
      channel,
      contactKey,
      leadId: lead?.id || null,
      inquiryId: inquiryId || null,
      summary: refreshed?.summary || (mem?.summary ? `${mem.summary} | Latest: ${customerMessage.slice(0, 120)}` : customerMessage.slice(0, 200)),
      facts: refreshed?.facts || mem?.facts || {},
      lastUserMessage: customerMessage || "",
      lastAiReply: reply,
      turnCount: Number(mem?.turn_count || 0) + 1
    }).catch(() => {});
  }

  return { ok: true, status: 200, reply, memoryUsed: Boolean(mem?.summary || Object.keys(mem?.facts || {}).length) };
}

async function createNotification(companyId, { icon = "fa-bell", color = "#6366f1", text }) {
  if (!companyId || !text) return null;
  return sbPost("nexora_notifications", { company_id: companyId, icon, color, text, is_read: false });
}


async function isBlockedContact(companyId, channel, value) {
  if (!companyId || !value) return false;
  const clean = channel === "email" ? String(value).trim().toLowerCase() : String(value).replace(/[^0-9]/g, "").slice(-10);
  if (!clean) return false;
  const rows = await sbGet(`nexora_blocked_contacts?company_id=eq.${encodeURIComponent(companyId)}&channel=eq.${encodeURIComponent(channel)}&contact_value=ilike.*${encodeURIComponent(clean)}*&limit=1`);
  return rows.length > 0;
}

module.exports = {
  isBlockedContact, lookupSourceByUtmOrName,
  normalizeContactKey, fetchAiMemory, upsertAiMemory,
  getSupabaseEnv, sbHeaders, sbGetDetailed, sbGet, sbPost, sbPatch, sbDelete,
  fetchCompanySettings, resolveWabaConfig,
  sendWhatsAppMessage, sendEmailMessage, generateAiReply, createNotification
};
