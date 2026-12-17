const { fetchCompanySettings } = require("./_db");
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, channel = "whatsapp", lead = {}, customerMessage = "", dynamicVars = {} } = req.body || {};
    const s = await fetchCompanySettings(companyId);
    const provider = String(s?.ai_provider || "gemini").trim(), apiKey = String(s?.ai_api_key || "").trim();
    const model = String(s?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-4-hydrogen")).trim();
    if (!apiKey) return res.status(400).json({ ok: false, error: "AI API Key not set in Settings -> WP, Gmail & AI Keys." });
    const needsHandover = ["human", "agent", "manager", "discount", "complaint", "refund", "angry"].some((k) => String(customerMessage || "").toLowerCase().includes(k));
    const sys = `You are the AI CRM Assistant for ${s?.ai_business_name || "NexusCRM"}. Channel: ${channel.toUpperCase()}. Tone: ${s?.ai_tone || "Helpful and concise"}.\nKnowledge Base: ${s?.ai_knowledge_base || ""}\nVariables: ${JSON.stringify(dynamicVars)}\nLead: ${lead.name || "Customer"}, Product: ${lead.product_name || "General"}, Custom: ${JSON.stringify(lead.custom_fields || {})}. Keep WhatsApp replies under 60 words.`;
    const usr = customerMessage ? `Customer wrote: "${customerMessage}". Write the best reply.` : `Write a personalized ${channel} follow-up for ${lead.name || "this lead"}.`;
    if (provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: usr }], temperature: 0.4 }) });
      const d = await r.json();
      if (!r.ok) return res.status(r.status).json({ ok: false, error: d?.error?.message || "OpenAI error" });
      return res.status(200).json({ ok: true, reply: d.choices?.[0]?.message?.content?.trim() || "", needsHandover });
    }
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: usr }] }] })
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ ok: false, error: d?.error?.message || "Gemini error" });
    return res.status(200).json({ ok: true, reply: d.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "", needsHandover });
  } catch (err) { return res.status(500).json({ ok: false, error: err.message }); }
};
