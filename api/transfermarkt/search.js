const { searchTransfermarktClubs, searchTransfermarktPlayers } = require("../../lib/scoutCore");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  const q = String((req.query && req.query.q) || "").trim();
  const mode = String((req.query && req.query.mode) || "club").toLowerCase() === "player" ? "player" : "club";

  if (!q) {
    return res.status(400).json({ error: "Informe um termo de busca (q)." });
  }

  try {
    const results = mode === "player"
      ? await searchTransfermarktPlayers(q)
      : await searchTransfermarktClubs(q);
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json({ mode, query: q, results });
  } catch (err) {
    console.error("[TM SEARCH ERROR]", err.message);
    return res.status(err.status === 429 ? 429 : 502).json({
      error: `Transfermarkt API indisponível no momento (${err.message}). Tente novamente em alguns segundos.`
    });
  }
};
