const nodemailer = require("nodemailer");

function getSupabaseEnv() {
  return {
    supaUrl: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim(),
    supaKey: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim()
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

async function fetchCompanySettings(companyId) {
  const filter = companyId ? `company_id=eq.${encodeURIComponent(companyId)}&limit=1` : "limit=1";
  const rows = await sbGet(`nexora_settings?${filter}`);
  return rows[0] || null;
}

async function fetchChannelById(channelId) {
  if (!channelId) return null;
  const rows = await sbGet(`nexora_channels?id=eq.${encodeURIComponent(channelId)}&limit=1`);
  return rows[0] || null;
}

async function fetchChannels(companyId, channelType = null) {
  const parts = [];
  if (companyId) parts.push(`company_id=eq.${encodeURIComponent(companyId)}`);
  if (channelType) parts.push(`channel_type=eq.${encodeURIComponent(channelType)}`);
  parts.push("active=eq.true");
  parts.push("order=is_default.desc,created_at.asc");
  return sbGet(`nexora_channels?${parts.join("&")}`);
}

async function resolveWhatsAppChannel(companyId, channelId) {
  if (channelId) {
    const ch = await fetchChannelById(channelId);
    if (ch && ch.channel_type === "whatsapp") return ch;
  }
  const channels = await fetchChannels(companyId, "whatsapp");
  if (channels.length) return channels[0];
  const s = await fetchCompanySettings(companyId);
  if (!s) return null;
  return {
    id: null,
    company_id: s.company_id,
    channel_type: "whatsapp",
    provider: s.wp_provider || "meta_cloud",
    label: s.wp_provider === "evolution_api" ? `Personal WA (${s.evo_instance_name || "nexus"})` : "Meta WhatsApp",
    config: {
      evo_api_url: s.evo_api_url || "",
      evo_instance_name: s.evo_instance_name || "nexus",
      evo_api_key: s.evo_api_key || "",
      wp_phone_id: s.wp_phone_id || "",
      wp_access_token: s.wp_access_token || "",
      wp_api_version: s.wp_api_version || "v26.0",
      wp_verify_token: s.wp_verify_token || "nexora_verify_123"
    }
  };
}

async function resolveEmailChannel(companyId, channelId) {
  if (channelId) {
    const ch = await fetchChannelById(channelId);
    if (ch && ch.channel_type === "email") return ch;
  }
  const channels = await fetchChannels(companyId, "email");
  if (channels.length) return channels[0];
  const s = await fetchCompanySettings(companyId);
  if (!s) return null;
  return {
    id: null,
    company_id: s.company_id,
    channel_type: "email",
    provider: s.mail_provider || "gmail_smtp",
    label: s.gmail_user || "Primary Email",
    config: {
      gmail_user: s.gmail_user || "",
      gmail_app_password: s.gmail_app_password || "",
      mail_from_name: s.mail_from_name || "NexusCRM Team",
      mail_webhook_url: s.mail_webhook_url || ""
    }
  };
}

async function sendWhatsAppMessage({ companyId, channelId, to, message }) {
  const cleanTo = String(to || "").replace(/[^0-9]/g, "");
  if (!cleanTo) return { ok: false, status: 400, error: "Valid phone number with country code required." };
  const ch = await resolveWhatsAppChannel(companyId, channelId);
  if (!ch) return { ok: false, status: 400, error: "No WhatsApp account configured in Settings -> WhatsApp Accounts." };

  const cfg = ch.config || {};
  const provider = String(ch.provider || "meta_cloud").trim();

  if (provider === "evolution_api") {
    const evoUrl = String(cfg.evo_api_url || "").trim().replace(/\/+$/, "");
    const evoKey = String(cfg.evo_api_key || "").trim();
    const instance = String(cfg.evo_instance_name || "").trim();
    if (!evoUrl || !evoKey || !instance) {
      return { ok: false, status: 400, error: "Evolution API URL, Instance Name, or API Key missing." };
    }
    const r = await fetch(`${evoUrl}/message/sendText/${encodeURIComponent(instance)}`, {
      method: "POST",
      headers: { apikey: evoKey, "Content-Type": "application/json" },
      body: JSON.stringify({ number: cleanTo, text: String(message || "") })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return { ok: false, status: r.status, error: data?.message || data?.error || "Evolution API error", details: data };
    }
    return { ok: true, status: 200, provider: "evolution_api", channel_id: ch.id, channel_label: ch.label, data };
  }

  const phoneId = String(cfg.wp_phone_id || "").trim();
  const token = String(cfg.wp_access_token || "").trim();
  const ver = String(cfg.wp_api_version || "v26.0").trim();
  if (!phoneId || !token) {
    return { ok: false, status: 400, error: "Meta WhatsApp Phone ID or Access Token missing." };
  }
  const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanTo,
      type: "text",
      text: { preview_url: true, body: String(message || "") }
    })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: data?.error?.message || "Meta API error" };
  return { ok: true, status: 200, provider: "meta_cloud", channel_id: ch.id, channel_label: ch.label, data };
}

async function sendEmailMessage({ companyId, channelId, to, subject, body }) {
  if (!to || !body) return { ok: false, status: 400, error: "Recipient email and body required." };
  const ch = await resolveEmailChannel(companyId, channelId);
  if (!ch) return { ok: false, status: 400, error: "No Email account configured in Settings -> Email Accounts." };

  const cfg = ch.config || {};
  const provider = String(ch.provider || "gmail_smtp").trim();
  const fromName = String(cfg.mail_from_name || "NexusCRM").trim();

  if (provider === "webhook" && cfg.mail_webhook_url) {
    const r = await fetch(cfg.mail_webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, subject: subject || "NexusCRM", body, fromName })
    });
    return { ok: r.ok, status: r.ok ? 200 : 502, channel_id: ch.id, channel_label: ch.label, error: r.ok ? null : "Mail webhook error" };
  }

  const user = String(cfg.gmail_user || "").trim();
  const pass = String(cfg.gmail_app_password || "").trim();
  if (!user || !pass) {
    return { ok: false, status: 400, error: "Gmail address or App Password missing." };
  }
  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const info = await transporter.sendMail({
    from: fromName ? `"${fromName}" <${user}>` : user,
    to,
    subject: subject || "NexusCRM Update",
    text: body
  });
  return { ok: true, status: 200, messageId: info.messageId, channel_id: ch.id, channel_label: ch.label };
}

async function generateAiReply({ companyId, channel = "whatsapp", lead = {}, customerMessage = "", dynamicVars = {} }) {
  const s = await fetchCompanySettings(companyId);
  const provider = String(s?.ai_provider || "gemini").trim();
  const apiKey = String(s?.ai_api_key || "").trim();
  const model = String(s?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-4-hydrogen")).trim();
  if (!apiKey) {
    return { ok: false, status: 400, error: "AI API Key not set in Settings -> AI & Knowledge Base." };
  }
  const needsHandover = ["human", "agent", "manager", "discount", "complaint", "refund", "angry"].some((k) =>
    String(customerMessage || "").toLowerCase().includes(k)
  );
  const sys = `You are the AI CRM Assistant for ${s?.ai_business_name || "NexusCRM"}. Channel: ${channel.toUpperCase()}. Tone: ${s?.ai_tone || "Helpful and concise"}.\nKnowledge Base: ${s?.ai_knowledge_base || ""}\nVariables: ${JSON.stringify(dynamicVars)}\nLead: ${lead.name || "Customer"}, Product: ${lead.product_name || "General"}, Custom: ${JSON.stringify(lead.custom_fields || {})}. Keep WhatsApp replies under 60 words.`;
  const usr = customerMessage
    ? `Customer wrote: "${customerMessage}". Write the best reply.`
    : `Write a personalized ${channel} follow-up for ${lead.name || "this lead"}.`;

  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: usr }], temperature: 0.4 })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "OpenAI error" };
    return { ok: true, status: 200, reply: d.choices?.[0]?.message?.content?.trim() || "", needsHandover };
  }

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: "user", parts: [{ text: usr }] }]
    })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: d?.error?.message || "Gemini error" };
  return { ok: true, status: 200, reply: d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "", needsHandover };
}

async function createNotification(companyId, { icon = "fa-bell", color = "#6366f1", text }) {
  if (!companyId || !text) return null;
  return sbPost("nexora_notifications", { company_id: companyId, icon, color, text, is_read: false });
}

module.exports = {
  getSupabaseEnv, sbHeaders, sbGet, sbPost, sbPatch,
  fetchCompanySettings, fetchChannelById, fetchChannels,
  resolveWhatsAppChannel, resolveEmailChannel,
  sendWhatsAppMessage, sendEmailMessage, generateAiReply,
  createNotification
};
