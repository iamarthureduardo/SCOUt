/* =====================================================================
   EQUIPE SCOUT — SERVIDOR LOCAL NODE.JS (ZERO DEPENDÊNCIAS)
   Usa o núcleo compartilhado lib/scoutCore.js (o mesmo das Functions
   Serverless da Vercel) e persiste o cache crescente em data/scout_cache.json.

   Uso local:
     1) Copie .env.example para .env e preencha GEMINI_API_KEY
     2) Execute: node server.js
     3) Abra: http://localhost:3000
   ===================================================================== */
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
const ENV_PATH = path.join(ROOT_DIR, ".env");
const CACHE_PATH = path.join(ROOT_DIR, "data", "scout_cache.json");

/* --------------------- PARSER SIMPLES DE .env --------------------- */
function loadEnvFile() {
  if (!fs.existsSync(ENV_PATH)) return;
  try {
    const raw = fs.readFileSync(ENV_PATH, "utf8");
    const lines = raw.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn("Aviso: não foi possível ler .env:", err.message);
  }
}

loadEnvFile();

const {
  getConfig,
  normalizeText,
  scoutSinglePlayer,
  scoutBriefing,
  searchTransfermarktPlayers,
  searchTransfermarktClubs,
  getTransfermarktClubPlayers,
  parseRequestBody
} = require("./lib/scoutCore");

const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

/* --------------------- CACHE EM DISCO (LOCAL) --------------------- */
function readCache() {
  try {
    if (!fs.existsSync(CACHE_PATH)) {
      fs.writeFileSync(CACHE_PATH, "[]", "utf8");
      return [];
    }
    const raw = fs.readFileSync(CACHE_PATH, "utf8").trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("Aviso ao ler scout_cache.json:", err.message);
    return [];
  }
}

function writeCache(list) {
  const dir = path.dirname(CACHE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(list, null, 2), "utf8");
}

function upsertCachePlayers(newPlayers) {
  const cache = readCache();
  const saved = [];
  for (const player of newPlayers) {
    const key = normalizeText(player.name);
    if (!key) continue;
    const idx = cache.findIndex((c) => normalizeText(c.name) === key);
    if (idx >= 0) {
      cache[idx] = { ...cache[idx], ...player };
      saved.push(cache[idx]);
    } else {
      cache.unshift(player);
      saved.push(player);
    }
  }
  writeCache(cache);
  return saved;
}

/* --------------------- HELPERS HTTP --------------------- */
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  let relPath = pathname === "/" ? "/index.html" : pathname;
  try {
    relPath = decodeURIComponent(relPath);
  } catch (_) {
    res.writeHead(400);
    return res.end("Bad Request");
  }

  // Bloquear acesso a .env, server.js, lib/, api/ e dotfiles
  const baseName = path.basename(relPath);
  if (
    baseName.startsWith(".") ||
    relPath.includes("..") ||
    relPath === "/server.js" ||
    relPath === "/package.json" ||
    relPath === "/vercel.json" ||
    relPath.startsWith("/lib/") ||
    relPath.startsWith("/api/")
  ) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  const fullPath = path.join(ROOT_DIR, relPath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      return res.end("Not Found");
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });
}

/* --------------------- SERVIDOR HTTP --------------------- */
const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;

  try {
    // 1. Health check
    if (req.method === "GET" && pathname === "/api/health") {
      const cfg = getConfig();
      const cache = readCache();
      return sendJson(res, 200, {
        ok: true,
        hasApiKey: cfg.hasApiKey,
        model: cfg.model,
        useSearch: cfg.useSearch,
        tmApiUrl: cfg.tmApiUrl,
        persistentDiskCache: true,
        platform: "local",
        port: PORT,
        cachedCount: cache.length
      });
    }

    // 2. Listar base crescente salva em disco
    if (req.method === "GET" && pathname === "/api/cache") {
      return sendJson(res, 200, {
        players: readCache(),
        persistentDiskCache: true,
        platform: "local"
      });
    }

    // 3. Scout individual de qualquer jogador
    if (req.method === "POST" && pathname === "/api/scout/player") {
      const body = await parseRequestBody(req);
      const query = String(body.query || "").trim();
      const qNorm = normalizeText(query);
      const existingCache = readCache();
      const cachedPlayer = existingCache.find((p) => normalizeText(p.name) === qNorm) || null;

      const result = await scoutSinglePlayer({
        query,
        clubHint: body.clubHint,
        forceRefresh: Boolean(body.forceRefresh),
        cachedPlayer
      });

      if (result.player && !result.fromCache && !result.player.fromPublicFallback) {
        const [saved] = upsertCachePlayers([result.player]);
        result.player = saved;
      }

      return sendJson(res, 200, result);
    }

    // 4. Executar Briefing com 5 nomes reais
    if (req.method === "POST" && pathname === "/api/scout/briefing") {
      const body = await parseRequestBody(req);
      const result = await scoutBriefing({
        briefing: body.briefing || {},
        excludeNames: Array.isArray(body.excludeNames) ? body.excludeNames : []
      });
      const saved = upsertCachePlayers(result.players);
      return sendJson(res, 200, { players: saved });
    }

    // 4.5. Transfermarkt — Busca de clubes ou jogadores
    if (req.method === "GET" && pathname === "/api/transfermarkt/search") {
      const q = String(urlObj.searchParams.get("q") || "").trim();
      const mode = String(urlObj.searchParams.get("mode") || "club").toLowerCase() === "player" ? "player" : "club";
      if (!q) return sendJson(res, 400, { error: "Informe um termo de busca (q)." });
      try {
        const results = mode === "player"
          ? await searchTransfermarktPlayers(q)
          : await searchTransfermarktClubs(q);
        return sendJson(res, 200, { mode, query: q, results });
      } catch (err) {
        return sendJson(res, err.status === 429 ? 429 : 502, {
          error: `Transfermarkt API indisponível no momento (${err.message}).`
        });
      }
    }

    // 4.6. Transfermarkt — Elenco completo de um clube
    if (req.method === "GET" && pathname === "/api/transfermarkt/club") {
      const id = String(urlObj.searchParams.get("id") || "").trim();
      if (!id) return sendJson(res, 400, { error: "Informe o ID do clube (id)." });
      try {
        const data = await getTransfermarktClubPlayers(id);
        return sendJson(res, 200, data);
      } catch (err) {
        return sendJson(res, err.status === 429 ? 429 : 502, {
          error: `Não foi possível carregar o elenco do Transfermarkt (${err.message}).`
        });
      }
    }

    // 5. Arquivos estáticos do Dashboard
    if (req.method === "GET") {
      return serveStatic(req, res, pathname);
    }

    sendJson(res, 404, { error: "Rota não encontrada." });
  } catch (err) {
    console.error("[SCOUT API ERROR]", err.message);
    sendJson(res, err.status || 500, { error: err.message || "Erro interno ao consultar a API." });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  const cfg = getConfig();
  console.log("===============================================================");
  console.log("  EQUIPE SCOUT — SÃO PAULO FUTEBOL CLUBE 2027 (FIDC)");
  console.log(`  Dashboard online em: http://localhost:${PORT}`);
  console.log(`  Modelo Gemini: ${cfg.model} (google_search: ${cfg.useSearch ? "ATIVO" : "DESATIVADO / econômico"})`);
  console.log(`  Transfermarkt API: ${cfg.tmApiUrl}`);
  console.log(`  Cache crescente: data/scout_cache.json (${readCache().length} atleta(s))`);
  if (!cfg.hasApiKey) {
    console.log("");
    console.log("  [ATENÇÃO] GEMINI_API_KEY não encontrada ou ainda com texto exemplo.");
    console.log("  Copie .env.example para .env e cole sua chave gratuita do Google AI Studio:");
    console.log("  https://aistudio.google.com/apikey");
  } else {
    console.log("  Status Gemini API: CHAVE CONFIGURADA ✓");
  }
  console.log("===============================================================");
});
