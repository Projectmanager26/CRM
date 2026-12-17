/**
 * Vercel Serverless Function: /api/ai-reply
 * Reads AI Provider, API Key, Model, Tone & Knowledge Base dynamically from Supabase DB (workspace_settings).
 */
const { fetchDbSettings } = require("./_db");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const { channel = "whatsapp", lead = {}, customerMessage = "", dynamicVars = {} } = req.body || {};
    const dbSettings = await fetchDbSettings();

    const provider = String(dbSettings?.ai_provider || "gemini").trim();
    const apiKey = String(dbSettings?.ai_api_key || "").trim();
    const model = String(dbSettings?.ai_model || (provider === "openai" ? "gpt-4o-mini" : "gemini-3.8-flash")).trim();
    const businessName = String(dbSettings?.ai_business_name || "NEXORA Solutions").trim();
    const knowledgeBase = String(dbSettings?.ai_knowledge_base || "").trim();
    const tone = String(dbSettings?.ai_tone || "Professional and concise").trim();

    if (!apiKey) {
      return res.status(400).json({
        ok: false,
        error: `AI API Key (${provider.toUpperCase()}) is not set in DB. Add it in CRM → AI Agent Panel.`
      });
    }

    const lowerMsg = String(customerMessage || "").toLowerCase();
    const handoverKeywords = ["human", "agent", "manager", "real person", "discount", "complaint", "refund", "angry", "cheat", "fraud", "cancel"];
    const needsHandover = handoverKeywords.some((kw) => lowerMsg.includes(kw));

    const systemPrompt = [
      `You are the AI CRM Assistant for ${businessName}.`,
      `Channel: ${channel.toUpperCase()}. Tone: ${tone}.`,
      `STRICT RULE: Only use facts from the Business Knowledge Base and Dynamic Variables below. Never invent prices or policies.`,
      `Business Knowledge Base:\n${knowledgeBase}`,
      `Dynamic Variables:\n${JSON.stringify(dynamicVars)}`,
      `Lead Context: Name=${lead.name || "Customer"}, Stage=${lead.stage_name || "New"}, DealValue=${lead.deal_value || 0}, Notes=${lead.notes || "None"}.`,
      `Keep WhatsApp replies under 60 words. For Email, write a clean short body without extra markdown.`
    ].join("\n\n");

    const userPrompt = customerMessage
      ? `Customer wrote: "${customerMessage}"\n\nWrite the best personalized reply.`
      : `Write a personalized ${channel} follow-up message for ${lead.name || "this customer"} based on their notes and stage.`;

    if (provider === "openai") {
      const oaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          temperature: 0.4
        })
      });
      const data = await oaiRes.json();
      if (!oaiRes.ok) return res.status(oaiRes.status).json({ ok: false, error: (data.error && data.error.message) || "OpenAI error" });
      const reply = data.choices?.[0]?.message?.content?.trim() || "";
      return res.status(200).json({ ok: true, reply, needsHandover });
    }

    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }]
        })
      }
    );
    const data = await gemRes.json();
    if (!gemRes.ok) {
      return res.status(gemRes.status).json({ ok: false, error: (data.error && data.error.message) || "Gemini API error" });
    }
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    return res.status(200).json({ ok: true, reply, needsHandover });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "AI generation failed" });
  }
};
