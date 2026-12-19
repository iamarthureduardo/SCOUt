const { getConfig } = require("../lib/scoutCore");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  const cfg = getConfig();
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    hasApiKey: cfg.hasApiKey,
    model: cfg.model,
    useSearch: cfg.useSearch,
    tmApiUrl: cfg.tmApiUrl,
    persistentDiskCache: false,
    platform: "vercel",
    cachedCount: 0
  });
};
