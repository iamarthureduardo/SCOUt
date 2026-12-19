const { getTransfermarktClubPlayers } = require("../../lib/scoutCore");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  const id = String((req.query && req.query.id) || "").trim();
  if (!id) {
    return res.status(400).json({ error: "Informe o ID do clube (id)." });
  }

  try {
    const data = await getTransfermarktClubPlayers(id);
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json(data);
  } catch (err) {
    console.error("[TM CLUB ERROR]", err.message);
    return res.status(err.status === 429 ? 429 : 502).json({
      error: `Não foi possível carregar o elenco do Transfermarkt (${err.message}).`
    });
  }
};
