const nodemailer = require("nodemailer");

function getSupabaseEnv() {
  return {
    supaUrl: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
    supaKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
  };
}

function sbHeaders() {
  const { supaKey } = getSupabaseEnv();
  return {
    apikey: supaKey,
    Authorization: `Bearer ${supaKey}`,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
}

async function sbGet(path) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return [];
  const res = await fetch(`${supaUrl}/rest/v1/${path}`, { headers: sbHeaders() });
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

async function sbPost(table, payload) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return null;
  const res = await fetch(`${supaUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: sbHeaders(),
    body: JSON.stringify(payload)
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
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
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return Array.isArray(data) ? data[0] : data;
}

async function sbDelete(path) {
  const { supaUrl, supaKey } = getSupabaseEnv();
  if (!supaUrl || !supaKey) return false;
  const res = await fetch(`${supaUrl}/rest/v1/${path}`, { method: "DELETE", headers: sbHeaders() });
  return res.ok;
}

async function fetchCompanySettings(companyId) {
  const filter = companyId ? `company_id=eq.${encodeURIComponent(companyId)}&limit=1` : "limit=1";
  const rows = await sbGet(`nexora_settings?${filter}`);
  return rows[0] || null;
}

async function resolveWabaConfig(companyId) {
  const s = await fetchCompanySettings(companyId);
  if (!s) return null;
  return {
    company_id: s.company_id,
    waba_id: String(s.wp_waba_id || "").trim(),
    phone_id: String(s.wp_phone_id || "").trim(),
    access_token: String(s.wp_access_token || "").trim(),
    api_version: String(s.wp_api_version || "v26.0").trim(),
    verify_token: String(s.wp_verify_token || "nexora_verify_123").trim()
  };
}

async function sendWhatsAppMessage({ companyId, to, message, template = null }) {
  const cleanTo = String(to || "").replace(/[^0-9]/g, "");
  if (!cleanTo) return { ok: false, status: 400, error: "Valid phone number with country code required." };
  const cfg = await resolveWabaConfig(companyId);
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

async function generateAiReply({ companyId, channel = "whatsapp", lead = {}, inquiryId = null, customerMessage = "", dynamicVars = {} }) {
  const s = await fetchCompanySettings(companyId);
  const provider = String(s?.ai_provider || "gemini").trim();
  const apiKey = String(s?.ai_api_key || "").trim();
  const model = String(s?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-3.5-flash-lite")).trim();
  if (!apiKey) return { ok: false, status: 400, error: "AI API Key not set in Settings -> AI Setup." };

  let historyText = "";
  const filterKey = lead?.id ? `lead_id=eq.${encodeURIComponent(lead.id)}` : inquiryId ? `inquiry_id=eq.${encodeURIComponent(inquiryId)}` : null;
  if (filterKey) {
    const recent = await sbGet(`nexora_messages?${filterKey}&order=created_at.desc&limit=6`);
    historyText = recent.reverse().map((m) => `${m.direction === "inbound" ? "Customer" : "Assistant"}: ${m.body}`).join("\n");
  }

  const sys = `You are the AI CRM Assistant for ${s?.ai_business_name || "NexusCRM"}. Channel: ${channel.toUpperCase()}. Tone: ${s?.ai_tone || "Helpful and concise"}.
Knowledge Base: ${s?.ai_knowledge_base || ""}
Variables: ${JSON.stringify(dynamicVars)}
Lead: ${lead.name || "Customer"}, Product: ${lead.product_name || "General"}.
Keep WhatsApp replies concise (1-3 sentences, plain text) and directly answer the customer's question.`;

  const usr = [historyText ? `Recent chat history:\n${historyText}` : "", customerMessage ? `Customer wrote: "${customerMessage}". Reply directly.` : `Write a personalized ${channel} follow-up for ${lead.name || "this lead"}.`].filter(Boolean).join("\n\n");

  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: usr }], temperature: 0.4 }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "OpenAI error" };
    return { ok: true, status: 200, reply: d.choices?.[0]?.message?.content?.trim() || "" };
  }

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: usr }] }] })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "Gemini error" };
  return { ok: true, status: 200, reply: d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "" };
}

async function createNotification(companyId, { icon = "fa-bell", color = "#6366f1", text }) {
  if (!companyId || !text) return null;
  return sbPost("nexora_notifications", { company_id: companyId, icon, color, text, is_read: false });
}

module.exports = {
  getSupabaseEnv, sbHeaders, sbGet, sbPost, sbPatch, sbDelete,
  fetchCompanySettings, resolveWabaConfig,
  sendWhatsAppMessage, sendEmailMessage, generateAiReply, createNotification
};
