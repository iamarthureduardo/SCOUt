const { scoutBriefing, parseRequestBody } = require("../../lib/scoutCore");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  try {
    const body = await parseRequestBody(req);
    const result = await scoutBriefing({
      briefing: body.briefing || {},
      excludeNames: Array.isArray(body.excludeNames) ? body.excludeNames : []
    });
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(result);
  } catch (err) {
    console.error("[VERCEL SCOUT BRIEFING ERROR]", err.message);
    return res.status(err.status || 500).json({
      error: err.message || "Erro interno ao executar briefing."
    });
  }
};
