module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    players: [],
    persistentDiskCache: false,
    platform: "vercel"
  });
};
