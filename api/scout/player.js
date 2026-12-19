const { scoutSinglePlayer, parseRequestBody } = require("../../lib/scoutCore");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  try {
    const body = await parseRequestBody(req);
    const result = await scoutSinglePlayer({
      query: body.query,
      clubHint: body.clubHint,
      forceRefresh: Boolean(body.forceRefresh),
      cachedPlayer: null
    });
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(result);
  } catch (err) {
    console.error("[VERCEL SCOUT PLAYER ERROR]", err.message);
    return res.status(err.status || 500).json({
      error: err.message || "Erro interno ao consultar jogador."
    });
  }
};
