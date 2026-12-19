/* =====================================================================
   EQUIPE SCOUT — NÚCLEO COMPARTILHADO (LOCAL server.js + VERCEL api/)
   Zero dependências externas (Node.js 18+ nativo).
   ===================================================================== */

function getConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const useSearch = String(process.env.GEMINI_USE_SEARCH || "false").toLowerCase() === "true";
  const hasApiKey = Boolean(apiKey && !apiKey.includes("cole_sua_chave"));
  return { apiKey, model, useSearch, hasApiKey };
}

function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(str) {
  return normalizeText(str).replace(/\s+/g, "-").slice(0, 40) || "atleta";
}

function clamp(num, min, max, fallback) {
  const n = Number(num);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function toPos(rawPos) {
  const p = normalizeText(rawPos).toUpperCase();
  const allowed = ["GOL", "ZAG", "AD", "AE", "VOL", "MC", "MEI", "SA", "CA"];
  if (allowed.includes(p)) return p;
  if (p.includes("GOL") || p.includes("GK") || p.includes("ARQ")) return "GOL";
  if (p.includes("ZAG") || p.includes("DEF") || p.includes("CB")) return "ZAG";
  if (p.includes("LD") || p.includes("AD") || p.includes("RB") || p.includes("RWB") || p.includes("DIREIT")) return "AD";
  if (p.includes("LE") || p.includes("AE") || p.includes("LB") || p.includes("LWB") || p.includes("ESQUERD")) return "AE";
  if (p.includes("VOL") || p.includes("CDM") || p.includes("DMF")) return "VOL";
  if (p.includes("MEI") || p.includes("CAM") || p.includes("AMF") || p.includes("ARMAD")) return "MEI";
  if (p.includes("MC") || p.includes("CM") || p.includes("CMF") || p.includes("MEIO")) return "MC";
  if (p.includes("CA") || p.includes("ST") || p.includes("CF") || p.includes("CENTR")) return "CA";
  if (p.includes("SA") || p.includes("PONTA") || p.includes("LW") || p.includes("RW") || p.includes("SS") || p.includes("ATA")) return "SA";
  return "MC";
}

function toDealType(raw) {
  const d = normalizeText(raw);
  // Checar empréstimo ANTES de pré-contrato (evita "emprestimo" casar com "pre")
  if (d.includes("empr") || d.includes("loan")) return "Empréstimo";
  if (/\bpre[\s-]*contrato\b/.test(d) || d.includes("precontract")) return "Pré-Contrato";
  if (d.includes("livre") || d.includes("sem clube") || d.includes("free agent") || d === "free") return "Livre";
  return "Compra";
}

function isContractExpiringSoon(contractEnd) {
  const c = normalizeText(contractEnd);
  if (!c) return false;
  if (c.includes("livre") || c.includes("free") || c.includes("sem contrato")) return true;
  if (c.includes("2026")) return true;
  if (/2027[\s/-]*(0?[1-6])\b/.test(c)) return true;
  if (/(jan|fev|feb|mar|abr|apr|mai|may|jun)[a-z]*[\s/-]*2027/.test(c)) return true;
  return false;
}

function isContractLongTerm(contractEnd) {
  const c = normalizeText(contractEnd);
  if (!c) return false;
  if (/(2028|2029|2030|2031|2032)/.test(c)) return true;
  if (/2027[\s/-]*(0?[7-9]|1[0-2])\b/.test(c)) return true;
  if (/(jul|ago|aug|set|sep|out|oct|nov|dez|dec)[a-z]*[\s/-]*2027/.test(c)) return true;
  return false;
}

function hasActiveClubName(club) {
  const c = normalizeText(club);
  if (!c) return false;
  if (c.includes("sem clube") || c === "livre" || c.includes("desconhecid") || c.includes("nao informado") || c.includes("free agent")) {
    return false;
  }
  return true;
}

function toSafStatus(raw, salaryBRL, askingPriceBRL) {
  const s = normalizeText(raw);
  if (s.includes("alerta") || salaryBRL > 180000 || askingPriceBRL > 9500000) return "Alerta Financeiro";
  if (s.includes("oportunidade") || askingPriceBRL === 0) return "Oportunidade";
  if (s.includes("aprovado")) return "Aprovado SAF";
  if (s.includes("analise")) return "Em Análise";
  return salaryBRL <= 160000 && askingPriceBRL <= 6500000 ? "Aprovado SAF" : "Em Análise";
}

function toMarket(rawMarket, country) {
  const m = normalizeText(rawMarket);
  const c = normalizeText(country);
  if (m.includes("brasil") || c === "brasil" || c === "brazil") return "Brasil";
  return "Mercosul";
}

function toFoot(raw) {
  const f = normalizeText(raw);
  if (f.includes("canh") || f.includes("esquerd") || f.includes("left")) return "Canhoto";
  if (f.includes("amb")) return "Ambidestro";
  return "Destro";
}

/* --------------------- PARSE DEFENSIVO DE JSON --------------------- */
function extractJsonFromText(text) {
  const cleaned = String(text || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBracket !== -1 && lastBracket > firstBracket && (firstBrace === -1 || firstBracket < firstBrace)) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
    }
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("A resposta da IA não conteve um JSON válido.");
  }
}

/* --------------------- DADOS PÚBLICOS GRATUITOS (SEM CHAVE) --------------------- */
function calcAgeFromDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 15 && age <= 45 ? age : null;
}

function parseHeightCm(rawHeight) {
  const s = String(rawHeight || "").toLowerCase();
  if (!s) return null;
  const meterMatch = s.match(/([12])[.,](\d{2})\s*m?/);
  if (meterMatch) return Number(meterMatch[1]) * 100 + Number(meterMatch[2]);
  const cmMatch = s.match(/\b(1[5-9]\d|2[01]\d)\s*cm?\b/);
  if (cmMatch) return Number(cmMatch[1]);
  return null;
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "EquipeScoutNovorizontino/1.0"
    },
    signal: AbortSignal.timeout(timeoutMs || 5000)
  });
  if (!res.ok) return null;
  return res.json();
}

async function fetchTheSportsDb(query, clubHint) {
  try {
    const url = `https://www.thesportsdb.com/api/v1/json/3/searchplayers.php?p=${encodeURIComponent(query)}`;
    const data = await fetchJsonWithTimeout(url, 5000);
    const list = data && Array.isArray(data.player) ? data.player : [];
    const soccer = list.filter((p) => normalizeText(p.strSport).includes("soccer") || normalizeText(p.strSport).includes("football"));
    if (!soccer.length) return null;

    const hintNorm = normalizeText(clubHint);
    const qNorm = normalizeText(query);
    let chosen = soccer[0];
    if (hintNorm) {
      const byClub = soccer.find((p) => normalizeText(p.strTeam).includes(hintNorm));
      if (byClub) chosen = byClub;
    } else {
      const exact = soccer.find((p) => normalizeText(p.strPlayer) === qNorm);
      if (exact) chosen = exact;
    }

    const sources = [];
    if (chosen.idPlayer) {
      sources.push({
        title: `TheSportsDB — ${chosen.strPlayer}`,
        url: `https://www.thesportsdb.com/player/${chosen.idPlayer}`
      });
    }

    return {
      name: chosen.strPlayer || query,
      club: chosen.strTeam || "",
      country: chosen.strNationality || "",
      age: calcAgeFromDate(chosen.dateBorn),
      heightCm: parseHeightCm(chosen.strHeight),
      pos: chosen.strPosition || "",
      foot: chosen.strSide || "",
      description: String(chosen.strDescriptionPT || chosen.strDescriptionEN || "").slice(0, 900).trim(),
      sources
    };
  } catch (_) {
    return null;
  }
}

async function fetchWikipediaSummary(query, clubHint) {
  const langs = ["pt", "en"];
  const footballRegex = /(futebol|football|soccer|atacante|zagueiro|goleiro|volante|lateral|meio[\s-]?camp|meia|centroavante|ponta|midfielder|forward|defender|goalkeeper|winger|striker|clube|selecao|seleção|league|campeonato)/i;
  const junkTitleRegex = /(^\d+\s+de\s+|^\d{4}$|^lista de |^list of )/i;

  for (const lang of langs) {
    try {
      const term = clubHint
        ? `${query} ${clubHint} ${lang === "pt" ? "futebolista" : "footballer"}`
        : `${query} ${lang === "pt" ? "futebolista" : "footballer"}`;
      const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=5&format=json`;
      const searchData = await fetchJsonWithTimeout(searchUrl, 5000);
      const hits = searchData && searchData.query && Array.isArray(searchData.query.search)
        ? searchData.query.search
        : [];
      if (!hits.length) continue;

      const qNorm = normalizeText(query);
      const qFirst = qNorm.split(" ")[0] || "";
      const validHits = hits.filter((h) => h && h.title && !junkTitleRegex.test(h.title));
      const candidateHits = [
        ...validHits.filter((h) => qFirst && normalizeText(h.title).includes(qFirst)),
        ...validHits.filter((h) => !qFirst || !normalizeText(h.title).includes(qFirst))
      ].slice(0, 2);

      for (const hit of candidateHits) {
        const sumUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`;
        const sum = await fetchJsonWithTimeout(sumUrl, 5000);
        if (!sum || !sum.extract) continue;
        const extract = String(sum.extract).slice(0, 900).trim();
        if (!footballRegex.test(extract)) continue;

        return {
          title: sum.title || hit.title,
          extract,
          url: (sum.content_urls && sum.content_urls.desktop && sum.content_urls.desktop.page)
            || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/\s+/g, "_"))}`,
          lang
        };
      }
    } catch (_) {
      // tenta próximo idioma
    }
  }
  return null;
}

async function fetchPublicPlayerContext(query, clubHint) {
  const [tsdb, wiki] = await Promise.all([
    fetchTheSportsDb(query, clubHint),
    fetchWikipediaSummary(query, clubHint)
  ]);

  if (!tsdb && !wiki) return null;

  const sources = [];
  const seen = new Set();
  const pushSource = (s) => {
    if (s && s.url && !seen.has(s.url)) {
      seen.add(s.url);
      sources.push(s);
    }
  };
  if (tsdb && Array.isArray(tsdb.sources)) tsdb.sources.forEach(pushSource);
  if (wiki && wiki.url) pushSource({ title: `Wikipedia (${wiki.lang.toUpperCase()}) — ${wiki.title}`, url: wiki.url });

  return {
    name: (tsdb && tsdb.name) || (wiki && wiki.title) || query,
    club: (tsdb && tsdb.club) || clubHint || "",
    country: (tsdb && tsdb.country) || "",
    age: tsdb ? tsdb.age : null,
    heightCm: tsdb ? tsdb.heightCm : null,
    pos: tsdb ? tsdb.pos : "",
    foot: tsdb ? tsdb.foot : "",
    description: (tsdb && tsdb.description) || (wiki && wiki.extract) || "",
    wikiExtract: wiki ? wiki.extract : "",
    sources
  };
}

/* --------------------- NORMALIZADOR DE ATLETA --------------------- */
function normalizePlayer(raw, sources, meta) {
  const extra = meta || {};
  const name = String(raw.name || "Atleta Desconhecido").trim();
  const pos = toPos(raw.pos);
  const country = String(raw.country || "Brasil").trim();
  const market = toMarket(raw.market, country);
  const club = String(raw.club || "Clube não informado").trim();
  const contractEnd = String(raw.contractEnd || "Sob consulta").trim();
  const hasClub = hasActiveClubName(club);

  let dealType = toDealType(raw.dealType);
  if (dealType === "Pré-Contrato" && !isContractExpiringSoon(contractEnd)) {
    dealType = "Compra";
  } else if (dealType === "Livre" && hasClub && isContractLongTerm(contractEnd)) {
    dealType = "Compra";
  }

  const marketValueBRL = Math.max(0, Math.round(Number(raw.marketValueBRL) || 0));
  let askingPriceBRL = Math.max(0, Math.round(Number(raw.askingPriceBRL ?? 0) || 0));
  if (dealType === "Livre" || dealType === "Pré-Contrato") {
    askingPriceBRL = 0;
  } else if (dealType === "Compra" && askingPriceBRL === 0 && marketValueBRL > 0) {
    askingPriceBRL = marketValueBRL;
  } else if (dealType === "Empréstimo" && askingPriceBRL === 0 && marketValueBRL > 0) {
    askingPriceBRL = Math.round((marketValueBRL * 0.15) / 100000) * 100000;
    if (marketValueBRL >= 2000000 && askingPriceBRL < 300000) askingPriceBRL = 300000;
  }

  const estSalaryBRL = Math.max(25000, Math.round(Number(raw.estSalaryBRL) || 120000));
  const dnaRaw = raw.dna || {};

  const pros = Array.isArray(raw.pros) && raw.pros.length
    ? raw.pros.slice(0, 4).map((x) => String(x))
    : ["Perfil analisado automaticamente via Scout IA."];
  const cons = Array.isArray(raw.cons) && raw.cons.length
    ? raw.cons.slice(0, 3).map((x) => String(x))
    : ["Validar valores exatos de contrato no Transfermarkt/save antes de fechar."];

  return {
    id: `tg-api-${slugify(name)}`,
    name,
    club,
    league: String(raw.league || "Liga monitorada").trim(),
    country,
    market,
    age: clamp(raw.age, 16, 44, 25),
    heightCm: clamp(raw.heightCm, 155, 210, 180),
    foot: toFoot(raw.foot),
    pos,
    secondaryPos: raw.secondaryPos ? toPos(raw.secondaryPos) : "",
    role352: String(raw.role352 || `Opção para ${pos} no bloco reativo`).trim(),
    dealType,
    marketValueBRL,
    askingPriceBRL,
    estSalaryBRL,
    contractEnd,
    tacticalFit: clamp(raw.tacticalFit, 45, 97, 80),
    dna: {
      duelos: clamp(dnaRaw.duelos, 45, 97, 76),
      transicao: clamp(dnaRaw.transicao, 45, 97, 76),
      bolaAerea: clamp(dnaRaw.bolaAerea, 45, 97, 74),
      intensidade: clamp(dnaRaw.intensidade, 45, 97, 78)
    },
    safStatus: toSafStatus(raw.safStatus, estSalaryBRL, askingPriceBRL),
    scoutName: extra.scoutName || "Scout IA (Gemini)",
    summary2026: String(raw.summary2026 || "Relatório gerado automaticamente.").trim(),
    pros,
    cons,
    pesTip: String(raw.pesTip || "Confira os atributos físicos e de marcação no PES 2021 + Gogosz Ultimate antes de enviar proposta.").trim(),
    sources: Array.isArray(sources) ? sources : [],
    fromApi: true,
    fromPublicFallback: Boolean(extra.fromPublicFallback),
    updatedAt: new Date().toISOString().slice(0, 10)
  };
}

function buildFallbackPlayerFromPublicData(publicData, query, clubHint) {
  const name = publicData.name || query;
  const pos = toPos(publicData.pos || "MC");
  const country = publicData.country || "Não informado";
  const club = publicData.club || clubHint || "Clube não informado";
  const age = publicData.age || 26;
  const heightCm = publicData.heightCm || (pos === "GOL" ? 190 : pos === "ZAG" ? 186 : pos === "CA" ? 184 : 178);
  const foot = toFoot(publicData.foot || "Destro");
  const market = toMarket("", country);

  const baseDna = {
    GOL: { duelos: 78, transicao: 70, bolaAerea: heightCm >= 189 ? 86 : 79, intensidade: 74 },
    ZAG: { duelos: 84, transicao: 70, bolaAerea: heightCm >= 185 ? 86 : 77, intensidade: 79 },
    AD:  { duelos: 79, transicao: 83, bolaAerea: heightCm >= 180 ? 76 : 68, intensidade: 85 },
    AE:  { duelos: 79, transicao: 83, bolaAerea: heightCm >= 180 ? 76 : 68, intensidade: 85 },
    VOL: { duelos: 85, transicao: 77, bolaAerea: heightCm >= 183 ? 80 : 72, intensidade: 86 },
    MC:  { duelos: 78, transicao: 82, bolaAerea: 72, intensidade: 83 },
    MEI: { duelos: 69, transicao: 84, bolaAerea: 64, intensidade: 77 },
    SA:  { duelos: 74, transicao: 87, bolaAerea: 67, intensidade: 82 },
    CA:  { duelos: 84, transicao: 76, bolaAerea: heightCm >= 184 ? 86 : 76, intensidade: 78 }
  }[pos] || { duelos: 76, transicao: 76, bolaAerea: 74, intensidade: 78 };

  const tacticalFit = Math.round((baseDna.duelos + baseDna.transicao + baseDna.bolaAerea + baseDna.intensidade) / 4);
  const rawSummary = publicData.wikiExtract || publicData.description || "Perfil localizado em fontes públicas esportivas.";
  const summary2026 = rawSummary.length > 360 ? rawSummary.slice(0, 357) + "..." : rawSummary;

  const marketValueBRL = age <= 24 ? 5000000 : age <= 29 ? 4000000 : 2500000;
  const estSalaryBRL = age <= 23 ? 95000 : age <= 29 ? 135000 : 145000;

  return normalizePlayer({
    name,
    club,
    league: "Validar liga no Transfermarkt/Sofascore",
    country,
    market,
    age,
    heightCm,
    foot,
    pos,
    secondaryPos: "",
    role352: `Avaliação base para ${pos} no DNA reativo (ajuste fino manual disponível)`,
    dealType: "Empréstimo",
    marketValueBRL,
    askingPriceBRL: Math.round(marketValueBRL * 0.2),
    estSalaryBRL,
    contractEnd: "Sob consulta",
    tacticalFit,
    dna: baseDna,
    safStatus: "Em Análise",
    summary2026,
    pros: [
      `Dados biográficos reais obtidos via TheSportsDB/Wikipedia (${club}, ${age} anos)`,
      "Estimativa financeira conservadora pronta para ajuste com valores do PES 2021"
    ],
    cons: [
      "Cota da Gemini API (429) impediu análise tática detalhada neste momento",
      "Valores de passe, salário e fim de contrato são estimativas base — confirme no Transfermarkt/save"
    ],
    pesTip: "Use os campos 'Taxa no PES' e 'Salário PES' acima para rodar uma avaliação exata da SAF com os números da sua Master League."
  }, publicData.sources, {
    scoutName: "Dados Públicos (TheSportsDB/Wikipedia)",
    fromPublicFallback: true
  });
}

/* --------------------- CHAMADA GEMINI (FALLBACK DE GROUNDING & MODELOS) --------------------- */
function extractGeminiErrorSummary(status, rawText) {
  try {
    const parsed = JSON.parse(rawText);
    const err = parsed && parsed.error;
    if (err && err.message) {
      return `Erro na Gemini API (${status}): ${err.message}`;
    }
  } catch (_) {}
  return `Erro na Gemini API (${status}): ${String(rawText || "").slice(0, 400)}`;
}

async function callSingleGeminiRequest(apiKey, model, prompt, withSearch) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const payload = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: withSearch
      ? { temperature: 0.3 }
      : { temperature: 0.3, responseMimeType: "application/json" }
  };

  if (withSearch) {
    // Não definir responseMimeType: "application/json" junto com tools google_search
    payload.tools = [{ google_search: {} }];
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    const err = new Error(extractGeminiErrorSummary(response.status, errText));
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  const candidate = data.candidates && data.candidates[0];
  if (!candidate || !candidate.content || !Array.isArray(candidate.content.parts)) {
    throw new Error("Resposta vazia da Gemini API.");
  }

  const text = candidate.content.parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("\n")
    .trim();

  const grounding = candidate.groundingMetadata || {};
  const chunks = Array.isArray(grounding.groundingChunks) ? grounding.groundingChunks : [];
  const sources = [];
  const seenUrls = new Set();
  for (const ch of chunks) {
    const web = ch && ch.web;
    if (web && web.uri && !seenUrls.has(web.uri)) {
      seenUrls.add(web.uri);
      sources.push({
        title: web.title || web.uri,
        url: web.uri
      });
    }
  }

  return { text, sources: sources.slice(0, 6), modelUsed: model, usedSearch: withSearch };
}

async function callGemini(prompt) {
  const cfg = getConfig();
  if (!cfg.hasApiKey) {
    const err = new Error("GEMINI_API_KEY não configurada. Configure na Vercel (Environment Variables) ou no arquivo .env local.");
    err.status = 401;
    throw err;
  }

  const candidates = [
    cfg.model,
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-lite",
    "gemini-2.5-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError = null;
  for (const model of candidates) {
    if (cfg.useSearch) {
      try {
        return await callSingleGeminiRequest(cfg.apiKey, model, prompt, true);
      } catch (err) {
        lastError = err;
        if (err.status === 429 || err.status === 403 || err.status === 400) {
          console.warn(`[GEMINI] ${model} com google_search falhou (${err.status}). Tentando sem google_search...`);
        } else if (err.status === 404) {
          continue;
        } else {
          throw err;
        }
      }
    }

    try {
      return await callSingleGeminiRequest(cfg.apiKey, model, prompt, false);
    } catch (err) {
      lastError = err;
      if (err.status === 404 || err.status === 429) {
        console.warn(`[GEMINI] ${model} sem search falhou (${err.status}). Tentando próximo modelo...`);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("Nenhum modelo Gemini disponível respondeu.");
}

/* --------------------- PROMPTS ESPECIALIZADOS --------------------- */
function buildSinglePlayerPrompt(query, clubHint, publicData) {
  const hintText = clubHint ? ` (clube/pista informada: ${clubHint})` : "";
  const ctxObj = {};
  if (publicData) {
    if (publicData.name) ctxObj.nome = publicData.name;
    if (publicData.club) ctxObj.clube = publicData.club;
    if (publicData.country) ctxObj.nacionalidade = publicData.country;
    if (publicData.age) ctxObj.idade = publicData.age;
    if (publicData.heightCm) ctxObj.alturaCm = publicData.heightCm;
    if (publicData.pos) ctxObj.posicao = publicData.pos;
    if (publicData.foot) ctxObj.pe = publicData.foot;
    const summaryText = (publicData.wikiExtract || publicData.description || "").slice(0, 650).trim();
    if (summaryText) ctxObj.resumo = summaryText;
  }
  const ctxBlock = Object.keys(ctxObj).length > 0
    ? `\nContexto público parcial de apoio (se faltar algum campo, use seu conhecimento real atualizado — NÃO assuma "Sem Clube" só porque o campo não veio):\n${JSON.stringify(ctxObj)}\n`
    : "";

  return `Você é um analista de mercado e Coordenador de Scout (CIFUT) do Grêmio Novorizontino em dezembro de 2026 (temporada 2027, Série A).

REGRAS CRÍTICAS DE REALISMO DE MERCADO (NUNCA VIOLE):
1. Os campos "club", "league", "contractEnd", "marketValueBRL", "askingPriceBRL", "estSalaryBRL" e "dealType" DEVEM refletir a REALIDADE ATUAL do jogador no mercado mundial.
2. NUNCA reduza o salário ou valor de mercado, e NUNCA marque um jogador com contrato ativo como "Livre" ou "Pré-Contrato", para tentar fazê-lo caber no orçamento do Novorizontino! Se o jogador for caro, reporte o preço/salário REAL (ex: astro mundial R$ 2M–15M/mês; titular consolidado de Série A R$ 300k–900k/mês; jogador médio de Série A R$ 150k–300k/mês; jovem/Série B R$ 60k–180k/mês) e coloque "safStatus": "Alerta Financeiro".
3. Critério estrito para "dealType":
   - "Compra": PADRÃO para qualquer jogador com contrato vigente. Informe "askingPriceBRL" realista (geralmente entre 90% e 130% de marketValueBRL, nunca 0).
   - "Empréstimo": apenas para jovens ou reservas com chance real de empréstimo; informe taxa de empréstimo realista em "askingPriceBRL" (ex: 10% a 20% do valor de mercado).
   - "Pré-Contrato": APENAS se o contrato real terminar até 2027-06.
   - "Livre": APENAS se o atleta estiver realmente sem clube ("Sem Clube") ou com contrato encerrado em 2026-12.
4. Câmbio de referência: 1 EUR = R$ 6,10 (retorne inteiros em BRL).

Analise o jogador de futebol: "${query}"${hintText}.
${ctxBlock}
Somente para avaliar "tacticalFit", "dna" e "safStatus" (sem alterar valores reais!), use o perfil do Novorizontino 2027:
- DNA 100% reativo (3-5-2 / 5-4-1 / 4-4-2): duelos físicos, bola aérea, intensidade defensiva e transição rápida.
- Teto salarial padrão da SAF: R$ 180.000/mês (exceção até R$ 250.000/mês) | Caixa total de compras: ~R$ 20M.

Retorne EXCLUSIVAMENTE um único objeto JSON válido (sem texto antes ou depois, sem markdown), exatamente com esta estrutura:
{
  "name": "Nome completo/conhecido do jogador",
  "club": "Clube real atual em 2026/2027",
  "league": "Liga real atual",
  "country": "Nacionalidade",
  "market": "Brasil" ou "Mercosul" (use Mercosul para qualquer jogador fora do Brasil ou estrangeiro),
  "age": 26,
  "heightCm": 182,
  "foot": "Destro" ou "Canhoto" ou "Ambidestro",
  "pos": uma dentre ["GOL","ZAG","AD","AE","VOL","MC","MEI","SA","CA"],
  "secondaryPos": "" ou uma dentre ["GOL","ZAG","AD","AE","VOL","MC","MEI","SA","CA"],
  "role352": "Descrição curta do papel no 3-5-2 / 5-4-1 / 4-4-2",
  "dealType": uma dentre ["Compra","Empréstimo","Pré-Contrato","Livre"],
  "marketValueBRL": numero inteiro REAL em BRL,
  "askingPriceBRL": numero inteiro REAL em BRL (nunca 0 para Compra),
  "estSalaryBRL": numero inteiro mensal REAL em BRL,
  "contractEnd": "ex: 2028-12 (ou Livre apenas se sem clube)",
  "tacticalFit": inteiro de 45 a 97 avaliando encaixe no DNA reativo do Novorizontino,
  "dna": {
    "duelos": inteiro 45 a 97,
    "transicao": inteiro 45 a 97,
    "bolaAerea": inteiro 45 a 97,
    "intensidade": inteiro 45 a 97
  },
  "safStatus": uma dentre ["Aprovado SAF","Oportunidade","Em Análise","Alerta Financeiro"],
  "summary2026": "Resumo real de 2-3 frases sobre a temporada 2026, características, lesões/contexto de mercado",
  "pros": ["ponto forte 1", "ponto forte 2", "ponto forte 3"],
  "cons": ["ponto de atenção 1", "ponto de atenção 2"],
  "pesTip": "Dica prática de 1 frase de como escalar/usar no PES 2021"
}`;
}

function buildBriefingPrompt(briefing, excludeNames) {
  const excluded = Array.isArray(excludeNames) && excludeNames.length
    ? excludeNames.slice(0, 80).join(", ")
    : "nenhum";

  return `Você é o Chefe de Scout do Grêmio Novorizontino SAF preparando o elenco para o Brasileirão Série A de 2027.
Contexto rígido:
- Modelo de jogo: DNA 100% reativo (3-5-2 / 5-4-1 / 4-4-2) — duelos físicos, bola aérea, transição rápida, intensidade defensiva.
- Realidade financeira SAF "pés no chão": caixa enxuto, teto salarial padrão R$ 180.000/mês, priorizar custo-benefício, empréstimos, livres e jogadores sub-28 com margem de valorização.
- Câmbio referência: 1 EUR = R$ 6,10.
- Use valores de mercado, salários e tipos de negócio REAIS (não zere askingPriceBRL para jogadores com contrato vigente).

Recomende EXATAMENTE 5 jogadores REAIS e ATIVOS em 2026/2027 que se encaixem neste briefing:
- Título: ${briefing.title || ""}
- Posição desejada: ${briefing.pos || ""}
- Esquema alvo: ${briefing.formation || "3-5-2 / 5-4-1"}
- Mercado: ${briefing.market || "Brasil + Mercosul"}
- Modelo de negócio preferido: ${briefing.dealType || "Empréstimo ou Compra acessível"}
- Taxa máxima (BRL): ${Number(briefing.maxFeeBRL) || 5000000}
- Salário mensal máximo (BRL): ${Number(briefing.maxSalaryBRL) || 165000}
- Faixa etária: ${briefing.ageRange || "20–29 anos"}
- Perfil detalhado: ${briefing.profile || ""}

NÃO repita nenhum destes jogadores já no elenco/radar: ${excluded}.

Retorne EXCLUSIVAMENTE um array JSON válido com 5 objetos (sem texto extra, sem markdown). Cada objeto deve seguir exatamente:
[
  {
    "name": "Nome do jogador",
    "club": "Clube atual em 2026/2027",
    "league": "Liga atual",
    "country": "País",
    "market": "Brasil" ou "Mercosul",
    "age": 25,
    "heightCm": 182,
    "foot": "Destro" ou "Canhoto" ou "Ambidestro",
    "pos": uma dentre ["GOL","ZAG","AD","AE","VOL","MC","MEI","SA","CA"],
    "secondaryPos": "",
    "role352": "Papel no esquema",
    "dealType": uma dentre ["Compra","Empréstimo","Pré-Contrato","Livre"],
    "marketValueBRL": numero inteiro em BRL,
    "askingPriceBRL": numero inteiro em BRL (0 apenas se livre/pré-contrato),
    "estSalaryBRL": numero inteiro mensal em BRL,
    "contractEnd": "ex: 2027-12",
    "tacticalFit": inteiro 50 a 97,
    "dna": { "duelos": 80, "transicao": 80, "bolaAerea": 75, "intensidade": 82 },
    "safStatus": uma dentre ["Aprovado SAF","Oportunidade","Em Análise","Alerta Financeiro"],
    "summary2026": "Resumo real de 2 frases sobre desempenho recente em 2026",
    "pros": ["ponto forte 1", "ponto forte 2", "ponto forte 3"],
    "cons": ["ponto de atenção 1", "ponto de atenção 2"],
    "pesTip": "Dica rápida para uso no PES 2021"
  }
]`;
}

/* --------------------- ORQUESTRADORES --------------------- */
async function scoutSinglePlayer({ query, clubHint, forceRefresh, cachedPlayer }) {
  const cleanQuery = String(query || "").trim();
  const cleanHint = String(clubHint || "").trim();
  if (!cleanQuery) {
    const err = new Error("Informe o nome do jogador para pesquisar.");
    err.status = 400;
    throw err;
  }

  if (!forceRefresh && cachedPlayer && !cachedPlayer.fromPublicFallback) {
    return { player: cachedPlayer, fromCache: true };
  }

  const publicData = await fetchPublicPlayerContext(cleanQuery, cleanHint);

  try {
    const aiResult = await callGemini(buildSinglePlayerPrompt(cleanQuery, cleanHint, publicData));
    const parsed = extractJsonFromText(aiResult.text);
    const playerObj = Array.isArray(parsed) ? parsed[0] : parsed;
    const mergedSources = [...(aiResult.sources || [])];
    if (publicData && Array.isArray(publicData.sources)) {
      publicData.sources.forEach((s) => {
        if (!mergedSources.some((m) => m.url === s.url)) mergedSources.push(s);
      });
    }
    const player = normalizePlayer(playerObj, mergedSources.slice(0, 6), {
      scoutName: `Scout IA (${aiResult.modelUsed}${aiResult.usedSearch ? " + Search" : ""})`,
      fromPublicFallback: false
    });
    return { player, fromCache: false };
  } catch (aiErr) {
    console.warn("[GEMINI FALLBACK]", aiErr.message);
    if (publicData) {
      if (cachedPlayer && !cachedPlayer.fromPublicFallback) {
        return {
          player: cachedPlayer,
          fromCache: true,
          warning: `Cota da Gemini API atingida (${aiErr.status || "erro"}). Exibindo dossiê completo já salvo no cache.`
        };
      }
      const fallbackPlayer = buildFallbackPlayerFromPublicData(publicData, cleanQuery, cleanHint);
      return {
        player: fallbackPlayer,
        fromCache: false,
        warning: `Cota da Gemini API atingida (${aiErr.status || "429"}). Dossiê montado automaticamente via TheSportsDB/Wikipedia — ajuste taxa/salário do PES se necessário.`
      };
    }

    if (aiErr.status === 429) {
      const err = new Error("Cota gratuita da Gemini API esgotada (429) e não localizamos o atleta em TheSportsDB/Wikipedia. Aguarde o reset da cota ou confira em https://aistudio.google.com/rate-limit.");
      err.status = 429;
      throw err;
    }
    throw aiErr;
  }
}

async function scoutBriefing({ briefing, excludeNames }) {
  try {
    const aiResult = await callGemini(buildBriefingPrompt(briefing || {}, excludeNames || []));
    const parsed = extractJsonFromText(aiResult.text);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const players = arr.slice(0, 5).map((item) => normalizePlayer(item, aiResult.sources, {
      scoutName: `Scout IA (${aiResult.modelUsed})`,
      fromPublicFallback: false
    }));
    return { players };
  } catch (aiErr) {
    if (aiErr.status === 429) {
      const err = new Error("Cota gratuita da Gemini API esgotada (429). Confira seus limites em https://aistudio.google.com/rate-limit ou aguarde o reset para rodar briefings em lote.");
      err.status = 429;
      throw err;
    }
    throw aiErr;
  }
}

/* --------------------- PARSER DE BODY (VERCEL + NODE HTTP) --------------------- */
function parseRequestBody(req) {
  if (req.body && typeof req.body === "object") {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === "string" && req.body.trim()) {
    try {
      return Promise.resolve(JSON.parse(req.body));
    } catch (_) {
      return Promise.reject(new Error("JSON inválido na requisição."));
    }
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error("Corpo da requisição muito grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error("JSON inválido na requisição."));
      }
    });
    req.on("error", reject);
  });
}

module.exports = {
  getConfig,
  normalizeText,
  scoutSinglePlayer,
  scoutBriefing,
  parseRequestBody
};
