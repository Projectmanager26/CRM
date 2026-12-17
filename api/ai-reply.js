const { fetchCompanySettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const { companyId, channel = "whatsapp", lead = {}, customerMessage = "", dynamicVars = {} } = req.body || {};
    const s = await fetchCompanySettings(companyId);

    const provider = String(s?.ai_provider || "gemini").trim();
    const apiKey = String(s?.ai_api_key || "").trim();
    const model = String(s?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-4-hydrogen")).trim();
    const businessName = String(s?.ai_business_name || "NEXORA Solutions").trim();
    const knowledgeBase = String(s?.ai_knowledge_base || "").trim();
    const tone = String(s?.ai_tone || "Professional, modern, and concise").trim();

    if (!apiKey) return res.status(400).json({ ok: false, error: `AI API Key (${provider.toUpperCase()}) not set in DB (AI Agent Panel).` });

    const lowerMsg = String(customerMessage || "").toLowerCase();
    const needsHandover = ["human", "agent", "manager", "discount", "complaint", "refund", "angry", "cancel"].some((k) => lowerMsg.includes(k));

    const systemPrompt = [
      `You are the AI CRM Assistant for ${businessName}.`,
      `Channel: ${channel.toUpperCase()}. Tone: ${tone}.`,
      `Use ONLY facts from the Knowledge Base, Lead Custom Fields, and Dynamic Variables.`,
      `Knowledge Base:\n${knowledgeBase}`,
      `Dynamic Variables:\n${JSON.stringify(dynamicVars)}`,
      `Lead: Name=${lead.name || "Customer"}, Product=${lead.product_name || "General"}, Stage=${lead.stage_name || "New"}, CustomFields=${JSON.stringify(lead.custom_fields || {})}.`,
      `Keep WhatsApp replies under 60 words.`
    ].join("\n\n");

    const userPrompt = customerMessage
      ? `Customer message: "${customerMessage}"\nWrite the best personalized reply.`
      : `Write a personalized ${channel} outreach message for ${lead.name || "this lead"} referencing their product & form answers.`;

    if (provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], temperature: 0.4 })
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "OpenAI error" });
      return res.status(200).json({ ok: true, reply: data.choices?.[0]?.message?.content?.trim() || "", needsHandover });
    }

    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents: [{ role: "user", parts: [{ text: userPrompt }] }] })
      }
    );
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ ok: false, error: data?.error?.message || "Gemini API error" });
    return res.status(200).json({ ok: true, reply: data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "", needsHandover });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
