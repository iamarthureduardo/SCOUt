/* =====================================================================
   EQUIPE SCOUT — GRÊMIO NOVORIZONTINO SAF 2027
   Controlador SPA (100% Vanilla JS, zero fetch, compatível com file://)
   ===================================================================== */
(function () {
  const STORAGE_KEY = "spfc_scout_2027_v1";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildDefaultState() {
    const db = window.SCOUT_DB;
    return {
      club: deepClone(db.club),
      squad: deepClone(db.squad),
      targets: deepClone(db.targets),
      briefings: deepClone(db.briefings),
      departures: deepClone(db.recentDepartures || []),
      watchlist: ["tg-patrick", "tg-marcos-paulo", "tg-romulo", "tg-alex-luna"],
      compareIds: ["tg-romulo", "tg-alex-luna", "tg-bruno-zapelli"],
      transactions: [],
      currency: db.club.currency.default || "BRL",
      eurRate: db.club.currency.eurRate || 6.10,
      formation: "4-2-3-1",
      onlyWatchlist: false
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return buildDefaultState();
      const parsed = JSON.parse(raw);
      const def = buildDefaultState();
      return {
        ...def,
        ...parsed,
        club: parsed.club || def.club,
        squad: Array.isArray(parsed.squad) ? parsed.squad : def.squad,
        targets: Array.isArray(parsed.targets) ? parsed.targets : def.targets,
        briefings: Array.isArray(parsed.briefings) ? parsed.briefings : def.briefings,
        departures: Array.isArray(parsed.departures) ? parsed.departures : def.departures,
        watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
        compareIds: Array.isArray(parsed.compareIds) ? parsed.compareIds : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      };
    } catch (e) {
      return buildDefaultState();
    }
  }

  let state = loadState();
  let lastSimResult = null;
  let lastSimProposal = null;
  const apiState = {
    reachable: false,
    hasApiKey: false,
    model: "",
    cachedCount: 0,
    persistentDiskCache: false,
    platform: "offline",
    busy: false
  };

  const tmState = {
    mode: "club",
    clubName: "",
    clubs: [],
    players: []
  };

  function normName(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function mergeTargetsIntoState(newPlayers) {
    if (!Array.isArray(newPlayers)) return;
    newPlayers.forEach((player) => {
      if (!player || !player.name) return;
      const key = normName(player.name);
      const idx = state.targets.findIndex((t) => t.id === player.id || normName(t.name) === key);
      if (idx >= 0) {
        state.targets[idx] = { ...state.targets[idx], ...player };
      } else {
        state.targets.unshift(player);
      }
    });
  }

  function updateApiStatusUI() {
    const pill = document.getElementById("apiStatusPill");
    const badge = document.getElementById("aiCacheCountBadge");
    if (badge) {
      badge.textContent = apiState.persistentDiskCache
        ? `Cache em disco: ${apiState.cachedCount} atleta(s)`
        : `Cache local: ${apiState.cachedCount} atleta(s)`;
    }
    if (!pill) return;

    if (!apiState.reachable) {
      pill.className = "api-status-pill offline";
      pill.textContent = "Modo Offline";
      pill.title = "Inicie 'node server.js' localmente ou acesse o deploy na Vercel para consultar qualquer jogador via Gemini API.";
    } else if (!apiState.hasApiKey) {
      pill.className = "api-status-pill warn";
      pill.textContent = apiState.platform === "vercel" ? "Chave ausente na Vercel" : "Chave ausente no .env";
      pill.title = apiState.platform === "vercel"
        ? "Configure GEMINI_API_KEY nas Environment Variables do projeto na Vercel e faça Redeploy."
        : "Servidor Node online! Copie .env.example para .env e cole sua GEMINI_API_KEY.";
    } else {
      pill.className = "api-status-pill online";
      pill.textContent = apiState.platform === "vercel" ? "Scout IA Online (Vercel)" : "Scout IA Online";
      pill.title = `Conectado à Gemini API (${apiState.model})`;
    }
  }

  async function initApiBridge() {
    if (!window.location.protocol.startsWith("http")) {
      updateApiStatusUI();
      return;
    }
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error("offline");
      const info = await res.json();
      apiState.reachable = true;
      apiState.hasApiKey = Boolean(info.hasApiKey);
      apiState.model = info.model || "";
      apiState.persistentDiskCache = Boolean(info.persistentDiskCache);
      apiState.platform = info.platform || "local";
      apiState.cachedCount = Number(info.cachedCount) || 0;

      if (apiState.persistentDiskCache) {
        const cacheRes = await fetch("/api/cache", { cache: "no-store" });
        if (cacheRes.ok) {
          const cacheData = await cacheRes.json();
          const serverPlayers = Array.isArray(cacheData.players) ? cacheData.players : [];
          // Local: sincroniza registros fromApi usando o cache em disco como fonte da verdade
          state.targets = state.targets.filter((t) => !t.fromApi);
          apiState.cachedCount = serverPlayers.length;
          if (serverPlayers.length) {
            mergeTargetsIntoState(serverPlayers);
          }
          saveState();
          updateHeader();
          if (document.getElementById("view-radar").classList.contains("active")) renderRadar();
        }
      } else {
        // Vercel: filesystem é read-only, preserva jogadores salvos no localStorage
        apiState.cachedCount = state.targets.filter((t) => t.fromApi && !t.fromPublicFallback).length;
      }
    } catch (_) {
      apiState.reachable = false;
    }
    updateApiStatusUI();
  }

  async function runAiPlayerScout(query, clubHint, forceRefresh, customFeeBRL, customSalaryBRL) {
    const panel = document.getElementById("aiResultPanel");
    const btn = document.getElementById("btnRunAiScout");
    if (!query) return;

    if (!window.location.protocol.startsWith("http") || !apiState.reachable) {
      panel.innerHTML = `<div class="ai-error-box">
        <strong>Servidor Node.js offline.</strong> Para pesquisar qualquer jogador automaticamente, inicie <code>node server.js</code> na pasta <strong>Equipe SCOUT</strong> e abra <strong>http://localhost:3000</strong>.
      </div>`;
      return;
    }
    if (!apiState.hasApiKey) {
      const keyMsg = apiState.platform === "vercel"
        ? `<strong>GEMINI_API_KEY não configurada na Vercel.</strong> Adicione <code>GEMINI_API_KEY</code> em <strong>Project Settings → Environment Variables</strong> e faça Redeploy.`
        : `<strong>GEMINI_API_KEY não configurada.</strong> Copie <code>.env.example</code> para <code>.env</code>, cole sua chave gratuita do Google AI Studio e reinicie <code>node server.js</code>.`;
      panel.innerHTML = `<div class="ai-error-box">${keyMsg}</div>`;
      return;
    }

    apiState.busy = true;
    btn.disabled = true;
    panel.innerHTML = `<div class="ai-loading-bar">
      <div class="spinner-inline"></div>
      <span>Consultando <strong>${escapeHtml(query)}</strong> em tempo real via Gemini API e avaliando na SAF...</span>
    </div>`;

    try {
      let data = null;
      // Na Vercel (sem cache em disco), aproveita cache salvo no localStorage do navegador
      if (!forceRefresh && !apiState.persistentDiskCache) {
        const qNorm = normName(query);
        const localCached = state.targets.find((t) => t.fromApi && !t.fromPublicFallback && normName(t.name) === qNorm);
        if (localCached) {
          data = { player: localCached, fromCache: true };
        }
      }

      if (!data) {
        const res = await fetch("/api/scout/player", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, clubHint, forceRefresh: Boolean(forceRefresh) })
        });
        data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao consultar a API.");
      }

      const player = data.player;
      mergeTargetsIntoState([player]);
      if (!data.fromCache && !player.fromPublicFallback) apiState.cachedCount = Math.max(apiState.cachedCount + 1, state.targets.filter((t) => t.fromApi && !t.fromPublicFallback).length);
      saveState();
      updateHeader();
      updateApiStatusUI();
      renderRadar();

      // Avaliação automática pelo motor financeiro real da SAF
      const feeToUse = customFeeBRL !== null && customFeeBRL !== "" ? Math.max(0, Number(customFeeBRL)) : (player.askingPriceBRL || 0);
      const salToUse = customSalaryBRL !== null && customSalaryBRL !== "" ? Math.max(10000, Number(customSalaryBRL)) : (player.estSalaryBRL || 120000);
      const proposal = {
        playerName: player.name,
        pos: player.pos,
        age: player.age,
        dealType: feeToUse === 0 && (player.dealType === "Livre" || player.dealType === "Pré-Contrato") ? player.dealType : player.dealType,
        contractYears: player.dealType === "Empréstimo" ? 1 : player.age >= 31 ? 2 : 3,
        feeBRL: feeToUse,
        signingBonusBRL: feeToUse === 0 ? 500000 : 150000,
        salaryBRL: salToUse,
        tacticalFit: player.tacticalFit,
        isStarterRef: salToUse > state.club.finances.individualSalaryCap
      };
      const evalRes = window.FinanceEngine.evaluateProposal(proposal, state.club, getFinances());
      const dna = getDna(player);
      const sourcesHtml = Array.isArray(player.sources) && player.sources.length
        ? `<div class="ext-links" style="margin-top:8px;">` +
          player.sources.slice(0, 4).map((s) => `<a class="ext-link-btn" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml((s.title || "Fonte").slice(0, 28))} ↗</a>`).join("") +
          `</div>`
        : "";

      const warningBannerHtml = data.warning
        ? `<div class="ai-error-box" style="background:var(--amber-soft);border-color:rgba(245,158,11,0.4);color:#fde68a;margin-bottom:10px;">
            <strong>Aviso:</strong> ${escapeHtml(data.warning)}
          </div>`
        : "";

      panel.innerHTML = `${warningBannerHtml}
        <div class="ai-result-card" style="${data.warning ? "margin-top:0;" : ""}">
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="pos-tag ${posClass(player.pos)}">${escapeHtml(player.pos)}</span>
              <div>
                <strong style="font-size:16px;">${escapeHtml(player.name)}</strong>
                <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(player.club)} • ${escapeHtml(player.country)} • ${player.age} anos • ${player.heightCm}cm (${escapeHtml(player.foot)})</div>
              </div>
              <span class="badge ${player.fromPublicFallback ? "badge-amber" : data.fromCache ? "badge-blue" : "badge-green"}" style="margin-left:auto;">
                ${player.fromPublicFallback ? "Dados Públicos" : data.fromCache ? (apiState.persistentDiskCache ? "Cache em disco" : "Cache local") : "Pesquisado agora"}
              </span>
            </div>

            <div class="pc-badges" style="margin-bottom:8px;">
              <span class="badge ${statusBadgeClass(player.safStatus)}">${escapeHtml(player.safStatus)}</span>
              <span class="badge badge-muted">${escapeHtml(player.dealType)}</span>
              <span class="badge badge-gold">DNA ${player.tacticalFit}%</span>
              <span class="badge badge-muted">Contrato: ${escapeHtml(player.contractEnd)}</span>
            </div>

            <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">${escapeHtml(player.summary2026)}</p>

            <div class="pc-stats-row" style="margin-bottom:10px;">
              <div class="pc-stat"><label>Taxa Avaliada</label><strong>${feeToUse === 0 ? "Livre" : fmt(feeToUse)}</strong></div>
              <div class="pc-stat"><label>Salário Avaliado</label><strong>${fmtSal(salToUse)}</strong></div>
              <div class="pc-stat"><label>Valor Mercado</label><strong>${fmt(player.marketValueBRL)}</strong></div>
            </div>

            <div class="dna-mini-grid" style="margin-bottom:8px;">
              <div class="dna-bar-row"><div class="dna-bar-label"><span>Construção</span><strong>${dna.construcao}</strong></div><div class="dna-track"><div class="dna-fill ${barClass(dna.construcao)}" style="width:${dna.construcao}%"></div></div></div>
              <div class="dna-bar-row"><div class="dna-bar-label"><span>Pressão</span><strong>${dna.pressao}</strong></div><div class="dna-track"><div class="dna-fill ${barClass(dna.pressao)}" style="width:${dna.pressao}%"></div></div></div>
              <div class="dna-bar-row"><div class="dna-bar-label"><span>Transição</span><strong>${dna.transicao}</strong></div><div class="dna-track"><div class="dna-fill ${barClass(dna.transicao)}" style="width:${dna.transicao}%"></div></div></div>
              <div class="dna-bar-row"><div class="dna-bar-label"><span>Duelos</span><strong>${dna.duelos}</strong></div><div class="dna-track"><div class="dna-fill ${barClass(dna.duelos)}" style="width:${dna.duelos}%"></div></div></div>
            </div>

            ${sourcesHtml}

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
              <button type="button" class="btn btn-secondary btn-sm" id="aiOpenDossierBtn">Abrir Dossiê Completo</button>
              <button type="button" class="btn btn-gold btn-sm" id="aiSendSimBtn">Ir p/ Simulador FIDC</button>
              <button type="button" class="btn btn-ghost btn-sm" id="aiRefreshBtn">↻ Reatualizar da API</button>
            </div>
          </div>

          <div class="verdict-box ${evalRes.status}" style="margin-top:0;">
            <div class="verdict-head">
              <div>
                <div style="font-size:10px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Parecer Automático FIDC</div>
                <div class="verdict-title">${evalRes.status}</div>
              </div>
              <div class="pc-fit-ring" style="width:46px;height:46px;">
                <span>${evalRes.score}</span>
                <small>PTS</small>
              </div>
            </div>
            <div class="quote-card"><strong>Marcelo Portugal Gouvêa (Presidente)</strong>${escapeHtml(evalRes.presidentQuote)}</div>
            <div class="quote-card"><strong>Cícero Souza (Executivo de Futebol)</strong>${escapeHtml(evalRes.executiveQuote)}</div>
            ${evalRes.alerts.length ? `<ul class="list-bullets" style="margin-top:8px;">${evalRes.alerts.slice(0, 3).map((a) => `<li style="color:#fecaca;">${escapeHtml(a)}</li>`).join("")}</ul>` : ""}
          </div>
        </div>
      `;

      document.getElementById("aiOpenDossierBtn").addEventListener("click", () => openDossier(player.id));
      document.getElementById("aiSendSimBtn").addEventListener("click", () => sendToSimulator(player.id));
      document.getElementById("aiRefreshBtn").addEventListener("click", () => {
        runAiPlayerScout(player.name, player.club, true, customFeeBRL, customSalaryBRL);
      });
      showToast(
        player.fromPublicFallback
          ? `${player.name} carregado via TheSportsDB/Wikipedia.`
          : data.fromCache
            ? `${player.name} carregado do cache em disco.`
            : `${player.name} salvo na base em disco!`
      );
    } catch (err) {
      panel.innerHTML = `<div class="ai-error-box"><strong>Falha na consulta:</strong> ${escapeHtml(err.message)}</div>`;
    } finally {
      apiState.busy = false;
      btn.disabled = false;
    }
  }

  async function runAiBriefing(briefingId, btnEl) {
    const b = state.briefings.find((x) => x.id === briefingId);
    if (!b) return;

    if (!window.location.protocol.startsWith("http") || !apiState.reachable) {
      showToast("Inicie 'node server.js' e abra http://localhost:3000 para pesquisar com IA.");
      return;
    }
    if (!apiState.hasApiKey) {
      showToast("Configure GEMINI_API_KEY no arquivo .env antes de pesquisar.");
      return;
    }

    const oldText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = "Pesquisando...";
    b.status = "Em Pesquisa";
    saveState();

    try {
      const excludeNames = [
        ...state.squad.map((p) => p.name),
        ...state.targets.map((t) => t.name)
      ];
      const res = await fetch("/api/scout/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefing: b, excludeNames })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao executar briefing.");

      const found = Array.isArray(data.players) ? data.players : [];
      mergeTargetsIntoState(found);
      apiState.cachedCount = Math.max(apiState.cachedCount, state.targets.filter((t) => t.fromApi).length);
      b.status = "Concluído";
      saveState();
      updateHeader();
      updateApiStatusUI();
      renderBriefings();
      showToast(`${found.length} novos alvos reais salvos no Radar e no cache!`);
    } catch (err) {
      b.status = "Aberto";
      saveState();
      showToast("Erro no briefing IA: " + err.message);
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = oldText;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast("Aviso: não foi possível salvar no localStorage.");
    }
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("show"), 2800);
  }

  function fmt(brl) {
    return window.FinanceEngine.formatMoney(brl, state.currency, state.eurRate, true);
  }

  function fmtSal(brl) {
    return window.FinanceEngine.formatSalary(brl, state.currency, state.eurRate);
  }

  function getFinances() {
    return window.FinanceEngine.computeClubFinances(state.club, state.squad, state.transactions);
  }

  function posClass(pos) {
    return String(pos || "").toLowerCase();
  }

  function statusBadgeClass(status) {
    if (status === "Aprovado FIDC" || status === "Aprovado SAF") return "badge-green";
    if (status === "Oportunidade") return "badge-blue";
    if (status === "Em Análise") return "badge-amber";
    return "badge-red";
  }

  function getDna(obj) {
    const d = (obj && obj.dna) || {};
    return {
      construcao: d.construcao ?? d.transicao ?? 76,
      pressao: d.pressao ?? d.intensidade ?? 76,
      transicao: d.transicao ?? 76,
      duelos: d.duelos ?? d.bolaAerea ?? 74
    };
  }

  function barClass(val) {
    if (val >= 85) return "high";
    if (val >= 72) return "mid";
    return "low";
  }

  function buildExternalLinks(name, club) {
    const qName = encodeURIComponent(name);
    const qFull = encodeURIComponent(`${name} ${club || ""} futebol`);
    return {
      transfermarkt: `https://www.transfermarkt.com.br/schnellsuche/ergebnis/schnellsuche?query=${qName}`,
      sofascore: `https://www.google.com/search?q=site%3Asofascore.com+${qFull}`,
      fbref: `https://www.google.com/search?q=site%3Afbref.com+${qName}`,
      youtube: `https://www.youtube.com/results?search_query=${encodeURIComponent(name + " highlights skills 2026")}`
    };
  }

  /* ===================== EXPLORADOR TRANSFERMARKT ===================== */
  function isTmExpiringSoon(contractEnd) {
    const c = normName(contractEnd);
    if (!c) return false;
    if (c.includes("livre") || c.includes("2026")) return true;
    if (/2027[\s/-]*(0?[1-6])\b/.test(c)) return true;
    if (/(jan|fev|feb|mar|abr|apr|mai|may|jun)[a-z]*[\s/-]*2027/.test(c)) return true;
    return false;
  }

  async function searchTransfermarkt(query, mode) {
    const panel = document.getElementById("tmResultsPanel");
    const filterRow = document.getElementById("tmFilterRow");
    const btn = document.getElementById("btnTmSearch");
    const q = String(query || "").trim();
    if (!q) return;

    if (!window.location.protocol.startsWith("http") || !apiState.reachable) {
      filterRow.style.display = "none";
      panel.innerHTML = `<div class="ai-error-box"><strong>Servidor offline.</strong> Inicie <code>node server.js</code> localmente ou acesse o site na Vercel para consultar o Transfermarkt ao vivo.</div>`;
      return;
    }

    btn.disabled = true;
    tmState.mode = mode;
    tmState.clubs = [];
    tmState.players = [];
    filterRow.style.display = "none";
    panel.innerHTML = `<div class="ai-loading-bar" style="border-color:rgba(56,189,248,0.45);color:#7dd3fc;">
      <div class="spinner-inline" style="border-top-color:#38bdf8;"></div>
      <span>Buscando <strong>${escapeHtml(q)}</strong> no Transfermarkt (${mode === "player" ? "jogadores" : "clubes"})...</span>
    </div>`;

    try {
      const res = await fetch(`/api/transfermarkt/search?mode=${encodeURIComponent(mode)}&q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao consultar Transfermarkt.");

      if (mode === "club") {
        tmState.clubs = Array.isArray(data.results) ? data.results : [];
        if (!tmState.clubs.length) {
          panel.innerHTML = `<div class="empty-state" style="margin-top:12px;">Nenhum clube encontrado para "${escapeHtml(q)}".</div>`;
        } else if (tmState.clubs.length === 1) {
          await loadTransfermarktClub(tmState.clubs[0].id, tmState.clubs[0].name);
        } else {
          renderTransfermarktClubs();
        }
      } else {
        tmState.clubName = `Busca: "${q}"`;
        tmState.players = Array.isArray(data.results) ? data.results : [];
        renderTransfermarktPlayers();
      }
    } catch (err) {
      panel.innerHTML = `<div class="ai-error-box"><strong>Erro Transfermarkt:</strong> ${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  }

  function renderTransfermarktClubs() {
    const panel = document.getElementById("tmResultsPanel");
    document.getElementById("tmFilterRow").style.display = "none";
    panel.innerHTML = `
      <div class="tm-results-meta">
        <span><strong>${tmState.clubs.length}</strong> clube(s) encontrado(s). Clique para carregar o elenco completo:</span>
      </div>
      <div class="tm-club-list">
        ${tmState.clubs.slice(0, 8).map((c) => `
          <button type="button" class="tm-club-card" data-tm-club-id="${escapeHtml(c.id)}" data-tm-club-name="${escapeHtml(c.name)}">
            <strong style="color:var(--text-main);font-size:13.5px;">${escapeHtml(c.name)}</strong>
            <span style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(c.country || "Clube")}${c.marketValueBRL > 0 ? " • Elenco: " + fmt(c.marketValueBRL) : ""}</span>
          </button>
        `).join("")}
      </div>
    `;
    panel.querySelectorAll("[data-tm-club-id]").forEach((btn) => {
      btn.addEventListener("click", () => loadTransfermarktClub(btn.dataset.tmClubId, btn.dataset.tmClubName));
    });
  }

  async function loadTransfermarktClub(clubId, clubName) {
    const panel = document.getElementById("tmResultsPanel");
    document.getElementById("tmFilterRow").style.display = "none";
    panel.innerHTML = `<div class="ai-loading-bar" style="border-color:rgba(56,189,248,0.45);color:#7dd3fc;">
      <div class="spinner-inline" style="border-top-color:#38bdf8;"></div>
      <span>Carregando elenco completo de <strong>${escapeHtml(clubName)}</strong> no Transfermarkt...</span>
    </div>`;

    try {
      const res = await fetch(`/api/transfermarkt/club?id=${encodeURIComponent(clubId)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao carregar elenco.");
      tmState.clubName = data.clubName || clubName;
      tmState.players = Array.isArray(data.players) ? data.players : [];
      renderTransfermarktPlayers();
    } catch (err) {
      panel.innerHTML = `<div class="ai-error-box"><strong>Erro ao carregar elenco:</strong> ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderTransfermarktPlayers() {
    const panel = document.getElementById("tmResultsPanel");
    const filterRow = document.getElementById("tmFilterRow");
    if (!tmState.players.length) {
      filterRow.style.display = "none";
      panel.innerHTML = `<div class="empty-state" style="margin-top:12px;">Nenhum jogador retornado pelo Transfermarkt.</div>`;
      return;
    }

    filterRow.style.display = "grid";
    const pos = document.getElementById("tmFilterPos").value;
    const maxAge = document.getElementById("tmFilterMaxAge").value;
    const maxVal = document.getElementById("tmFilterMaxVal").value;
    const contract = document.getElementById("tmFilterContract").value;

    const filtered = tmState.players.filter((p) => {
      if (pos && p.pos !== pos) return false;
      if (maxAge && (Number(p.age) || 99) > Number(maxAge)) return false;
      if (maxVal && (Number(p.marketValueBRL) || 0) > Number(maxVal)) return false;
      if (contract === "expiring" && !isTmExpiringSoon(p.contractEnd)) return false;
      if (contract === "2027" && !String(p.contractEnd || "").includes("2027")) return false;
      if (contract === "free" && p.dealType !== "Livre") return false;
      return true;
    });

    panel.innerHTML = `
      <div class="tm-results-meta">
        <span><strong>${escapeHtml(tmState.clubName)}</strong> — mostrando <strong>${filtered.length}</strong> de ${tmState.players.length} jogador(es)</span>
        <button type="button" class="btn btn-ghost btn-sm" id="btnCloseTmPanel">Limpar resultados</button>
      </div>
      ${filtered.length ? `
        <div class="table-wrap" style="background:var(--bg-base);border:1px solid var(--border);border-radius:var(--radius-sm);">
          <table>
            <thead>
              <tr>
                <th>Pos</th>
                <th>Jogador</th>
                <th>Idade</th>
                <th>Valor Mercado</th>
                <th>Contrato</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((p, idx) => `
                <tr>
                  <td><span class="pos-tag ${posClass(p.pos)}">${escapeHtml(p.pos)}</span></td>
                  <td>
                    <strong>${escapeHtml(p.name)}</strong>
                    <div style="font-size:10.5px;color:var(--text-muted);">${escapeHtml(p.club)} • ${escapeHtml(p.country)}${p.heightCm ? " • " + p.heightCm + "cm" : ""}</div>
                  </td>
                  <td>${p.age || "-"}</td>
                  <td style="font-weight:700;color:${p.marketValueBRL > 0 ? "var(--gold)" : "var(--text-muted)"};">${p.marketValueBRL > 0 ? fmt(p.marketValueBRL) : "N/I"}</td>
                  <td>${escapeHtml(p.contractEnd || "Sob consulta")}</td>
                  <td><span class="badge ${p.dealType === "Livre" || p.dealType === "Pré-Contrato" ? "badge-green" : "badge-muted"}">${escapeHtml(p.dealType)}</span></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-gold btn-sm" data-tm-ai-idx="${idx}">🤖 Dossiê + FIDC</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-tm-add-idx="${idx}">+ Radar</button>
                    ${p.tmUrl ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(p.tmUrl)}" target="_blank" rel="noopener" title="Abrir perfil no Transfermarkt">TM ↗</a>` : ""}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state">Nenhum jogador desse elenco passou nos filtros atuais.</div>`}
    `;

    document.getElementById("btnCloseTmPanel").addEventListener("click", () => {
      tmState.players = [];
      tmState.clubs = [];
      filterRow.style.display = "none";
      panel.innerHTML = "";
    });

    panel.querySelectorAll("[data-tm-ai-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = filtered[Number(btn.dataset.tmAiIdx)];
        if (!p) return;
        document.getElementById("aiPlayerName").value = p.name;
        document.getElementById("aiClubHint").value = p.club === "Sem Clube" ? "" : p.club;
        document.getElementById("aiCustomFee").value = p.dealType === "Compra" ? (p.marketValueBRL || "") : "";
        document.getElementById("aiCustomSalary").value = "";
        runAiPlayerScout(p.name, p.club === "Sem Clube" ? "" : p.club, false, "", "");
        document.getElementById("aiScoutForm").scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    panel.querySelectorAll("[data-tm-add-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = filtered[Number(btn.dataset.tmAddIdx)];
        if (!p) return;
        const asking = p.dealType === "Compra" ? p.marketValueBRL : 0;
        const target = {
          id: `tg-tm-${p.tmId || Date.now()}`,
          name: p.name,
          club: p.club,
          league: "Transfermarkt",
          country: p.country || "Não informado",
          market: normName(p.country).includes("brasil") ? "Brasil" : "Mercosul",
          age: p.age || 25,
          heightCm: p.heightCm || 180,
          foot: p.foot || "Destro",
          pos: p.pos,
          secondaryPos: "",
          roleTactical: `Importado do Transfermarkt (${p.posRaw || p.pos})`,
          dealType: p.dealType,
          marketValueBRL: p.marketValueBRL || 0,
          askingPriceBRL: asking,
          estSalaryBRL: p.estSalaryBRL || 240000,
          contractEnd: p.contractEnd || "Sob consulta",
          tacticalFit: 80,
          dna: { construcao: 78, pressao: 78, transicao: 78, duelos: 76 },
          safStatus: (p.estSalaryBRL > 650000 || asking > 15000000) ? "Alerta FIDC" : (asking === 0 ? "Oportunidade" : "Em Análise"),
          scoutName: "Transfermarkt API",
          summary2026: `Atleta importado diretamente do Transfermarkt (${p.club}${p.contractEnd ? ", contrato até " + p.contractEnd : ""}). Use 'Dossiê + FIDC' para análise tática detalhada.`,
          pros: ["Dados reais de clube, contrato e valor de mercado do Transfermarkt"],
          cons: ["Salário é estimativa inicial — ajuste no Simulador SAF se necessário"],
          pesTip: "Verifique overall e atributos defensivos no Gogosz Ultimate.",
          sources: p.tmUrl ? [{ title: `Transfermarkt — ${p.name}`, url: p.tmUrl }] : [],
          tmUrl: p.tmUrl || "",
          fromApi: false
        };
        mergeTargetsIntoState([target]);
        saveState();
        updateHeader();
        renderRadar();
        showToast(`${p.name} adicionado ao Radar!`);
      });
    });
  }

  /* ===================== HEADER & BADGES ===================== */
  function updateHeader() {
    const f = getFinances();
    const cashEl = document.getElementById("kpi-cash");
    cashEl.textContent = fmt(f.netTransferBudget);
    cashEl.className = "kpi-val " + (f.netTransferBudget >= 8000000 ? "green" : f.netTransferBudget >= 2500000 ? "amber" : "red");

    const payEl = document.getElementById("kpi-payroll");
    payEl.textContent = `${fmt(f.monthlyPayroll)} / ${fmt(f.monthlyPayrollCap)}`;
    payEl.className = "kpi-val " + (f.payrollPct >= 95 ? "red" : f.payrollPct >= 86 ? "amber" : "gold");

    const sqEl = document.getElementById("kpi-squad");
    sqEl.textContent = `${f.squadCount} / ${f.maxSquadSize}`;
    sqEl.className = "kpi-val " + (f.squadCount > f.maxSquadSize ? "red" : f.squadCount < f.minSquadSize ? "amber" : "green");

    const exEl = document.getElementById("kpi-exceptions");
    exEl.textContent = `${f.exceptionCount} / ${f.maxSalaryExceptions}`;
    exEl.className = "kpi-val " + (f.exceptionCount > f.maxSalaryExceptions ? "red" : f.exceptionCount === f.maxSalaryExceptions ? "amber" : "");

    document.getElementById("nav-badge-targets").textContent = state.targets.length;
    document.getElementById("nav-badge-compare").textContent = state.compareIds.length;
    document.getElementById("nav-badge-squad").textContent = f.squadCount;
    document.getElementById("nav-badge-briefings").textContent = state.briefings.filter((b) => b.status !== "Concluído").length;
    document.getElementById("watchCount").textContent = state.watchlist.length;

    document.getElementById("currBRL").classList.toggle("active", state.currency === "BRL");
    document.getElementById("currEUR").classList.toggle("active", state.currency === "EUR");
    document.getElementById("btnToggleWatchlist").classList.toggle("btn-gold", state.onlyWatchlist);
    document.getElementById("btnToggleWatchlist").classList.toggle("btn-ghost", !state.onlyWatchlist);
  }

  /* ===================== NAVEGAÇÃO ===================== */
  function switchTab(tabId) {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === "view-" + tabId);
    });
    document.getElementById("sidebar").classList.remove("open");

    if (tabId === "radar") renderRadar();
    if (tabId === "compare") renderCompare();
    if (tabId === "squad") renderSquadView();
    if (tabId === "saf") renderSafView();
    if (tabId === "briefings") renderBriefings();
  }

  /* ===================== ABA 1: RADAR ===================== */
  function getFilteredTargets() {
    const q = document.getElementById("fSearch").value.trim().toLowerCase();
    const pos = document.getElementById("fPos").value;
    const market = document.getElementById("fMarket").value;
    const deal = document.getElementById("fDeal").value;
    const status = document.getElementById("fStatus").value;
    const maxFeeRaw = document.getElementById("fMaxFee").value;
    const maxSalRaw = document.getElementById("fMaxSalary").value;
    const sort = document.getElementById("fSort").value;

    let list = state.targets.filter((t) => {
      if (state.onlyWatchlist && !state.watchlist.includes(t.id)) return false;
      if (q) {
        const hay = `${t.name} ${t.club} ${t.country} ${t.league} ${t.roleTactical || t.role352 || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (pos && t.pos !== pos && !(t.secondaryPos || "").split("/").includes(pos)) return false;
      if (market && t.market !== market) return false;
      if (deal && t.dealType !== deal) return false;
      if (status && t.safStatus !== status) return false;
      if (maxFeeRaw !== "" && (Number(t.askingPriceBRL) || 0) > Number(maxFeeRaw)) return false;
      if (maxSalRaw !== "" && (Number(t.estSalaryBRL) || 0) > Number(maxSalRaw)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sort === "price_asc") return (a.askingPriceBRL || 0) - (b.askingPriceBRL || 0);
      if (sort === "salary_asc") return (a.estSalaryBRL || 0) - (b.estSalaryBRL || 0);
      if (sort === "age_asc") return a.age - b.age;
      if (sort === "duels_desc") return (getDna(b).construcao || 0) - (getDna(a).construcao || 0);
      return (b.tacticalFit || 0) - (a.tacticalFit || 0);
    });

    return list;
  }

  function renderRadar() {
    const list = getFilteredTargets();
    const grid = document.getElementById("targetsGrid");
    document.getElementById("radarCountText").textContent =
      `Exibindo ${list.length} de ${state.targets.length} alvos reais analisados` +
      (state.onlyWatchlist ? " (somente Favoritos)" : "");

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
        <div style="font-size:28px;margin-bottom:8px;">🔍</div>
        <strong>Nenhum jogador encontrado com esses filtros.</strong>
        <p style="margin-top:4px;font-size:12.5px;">Tente ampliar o teto salarial/taxa ou clique em "Limpar filtros".</p>
      </div>`;
      return;
    }

    grid.innerHTML = list.map((t) => {
      const isFav = state.watchlist.includes(t.id);
      const isCmp = state.compareIds.includes(t.id);
      const feeText = t.askingPriceBRL === 0 ? "Livre / Zero" : fmt(t.askingPriceBRL);
      const dna = getDna(t);

      return `
        <article class="player-card">
          <div class="pc-head">
            <div class="pc-identity">
              <span class="pos-tag ${posClass(t.pos)}">${escapeHtml(t.pos)}</span>
              <div>
                <div class="pc-name">${escapeHtml(t.name)}</div>
                <div class="pc-club">${escapeHtml(t.club)} • ${escapeHtml(t.country)}</div>
              </div>
            </div>
            <div class="pc-fit-ring" title="Aderência ao DNA Posse & Intensidade (4-2-3-1 / 4-3-3 / 3-4-2-1)">
              <span>${t.tacticalFit}</span>
              <small>DNA</small>
            </div>
          </div>

          <div class="pc-badges">
            <span class="badge ${statusBadgeClass(t.safStatus)}">${escapeHtml(t.safStatus)}</span>
            <span class="badge badge-muted">${escapeHtml(t.dealType)}</span>
            <span class="badge badge-muted">${escapeHtml(t.market)}</span>
            <span class="badge badge-gold">${escapeHtml(t.foot)}</span>
          </div>

          <div class="pc-stats-row">
            <div class="pc-stat">
              <label>Idade / Alt.</label>
              <strong>${t.age} anos • ${t.heightCm}cm</strong>
            </div>
            <div class="pc-stat">
              <label>Taxa / Pedida</label>
              <strong style="color:${t.askingPriceBRL === 0 ? "var(--green)" : "var(--text-main)"}">${feeText}</strong>
            </div>
            <div class="pc-stat">
              <label>Salário Est.</label>
              <strong style="color:${t.estSalaryBRL > state.club.finances.individualSalaryCap ? "var(--red)" : "var(--gold)"}">${fmtSal(t.estSalaryBRL)}</strong>
            </div>
          </div>

          <div class="dna-mini-grid">
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Construção</span><strong>${dna.construcao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.construcao)}" style="width:${dna.construcao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Pressão</span><strong>${dna.pressao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.pressao)}" style="width:${dna.pressao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Transição</span><strong>${dna.transicao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.transicao)}" style="width:${dna.transicao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Duelos</span><strong>${dna.duelos}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.duelos)}" style="width:${dna.duelos}%"></div></div>
            </div>
          </div>

          <div class="pc-actions">
            <button class="btn btn-secondary btn-sm" data-action="dossier" data-id="${escapeHtml(t.id)}">Dossiê</button>
            <button class="btn btn-gold btn-sm" data-action="simulate" data-id="${escapeHtml(t.id)}">Avaliar FIDC</button>
            <button class="btn-icon ${isCmp ? "active" : ""}" data-action="compare" data-id="${escapeHtml(t.id)}" title="Comparar lado a lado">⚖</button>
            <button class="btn-icon ${isFav ? "active" : ""}" data-action="fav" data-id="${escapeHtml(t.id)}" title="Favoritar">★</button>
          </div>
        </article>
      `;
    }).join("");
  }

  /* ===================== MODAL DOSSIÊ ===================== */
  function openDossier(id) {
    const t = state.targets.find((x) => x.id === id);
    if (!t) return;
    const links = buildExternalLinks(t.name, t.club);
    const dna = t.dna || { duelos: 75, transicao: 75, bolaAerea: 75, intensidade: 75 };
    const modal = document.getElementById("dossierModal");
    const box = document.getElementById("dossierContent");

    const prosHtml = (t.pros || []).map((p) => `<li>${escapeHtml(p)}</li>`).join("");
    const consHtml = (t.cons || []).map((c) => `<li>${escapeHtml(c)}</li>`).join("");

    box.innerHTML = `
      <button class="modal-close" data-close-modal="dossierModal">✕</button>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">
        <span class="pos-tag ${posClass(t.pos)}" style="font-size:14px;padding:6px 12px;">${escapeHtml(t.pos)}${t.secondaryPos ? " / " + escapeHtml(t.secondaryPos) : ""}</span>
        <div>
          <h2 style="font-size:22px;font-weight:900;line-height:1.15;">${escapeHtml(t.name)}</h2>
          <div style="color:var(--text-secondary);font-size:13px;">${escapeHtml(t.club)} • ${escapeHtml(t.league)} (${escapeHtml(t.country)})</div>
        </div>
        <div class="pc-fit-ring" style="margin-left:auto;margin-right:34px;">
          <span>${t.tacticalFit}</span>
          <small>DNA</small>
        </div>
      </div>

      <div class="pc-badges" style="margin-bottom:14px;">
        <span class="badge ${statusBadgeClass(t.safStatus)}">${escapeHtml(t.safStatus)}</span>
        <span class="badge badge-muted">${escapeHtml(t.dealType)}</span>
        <span class="badge badge-muted">Contrato: ${escapeHtml(t.contractEnd || "N/I")}</span>
        <span class="badge badge-gold">Olheiro: ${escapeHtml(t.scoutName || "CIFUT")}</span>
      </div>

      <div class="pc-stats-row" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr));margin-bottom:14px;">
        <div class="pc-stat"><label>Idade</label><strong>${t.age} anos</strong></div>
        <div class="pc-stat"><label>Altura / Pé</label><strong>${t.heightCm}cm • ${escapeHtml(t.foot)}</strong></div>
        <div class="pc-stat"><label>Valor de Mercado</label><strong>${fmt(t.marketValueBRL || 0)}</strong></div>
        <div class="pc-stat"><label>Pedida / Taxa</label><strong>${t.askingPriceBRL === 0 ? "Livre" : fmt(t.askingPriceBRL)}</strong></div>
        <div class="pc-stat"><label>Salário Est.</label><strong>${fmtSal(t.estSalaryBRL)}</strong></div>
      </div>

      <div class="panel" style="background:var(--bg-base);margin-bottom:12px;">
        <div style="font-size:11px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:4px;">Função no 4-2-3-1 / 4-3-3 / 3-4-2-1</div>
        <strong style="font-size:13.5px;display:block;margin-bottom:6px;">${escapeHtml(t.roleTactical || t.role352 || "Composição tática")}</strong>
        <p style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(t.summary2026 || "")}</p>
      </div>

      <div class="dna-mini-grid" style="margin-bottom:14px;background:var(--bg-base);border:1px solid var(--border);border-radius:10px;padding:12px;">
        <div class="dna-bar-row">
          <div class="dna-bar-label"><span>Construção &amp; Passe</span><strong>${dna.construcao}/100</strong></div>
          <div class="dna-track" style="height:7px;"><div class="dna-fill ${barClass(dna.construcao)}" style="width:${dna.construcao}%"></div></div>
        </div>
        <div class="dna-bar-row">
          <div class="dna-bar-label"><span>Pressão Pós-Perda</span><strong>${dna.pressao}/100</strong></div>
          <div class="dna-track" style="height:7px;"><div class="dna-fill ${barClass(dna.pressao)}" style="width:${dna.pressao}%"></div></div>
        </div>
        <div class="dna-bar-row">
          <div class="dna-bar-label"><span>Transição &amp; 1x1</span><strong>${dna.transicao}/100</strong></div>
          <div class="dna-track" style="height:7px;"><div class="dna-fill ${barClass(dna.transicao)}" style="width:${dna.transicao}%"></div></div>
        </div>
        <div class="dna-bar-row">
          <div class="dna-bar-label"><span>Duelos &amp; Físico</span><strong>${dna.duelos}/100</strong></div>
          <div class="dna-track" style="height:7px;"><div class="dna-fill ${barClass(dna.duelos)}" style="width:${dna.duelos}%"></div></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
        <div class="panel" style="background:var(--bg-base);padding:12px;">
          <div style="font-size:11.5px;font-weight:800;color:#4ade80;margin-bottom:6px;">Pontos Fortes</div>
          <ul class="list-bullets">${prosHtml || "<li>Em avaliação pela equipe.</li>"}</ul>
        </div>
        <div class="panel" style="background:var(--bg-base);padding:12px;">
          <div style="font-size:11.5px;font-weight:800;color:#f87171;margin-bottom:6px;">Pontos de Atenção</div>
          <ul class="list-bullets">${consHtml || "<li>Sem alertas graves registrados.</li>"}</ul>
        </div>
      </div>

      ${t.pesTip ? `<div class="quote-card" style="margin-bottom:12px;"><strong>Dica Prática — PES 2021 / Gogosz Ultimate</strong>${escapeHtml(t.pesTip)}</div>` : ""}

      <div style="margin-bottom:14px;">
        <div style="font-size:11px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Consultar na Vida Real ${t.fromApi && t.updatedAt ? `• Atualizado via API em ${escapeHtml(t.updatedAt)}` : ""}</div>
        <div class="ext-links">
          <a class="ext-link-btn" href="${links.transfermarkt}" target="_blank" rel="noopener">Transfermarkt ↗</a>
          <a class="ext-link-btn" href="${links.sofascore}" target="_blank" rel="noopener">Sofascore ↗</a>
          <a class="ext-link-btn" href="${links.fbref}" target="_blank" rel="noopener">FBref ↗</a>
          <a class="ext-link-btn" href="${links.youtube}" target="_blank" rel="noopener">YouTube Highlights ↗</a>
          ${Array.isArray(t.sources) ? t.sources.slice(0, 3).map((s) => `<a class="ext-link-btn" href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml((s.title || "Fonte Web").slice(0, 24))} ↗</a>`).join("") : ""}
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--border);">
        <button class="btn btn-gold" id="modalSimBtn" style="flex:1;">Submeter ao Comitê FIDC</button>
        <button class="btn btn-secondary" id="modalCmpBtn">${state.compareIds.includes(t.id) ? "Remover do Comparador" : "Adicionar ao Comparador"}</button>
      </div>
    `;

    modal.classList.add("open");
    box.querySelector("[data-close-modal]").addEventListener("click", () => modal.classList.remove("open"));
    document.getElementById("modalSimBtn").addEventListener("click", () => {
      modal.classList.remove("open");
      sendToSimulator(t.id);
    });
    document.getElementById("modalCmpBtn").addEventListener("click", () => {
      toggleCompare(t.id);
      modal.classList.remove("open");
    });
  }

  function toggleFav(id) {
    if (state.watchlist.includes(id)) {
      state.watchlist = state.watchlist.filter((x) => x !== id);
      showToast("Removido dos Favoritos.");
    } else {
      state.watchlist.push(id);
      showToast("Salvo nos Favoritos ★");
    }
    saveState();
    updateHeader();
    renderRadar();
  }

  function toggleCompare(id) {
    if (state.compareIds.includes(id)) {
      state.compareIds = state.compareIds.filter((x) => x !== id);
      showToast("Atleta removido do Comparador.");
    } else {
      if (state.compareIds.length >= 3) {
        state.compareIds.shift();
      }
      state.compareIds.push(id);
      showToast("Atleta adicionado ao Comparador ⚖");
    }
    saveState();
    updateHeader();
    renderRadar();
    if (document.getElementById("view-compare").classList.contains("active")) {
      renderCompare();
    }
  }

  /* ===================== ABA 2: COMPARADOR ===================== */
  function renderCompare() {
    const picker = document.getElementById("comparePicker");
    picker.innerHTML = `<option value="">Escolha um alvo do radar...</option>` +
      state.targets
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.pos} • ${escapeHtml(t.club)})</option>`)
        .join("");

    const container = document.getElementById("compareContainer");
    const players = state.compareIds.map((id) => state.targets.find((t) => t.id === id)).filter(Boolean);

    if (!players.length) {
      container.innerHTML = `<div class="empty-state">
        <div style="font-size:28px;margin-bottom:8px;">⚖️</div>
        <strong>Nenhum jogador selecionado para comparar.</strong>
        <p style="margin-top:4px;font-size:12.5px;">Use o seletor acima ou clique no ícone ⚖ nos cards do Radar de Mercado.</p>
      </div>`;
      return;
    }

    container.innerHTML = `<div class="compare-grid">` + players.map((t) => {
      const dna = getDna(t);
      return `
        <div class="compare-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <span class="pos-tag ${posClass(t.pos)}">${escapeHtml(t.pos)}</span>
              <h3 style="font-size:17px;font-weight:800;margin-top:6px;">${escapeHtml(t.name)}</h3>
              <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(t.club)} • ${escapeHtml(t.country)}</div>
            </div>
            <button class="btn-icon" data-remove-cmp="${escapeHtml(t.id)}" title="Remover">✕</button>
          </div>

          <div class="pc-badges">
            <span class="badge ${statusBadgeClass(t.safStatus)}">${escapeHtml(t.safStatus)}</span>
            <span class="badge badge-muted">${escapeHtml(t.dealType)}</span>
          </div>

          <div>
            <div class="compare-row"><span>Aderência DNA</span><strong style="color:var(--gold)">${t.tacticalFit}%</strong></div>
            <div class="compare-row"><span>Idade / Altura</span><strong>${t.age} anos • ${t.heightCm}cm</strong></div>
            <div class="compare-row"><span>Pé Preferido</span><strong>${escapeHtml(t.foot)}</strong></div>
            <div class="compare-row"><span>Taxa / Pedida</span><strong>${t.askingPriceBRL === 0 ? "Livre" : fmt(t.askingPriceBRL)}</strong></div>
            <div class="compare-row"><span>Salário Estimado</span><strong>${fmtSal(t.estSalaryBRL)}</strong></div>
            <div class="compare-row"><span>Contrato</span><strong>${escapeHtml(t.contractEnd || "N/I")}</strong></div>
          </div>

          <div style="display:flex;flex-direction:column;gap:7px;">
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Construção &amp; Passe</span><strong>${dna.construcao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.construcao)}" style="width:${dna.construcao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Pressão Pós-Perda</span><strong>${dna.pressao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.pressao)}" style="width:${dna.pressao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Transição &amp; 1x1</span><strong>${dna.transicao}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.transicao)}" style="width:${dna.transicao}%"></div></div>
            </div>
            <div class="dna-bar-row">
              <div class="dna-bar-label"><span>Duelos &amp; Físico</span><strong>${dna.duelos}</strong></div>
              <div class="dna-track"><div class="dna-fill ${barClass(dna.duelos)}" style="width:${dna.duelos}%"></div></div>
            </div>
          </div>

          <div style="font-size:12px;color:var(--text-secondary);">
            <strong style="color:#4ade80;">Pró:</strong> ${escapeHtml((t.pros && t.pros[0]) || "-")}<br />
            <strong style="color:#f87171;">Atenção:</strong> ${escapeHtml((t.cons && t.cons[0]) || "-")}
          </div>

          <div style="display:flex;gap:6px;margin-top:auto;">
            <button class="btn btn-secondary btn-sm" style="flex:1;" data-cmp-dossier="${escapeHtml(t.id)}">Dossiê</button>
            <button class="btn btn-gold btn-sm" style="flex:1;" data-cmp-sim="${escapeHtml(t.id)}">Avaliar FIDC</button>
          </div>
        </div>
      `;
    }).join("") + `</div>`;

    container.querySelectorAll("[data-remove-cmp]").forEach((btn) => {
      btn.addEventListener("click", () => toggleCompare(btn.dataset.removeCmp));
    });
    container.querySelectorAll("[data-cmp-dossier]").forEach((btn) => {
      btn.addEventListener("click", () => openDossier(btn.dataset.cmpDossier));
    });
    container.querySelectorAll("[data-cmp-sim]").forEach((btn) => {
      btn.addEventListener("click", () => sendToSimulator(btn.dataset.cmpSim));
    });
  }

  /* ===================== ABA 3: ELENCO & SHADOW TEAM ===================== */
  function renderSquadView() {
    const f = getFinances();
    const formKey = state.formation || "4-2-3-1";
    const formation = state.club.formations[formKey] || state.club.formations["4-2-3-1"];

    document.getElementById("formationSelect").value = formKey;
    document.getElementById("pitchTitle").textContent = `Shadow Team — ${formation.label}`;
    document.getElementById("pitchDesc").textContent = formation.desc;
    document.getElementById("pitchAvgAge").textContent = `Média ${f.avgAge} anos`;
    document.getElementById("squadCountTitle").textContent = f.squadCount;

    // Alertas de carência
    const alertsWrap = document.getElementById("squadAlertsWrap");
    if (f.criticalNeeds.length) {
      alertsWrap.innerHTML = `<div class="need-alert-box">
        <strong>Carências detectadas no elenco atual (${f.squadCount}/${f.maxSquadSize} jogadores):</strong>
        ${f.criticalNeeds.map((n) => ` • ${escapeHtml(n)}`).join("")}
      </div>`;
    } else {
      alertsWrap.innerHTML = "";
    }

    // Preencher campo tático (titular + reserva por slot sem repetir o mesmo jogador como titular)
    const usedStarters = new Set();
    const pitch = document.getElementById("pitchCanvas");
    pitch.querySelectorAll(".pitch-node").forEach((n) => n.remove());

    formation.slots.forEach((slot) => {
      const candidates = state.squad
        .filter((p) => slot.accept.includes(p.pos))
        .sort((a, b) => {
          const scoreA = (a.roleStatus === "Titular" || a.roleStatus === "Reforço 2027" ? 15 : 0) + (a.tacticalFit || 0);
          const scoreB = (b.roleStatus === "Titular" || b.roleStatus === "Reforço 2027" ? 15 : 0) + (b.tacticalFit || 0);
          return scoreB - scoreA;
        });

      let starter = candidates.find((p) => !usedStarters.has(p.id));
      if (starter) usedStarters.add(starter.id);
      const backup = candidates.find((p) => p.id !== (starter && starter.id) && !usedStarters.has(p.id));

      // Determinar severidade real dinâmica
      let severity = "estavel";
      if (!starter || (slot.accept.includes("MEI") && (f.byPos.MEI || 0) < 3)) {
        severity = "critica";
      } else if (!backup) {
        severity = "atencao";
      }

      const node = document.createElement("div");
      node.className = "pitch-node";
      node.style.left = `${slot.x}%`;
      node.style.top = `${slot.y}%`;
      node.innerHTML = `
        <div class="node-card ${severity}" title="${escapeHtml(slot.note || "")}">
          <div class="node-pos">${escapeHtml(slot.label)}</div>
          <div class="node-name">${starter ? escapeHtml(starter.name) : "VAGO"}</div>
          <div class="node-sub">${backup ? "Res: " + escapeHtml(backup.name) : (severity === "critica" ? "⚠ Sem reserva" : "Rotação curta")}</div>
        </div>
      `;
      pitch.appendChild(node);
    });

    // Tabela de elenco
    const posOrder = { GOL: 1, ZAG: 2, AD: 3, AE: 4, VOL: 5, MC: 6, MEI: 7, SA: 8, CA: 9 };
    const sorted = state.squad.slice().sort((a, b) => (posOrder[a.pos] || 99) - (posOrder[b.pos] || 99) || b.salaryBRL - a.salaryBRL);
    const tbody = document.getElementById("squadTableBody");
    tbody.innerHTML = sorted.map((p) => `
      <tr>
        <td><span class="pos-tag ${posClass(p.pos)}">${escapeHtml(p.pos)}</span></td>
        <td>
          <strong>${escapeHtml(p.name)}</strong>
          <div style="font-size:10.5px;color:var(--text-muted);">${escapeHtml(p.roleStatus)} • ${escapeHtml(p.foot)}</div>
        </td>
        <td>${p.age}</td>
        <td style="color:${p.salaryBRL > state.club.finances.individualSalaryCap ? "var(--gold)" : "var(--text-main)"};font-weight:700;">${fmtSal(p.salaryBRL)}</td>
        <td>${escapeHtml(p.contractEnd)}</td>
        <td style="white-space:nowrap;">
          <button class="btn-icon" data-edit-sq="${escapeHtml(p.id)}" title="Editar jogador">✎</button>
          <button class="btn-icon" data-sell-sq="${escapeHtml(p.id)}" title="Registrar saída / venda">↗</button>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("[data-edit-sq]").forEach((btn) => {
      btn.addEventListener("click", () => openSquadModal(btn.dataset.editSq));
    });
    tbody.querySelectorAll("[data-sell-sq]").forEach((btn) => {
      btn.addEventListener("click", () => removeSquadPlayer(btn.dataset.sellSq));
    });

    // Saídas recentes
    const depEl = document.getElementById("departuresList");
    depEl.innerHTML = state.departures.map((d) => `
      <div style="display:flex;justify-content:space-between;gap:8px;padding:6px 9px;background:var(--bg-base);border:1px solid var(--border);border-radius:6px;font-size:12px;">
        <span><strong>${escapeHtml(d.name)}</strong> <span style="color:var(--text-muted)">(${escapeHtml(d.pos)})</span></span>
        <span style="color:var(--text-secondary);text-align:right;">${escapeHtml(d.reason)}</span>
      </div>
    `).join("");
  }

  function openSquadModal(playerId) {
    const modal = document.getElementById("squadModal");
    const isEdit = Boolean(playerId);
    document.getElementById("squadModalTitle").textContent = isEdit ? "Editar Jogador do Elenco" : "Adicionar Jogador ao Elenco";
    document.getElementById("sqFeeWrap").style.display = isEdit ? "none" : "flex";

    if (isEdit) {
      const p = state.squad.find((x) => x.id === playerId);
      if (!p) return;
      document.getElementById("sqEditId").value = p.id;
      document.getElementById("sqName").value = p.name;
      document.getElementById("sqPos").value = p.pos;
      document.getElementById("sqStatus").value = p.roleStatus || "Rotação";
      document.getElementById("sqAge").value = p.age;
      document.getElementById("sqHeight").value = p.heightCm || 180;
      document.getElementById("sqFoot").value = p.foot || "Destro";
      document.getElementById("sqContract").value = p.contractEnd || "2028-12";
      document.getElementById("sqSalary").value = p.salaryBRL || 100000;
      document.getElementById("sqFit").value = p.tacticalFit || 78;
      document.getElementById("sqNotes").value = p.notes || "";
    } else {
      document.getElementById("squadForm").reset();
      document.getElementById("sqEditId").value = "";
      document.getElementById("sqFee").value = 0;
    }
    modal.classList.add("open");
  }

  function removeSquadPlayer(playerId) {
    const p = state.squad.find((x) => x.id === playerId);
    if (!p) return;
    const rawFee = window.prompt(`Registrar saída de ${p.name} (${p.pos}).\nValor recebido em venda (em R$, use 0 para empréstimo/fim de contrato):`, "0");
    if (rawFee === null) return;
    const saleFee = Math.max(0, Number(String(rawFee).replace(/[^\d]/g, "")) || 0);

    state.squad = state.squad.filter((x) => x.id !== playerId);
    state.departures.unshift({
      name: p.name,
      pos: p.pos,
      reason: saleFee > 0 ? `Vendido no save (${fmt(saleFee)})` : "Saída / Empréstimo no save"
    });
    if (saleFee > 0) {
      state.transactions.unshift({
        id: "tx-" + Date.now(),
        type: "OUT",
        playerName: p.name,
        pos: p.pos,
        amountBRL: saleFee,
        note: "Receita de venda",
        date: new Date().toLocaleDateString("pt-BR")
      });
    }
    saveState();
    updateHeader();
    renderSquadView();
    showToast(`${p.name} removido do elenco. Folha e caixa atualizados.`);
  }

  /* ===================== ABA 4: COMITÊ SAF ===================== */
  function renderSafView() {
    const f = getFinances();
    const club = state.club;
    document.getElementById("safPhilosophyText").textContent = club.governance.philosophy;
    document.getElementById("safRevenueLabel").textContent =
      `${fmt(club.finances.totalRevenue2027)} (Dívida: ${fmt(club.finances.totalDebt2026 || 1054000000)})`;

    const totalParts = club.revenueBreakdown.reduce((s, x) => s + x.value, 0);
    document.getElementById("revenueBar").innerHTML = club.revenueBreakdown
      .map((item) => `<div style="width:${(item.value / totalParts) * 100}%;background:${item.color}" title="${escapeHtml(item.label)}: ${fmt(item.value)}"></div>`)
      .join("");
    document.getElementById("revenueLegend").innerHTML = club.revenueBreakdown
      .map((item) => `<div class="legend-item">
        <span class="legend-dot" style="background:${item.color}"></span>
        <div style="min-width:0;">
          <div style="font-size:11px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.label)}</div>
          <strong>${fmt(item.value)}</strong>
        </div>
      </div>`).join("");

    document.getElementById("gaugePayrollText").textContent = `${fmtSal(f.monthlyPayroll)} / ${fmtSal(f.monthlyPayrollCap)} (${f.payrollPct}%)`;
    const payBar = document.getElementById("gaugePayrollBar");
    payBar.style.width = `${f.payrollPct}%`;
    payBar.style.background = f.payrollPct >= 95 ? "var(--red)" : f.payrollPct >= 86 ? "var(--amber)" : "var(--gold)";

    document.getElementById("gaugeCashText").textContent = `Gasto: ${fmt(f.spentFees)} • Livre: ${fmt(f.netTransferBudget)}`;
    const cashBar = document.getElementById("gaugeCashBar");
    cashBar.style.width = `${f.budgetUsedPct}%`;
    cashBar.style.background = f.budgetUsedPct >= 85 ? "var(--red)" : "var(--green)";

    document.getElementById("cfgEurRate").value = state.eurRate;
    document.getElementById("cfgBudget").value = club.finances.transferBudget;

    // Histórico de movimentações
    const txEl = document.getElementById("txHistoryList");
    if (!state.transactions.length) {
      txEl.innerHTML = `Nenhuma transferência efetivada ainda no seu save 2027. Use o simulador ao lado ou registre uma venda no Elenco.`;
    } else {
      txEl.innerHTML = state.transactions.map((tx) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);gap:8px;">
          <div>
            <span class="badge ${tx.type === "OUT" ? "badge-green" : "badge-red"}">${tx.type === "OUT" ? "RECEITA" : "COMPRA"}</span>
            <strong style="margin-left:6px;color:var(--text-main);">${escapeHtml(tx.playerName)}</strong>
            <span style="color:var(--text-muted);font-size:11px;"> (${escapeHtml(tx.pos)})</span>
          </div>
          <strong style="color:${tx.type === "OUT" ? "#4ade80" : "#fca5a5"}">${tx.type === "OUT" ? "+" : "-"}${fmt(tx.amountBRL)}</strong>
        </div>
      `).join("");
    }

    // Seletor do simulador
    const picker = document.getElementById("simPickTarget");
    picker.innerHTML = `<option value="">— Preencher manualmente ou selecionar do Radar —</option>` +
      state.targets
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.pos} • ${t.dealType} • ${fmtSal(t.estSalaryBRL)})</option>`)
        .join("");
  }

  function sendToSimulator(targetId) {
    const t = state.targets.find((x) => x.id === targetId);
    if (!t) return;
    switchTab("saf");
    document.getElementById("simPickTarget").value = t.id;
    fillSimFromTarget(t);
    runSimulation();
  }

  function fillSimFromTarget(t) {
    document.getElementById("simName").value = t.name;
    document.getElementById("simPos").value = t.pos;
    document.getElementById("simAge").value = t.age;
    document.getElementById("simDealType").value = t.dealType;
    document.getElementById("simYears").value = t.dealType === "Empréstimo" ? 1 : t.age >= 31 ? 2 : 3;
    document.getElementById("simFee").value = t.askingPriceBRL || 0;
    document.getElementById("simBonus").value = (t.dealType === "Livre" || t.dealType === "Pré-Contrato") ? 600000 : 200000;
    document.getElementById("simSalary").value = t.estSalaryBRL || 120000;
    document.getElementById("simFit").value = t.tacticalFit || 82;
    document.getElementById("simStarterRef").checked = t.estSalaryBRL > state.club.finances.individualSalaryCap;
  }

  function runSimulation() {
    const proposal = {
      playerName: document.getElementById("simName").value.trim() || "Atleta",
      pos: document.getElementById("simPos").value,
      age: Number(document.getElementById("simAge").value),
      dealType: document.getElementById("simDealType").value,
      contractYears: Number(document.getElementById("simYears").value),
      feeBRL: Number(document.getElementById("simFee").value) || 0,
      signingBonusBRL: Number(document.getElementById("simBonus").value) || 0,
      salaryBRL: Number(document.getElementById("simSalary").value) || 0,
      tacticalFit: Number(document.getElementById("simFit").value) || 80,
      isStarterRef: document.getElementById("simStarterRef").checked
    };

    const res = window.FinanceEngine.evaluateProposal(proposal, state.club, getFinances());
    lastSimProposal = proposal;
    lastSimResult = res;

    const wrap = document.getElementById("simResultWrap");
    const prosHtml = res.pros.map((p) => `<li style="color:#bbf7d0">${escapeHtml(p)}</li>`).join("");
    const alertsHtml = res.alerts.map((a) => `<li style="color:#fecaca">${escapeHtml(a)}</li>`).join("");

    const counterHtml = res.counterOffer
      ? `<div style="margin-top:10px;padding:10px;background:var(--bg-surface);border:1px solid var(--gold-border);border-radius:8px;font-size:12px;">
          <strong style="color:var(--gold);display:block;margin-bottom:4px;">Contraproposta Sugerida pela SAF</strong>
          Modelo: <strong>${res.counterOffer.dealType}</strong> • Taxa: <strong>${fmt(res.counterOffer.feeBRL)}</strong> •
          Luvas: <strong>${fmt(res.counterOffer.signingBonusBRL)}</strong> • Salário: <strong>${fmtSal(res.counterOffer.salaryBRL)}</strong> •
          Prazo: <strong>${res.counterOffer.contractYears} ano(s)</strong>
          <div style="margin-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btnApplyCounter">Aplicar Valores da Contraproposta</button>
          </div>
        </div>`
      : "";

    wrap.innerHTML = `
      <div class="verdict-box ${res.status}">
        <div class="verdict-head">
          <div>
            <div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Veredito do Comitê FIDC</div>
            <div class="verdict-title">${res.status}</div>
          </div>
          <div class="pc-fit-ring" style="width:52px;height:52px;">
            <span>${res.score}</span>
            <small>SCORE</small>
          </div>
        </div>

        <div class="pc-stats-row" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px;">
          <div class="pc-stat"><label>Desembolso Hoje</label><strong>${fmt(res.totalUpfront)}</strong></div>
          <div class="pc-stat"><label>Caixa Pós-Negócio</label><strong style="color:${res.projectedCash < 0 ? "var(--red)" : "var(--green)"}">${fmt(res.projectedCash)}</strong></div>
          <div class="pc-stat"><label>Custo Total Contrato</label><strong>${fmt(res.totalPackage)}</strong></div>
        </div>

        ${prosHtml ? `<ul class="list-bullets" style="margin-bottom:8px;">${prosHtml}</ul>` : ""}
        ${alertsHtml ? `<ul class="list-bullets" style="margin-bottom:8px;">${alertsHtml}</ul>` : ""}

        <div class="quote-card"><strong>Marcelo Portugal Gouvêa (Presidente)</strong>${escapeHtml(res.presidentQuote)}</div>
        <div class="quote-card"><strong>Cícero Souza (Executivo de Futebol)</strong>${escapeHtml(res.executiveQuote)}</div>
        ${counterHtml}

        ${res.status !== "VETADO"
          ? `<div style="margin-top:12px;">
              <button type="button" class="btn btn-green" style="width:100%;" id="btnConfirmSigning">✓ Efetivar Contratação no Save (Atualizar Elenco &amp; Caixa)</button>
            </div>`
          : `<div style="margin-top:10px;font-size:11.5px;color:#fca5a5;">A diretoria travou o fechamento. Ajuste os valores ou escolha uma alternativa sustentável no Radar.</div>`}
      </div>
    `;

    const applyBtn = document.getElementById("btnApplyCounter");
    if (applyBtn && res.counterOffer) {
      applyBtn.addEventListener("click", () => {
        document.getElementById("simDealType").value = res.counterOffer.dealType;
        document.getElementById("simFee").value = res.counterOffer.feeBRL;
        document.getElementById("simBonus").value = res.counterOffer.signingBonusBRL;
        document.getElementById("simSalary").value = res.counterOffer.salaryBRL;
        document.getElementById("simYears").value = res.counterOffer.contractYears;
        runSimulation();
      });
    }

    const signBtn = document.getElementById("btnConfirmSigning");
    if (signBtn) {
      signBtn.addEventListener("click", () => {
        if (!lastSimProposal || !lastSimResult) return;
        const p = lastSimProposal;
        const endYear = 2026 + p.contractYears;
        const matchTarget = state.targets.find((t) => t.name.toLowerCase() === p.playerName.toLowerCase());

        state.squad.push({
          id: "sq-sign-" + Date.now(),
          name: p.playerName,
          pos: p.pos,
          secondaryPos: matchTarget ? (matchTarget.secondaryPos || "") : "",
          age: p.age,
          heightCm: matchTarget ? matchTarget.heightCm : 182,
          foot: matchTarget ? matchTarget.foot : "Destro",
          salaryBRL: p.salaryBRL,
          contractEnd: `${endYear}-12`,
          roleStatus: "Reforço 2027",
          tacticalFit: p.tacticalFit,
          notes: `Contratado via Comitê SAF (${p.dealType}, desembolso ${fmt(lastSimResult.totalUpfront)}).`
        });

        if (lastSimResult.totalUpfront > 0) {
          state.transactions.unshift({
            id: "tx-" + Date.now(),
            type: "IN",
            playerName: p.playerName,
            pos: p.pos,
            amountBRL: lastSimResult.totalUpfront,
            note: `${p.dealType} (${p.contractYears} ano(s))`,
            date: new Date().toLocaleDateString("pt-BR")
          });
        }

        saveState();
        updateHeader();
        renderSafView();
        showToast(`${p.playerName} contratado! Elenco, folha e caixa atualizados.`);
      });
    }
  }

  /* ===================== ABA 5: BRIEFINGS ===================== */
  function renderBriefings() {
    const staffGrid = document.getElementById("staffGrid");
    staffGrid.innerHTML = state.club.scoutingStaff.map((s) => `
      <div class="staff-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span class="badge badge-gold">${escapeHtml(s.badge)}</span>
        </div>
        <strong style="font-size:13.5px;display:block;">${escapeHtml(s.name)}</strong>
        <div style="font-size:11.5px;color:var(--gold);font-weight:600;margin-bottom:5px;">${escapeHtml(s.role)}</div>
        <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(s.focus)}</div>
      </div>
    `).join("");

    const listEl = document.getElementById("briefingsList");
    if (!state.briefings.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhum pedido aberto. Use o formulário ao lado para solicitar nova busca real.</div>`;
      return;
    }

    listEl.innerHTML = state.briefings.map((b) => {
      const badgeCls = b.status === "Concluído" ? "badge-green" : b.status === "Em Pesquisa" ? "badge-blue" : "badge-amber";
      return `
        <div class="briefing-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
            <div>
              <span class="pos-tag ${posClass(b.pos)}" style="margin-right:6px;">${escapeHtml(b.pos)}</span>
              <strong>${escapeHtml(b.title)}</strong>
            </div>
            <span class="badge ${badgeCls}">${escapeHtml(b.status)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:6px;">
            ${escapeHtml(b.formation)} • ${escapeHtml(b.market)} • ${escapeHtml(b.dealType)} •
            Taxa máx: <strong>${fmt(b.maxFeeBRL)}</strong> • Salário máx: <strong>${fmtSal(b.maxSalaryBRL)}</strong> • ${escapeHtml(b.ageRange)}
          </div>
          <p style="font-size:12.5px;color:var(--text-main);margin-bottom:10px;">${escapeHtml(b.profile)}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-green btn-sm" data-run-ai-br="${escapeHtml(b.id)}">🤖 Pesquisar 5 Nomes (IA)</button>
            <button class="btn btn-gold btn-sm" data-copy-br="${escapeHtml(b.id)}">Copiar Briefing p/ Chat</button>
            <select class="select" style="width:auto;padding:4px 8px;font-size:11.5px;" data-status-br="${escapeHtml(b.id)}">
              <option value="Aberto" ${b.status === "Aberto" ? "selected" : ""}>Aberto</option>
              <option value="Em Pesquisa" ${b.status === "Em Pesquisa" ? "selected" : ""}>Em Pesquisa</option>
              <option value="Concluído" ${b.status === "Concluído" ? "selected" : ""}>Concluído</option>
            </select>
            <button class="btn btn-danger btn-sm" data-del-br="${escapeHtml(b.id)}">Excluir</button>
          </div>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-run-ai-br]").forEach((btn) => {
      btn.addEventListener("click", () => runAiBriefing(btn.dataset.runAiBr, btn));
    });
    listEl.querySelectorAll("[data-copy-br]").forEach((btn) => {
      btn.addEventListener("click", () => copyBriefing(btn.dataset.copyBr));
    });
    listEl.querySelectorAll("[data-status-br]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const item = state.briefings.find((x) => x.id === sel.dataset.statusBr);
        if (item) {
          item.status = sel.value;
          saveState();
          updateHeader();
          renderBriefings();
        }
      });
    });
    listEl.querySelectorAll("[data-del-br]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.briefings = state.briefings.filter((x) => x.id !== btn.dataset.delBr);
        saveState();
        updateHeader();
        renderBriefings();
      });
    });
  }

  function copyBriefing(id) {
    const b = state.briefings.find((x) => x.id === id);
    if (!b) return;
    const text =
`[PEDIDO DE SCOUT — SÃO PAULO FC 2027 (FIDC / PES 2021 + Gogosz Ultimate)]
Título: ${b.title}
Posição: ${b.pos} | Esquema: ${b.formation}
Mercado: ${b.market} | Modelo: ${b.dealType}
Teto de Taxa: ${fmt(b.maxFeeBRL)} | Teto Salarial: ${fmtSal(b.maxSalaryBRL)}
Faixa Etária: ${b.ageRange}
Perfil desejado: ${b.profile}

Por favor, pesquise 5 jogadores REAIS atualizados que se encaixem nesse briefing e na realidade de austeridade do FIDC do São Paulo.`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("Briefing copiado! Cole aqui no chat para nova pesquisa real."),
        () => window.prompt("Copie o briefing abaixo:", text)
      );
    } else {
      window.prompt("Copie o briefing abaixo:", text);
    }
  }

  /* ===================== BACKUP / IMPORT / RESET ===================== */
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spfc-scout-2027-backup.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup JSON exportado!");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data || !Array.isArray(data.squad) || !Array.isArray(data.targets)) {
          showToast("Arquivo JSON inválido.");
          return;
        }
        state = { ...buildDefaultState(), ...data };
        saveState();
        updateHeader();
        switchTab("radar");
        showToast("Backup restaurado com sucesso!");
      } catch (err) {
        showToast("Erro ao ler o arquivo JSON.");
      }
    };
    reader.readAsText(file);
  }

  /* ===================== BIND DE EVENTOS ===================== */
  function bindEvents() {
    // Navegação
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });

    // Moeda
    document.querySelectorAll(".currency-switch button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.currency = btn.dataset.currency;
        saveState();
        updateHeader();
        const active = document.querySelector(".view-section.active")?.id?.replace("view-", "") || "radar";
        switchTab(active);
      });
    });

    // Export / Import / Reset
    document.getElementById("btnExport").addEventListener("click", exportBackup);
    document.getElementById("btnImport").addEventListener("click", () => document.getElementById("importFileInput").click());
    document.getElementById("importFileInput").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
      e.target.value = "";
    });
    document.getElementById("btnReset").addEventListener("click", () => {
      if (!window.confirm("Restaurar a base oficial do São Paulo FC 2027? Todas as edições locais do save serão resetadas.")) return;
      state = buildDefaultState();
      saveState();
      updateHeader();
      switchTab("radar");
      showToast("Base oficial restaurada!");
    });

    // Formulário Scout IA (Gemini API + Google Search)
    const aiForm = document.getElementById("aiScoutForm");
    if (aiForm) {
      aiForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const query = document.getElementById("aiPlayerName").value.trim();
        const clubHint = document.getElementById("aiClubHint").value.trim();
        const customFee = document.getElementById("aiCustomFee").value.trim();
        const customSalary = document.getElementById("aiCustomSalary").value.trim();
        runAiPlayerScout(query, clubHint, false, customFee, customSalary);
      });
    }

    // Explorador Transfermarkt
    const tmForm = document.getElementById("tmSearchForm");
    if (tmForm) {
      tmForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = document.getElementById("tmSearchQuery").value.trim();
        const mode = document.getElementById("tmSearchMode").value;
        searchTransfermarkt(q, mode);
      });
    }
    document.querySelectorAll("[data-tm-quick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const clubName = btn.dataset.tmQuick;
        document.getElementById("tmSearchMode").value = "club";
        document.getElementById("tmSearchQuery").value = clubName;
        searchTransfermarkt(clubName, "club");
      });
    });
    ["tmFilterPos", "tmFilterMaxAge", "tmFilterMaxVal", "tmFilterContract"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", renderTransfermarktPlayers);
    });

    // Filtros Radar
    ["fSearch", "fPos", "fMarket", "fDeal", "fStatus", "fMaxFee", "fMaxSalary", "fSort"].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener(id === "fSearch" ? "input" : "change", renderRadar);
    });
    document.getElementById("btnClearFilters").addEventListener("click", () => {
      document.getElementById("fSearch").value = "";
      ["fPos", "fMarket", "fDeal", "fStatus", "fMaxFee", "fMaxSalary"].forEach((id) => (document.getElementById(id).value = ""));
      document.getElementById("fSort").value = "fit_desc";
      state.onlyWatchlist = false;
      saveState();
      updateHeader();
      renderRadar();
    });
    document.getElementById("btnToggleWatchlist").addEventListener("click", () => {
      state.onlyWatchlist = !state.onlyWatchlist;
      saveState();
      updateHeader();
      renderRadar();
    });

    // Ações delegadas nos cards do Radar
    document.getElementById("targetsGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === "dossier") openDossier(id);
      if (action === "fav") toggleFav(id);
      if (action === "compare") toggleCompare(id);
      if (action === "simulate") sendToSimulator(id);
    });

    // Comparador
    document.getElementById("btnAddComparePicker").addEventListener("click", () => {
      const id = document.getElementById("comparePicker").value;
      if (!id) return;
      if (!state.compareIds.includes(id)) toggleCompare(id);
    });
    document.getElementById("btnClearCompare").addEventListener("click", () => {
      state.compareIds = [];
      saveState();
      updateHeader();
      renderCompare();
    });

    // Formação
    document.getElementById("formationSelect").addEventListener("change", (e) => {
      state.formation = e.target.value;
      saveState();
      renderSquadView();
    });

    // Modais fechamento
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => document.getElementById(btn.dataset.closeModal).classList.remove("open"));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    // Adicionar / Editar Jogador do Elenco
    document.getElementById("btnOpenAddSquad").addEventListener("click", () => openSquadModal(null));
    document.getElementById("squadForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const editId = document.getElementById("sqEditId").value;
      const data = {
        name: document.getElementById("sqName").value.trim(),
        pos: document.getElementById("sqPos").value,
        roleStatus: document.getElementById("sqStatus").value,
        age: Number(document.getElementById("sqAge").value),
        heightCm: Number(document.getElementById("sqHeight").value),
        foot: document.getElementById("sqFoot").value,
        contractEnd: document.getElementById("sqContract").value.trim(),
        salaryBRL: Number(document.getElementById("sqSalary").value),
        tacticalFit: Number(document.getElementById("sqFit").value),
        notes: document.getElementById("sqNotes").value.trim()
      };

      if (editId) {
        const idx = state.squad.findIndex((p) => p.id === editId);
        if (idx >= 0) state.squad[idx] = { ...state.squad[idx], ...data };
        showToast(`${data.name} atualizado.`);
      } else {
        const fee = Number(document.getElementById("sqFee").value) || 0;
        state.squad.push({ id: "sq-" + Date.now(), secondaryPos: "", ...data });
        if (fee > 0) {
          state.transactions.unshift({
            id: "tx-" + Date.now(),
            type: "IN",
            playerName: data.name,
            pos: data.pos,
            amountBRL: fee,
            note: "Adição manual ao elenco",
            date: new Date().toLocaleDateString("pt-BR")
          });
        }
        showToast(`${data.name} adicionado ao elenco!`);
      }

      document.getElementById("squadModal").classList.remove("open");
      saveState();
      updateHeader();
      renderSquadView();
    });

    // Novo Alvo Manual no Radar
    document.getElementById("btnOpenAddTarget").addEventListener("click", () => {
      document.getElementById("targetForm").reset();
      document.getElementById("targetModal").classList.add("open");
    });
    document.getElementById("targetForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const newTarget = {
        id: "tg-user-" + Date.now(),
        name: document.getElementById("tgName").value.trim(),
        club: document.getElementById("tgClub").value.trim(),
        league: "Cadastro Manual do Técnico",
        country: document.getElementById("tgCountry").value.trim(),
        market: document.getElementById("tgMarket").value,
        age: Number(document.getElementById("tgAge").value),
        heightCm: Number(document.getElementById("tgHeight").value),
        foot: document.getElementById("tgFoot").value,
        pos: document.getElementById("tgPos").value,
        secondaryPos: "",
        roleTactical: "Observação manual da comissão técnica",
        dealType: document.getElementById("tgDeal").value,
        marketValueBRL: Number(document.getElementById("tgPrice").value) || 0,
        askingPriceBRL: Number(document.getElementById("tgPrice").value) || 0,
        estSalaryBRL: Number(document.getElementById("tgSalary").value) || 260000,
        contractEnd: "Sob consulta",
        tacticalFit: Number(document.getElementById("tgFit").value) || 82,
        dna: {
          construcao: Number(document.getElementById("tgFit").value) || 80,
          pressao: 80,
          transicao: 80,
          duelos: 78
        },
        safStatus: document.getElementById("tgStatus").value,
        scoutName: "Comissão Técnica",
        summary2026: document.getElementById("tgSummary").value.trim(),
        pros: ["Indicado diretamente pelo treinador no painel"],
        cons: ["Validar números no Transfermarkt/Sofascore"],
        pesTip: "Ajuste após testar em campo na Master League."
      };
      state.targets.unshift(newTarget);
      document.getElementById("targetModal").classList.remove("open");
      saveState();
      updateHeader();
      renderRadar();
      showToast(`${newTarget.name} adicionado ao Radar!`);
    });

    // Configurações SAF
    document.getElementById("cfgEurRate").addEventListener("change", (e) => {
      const val = Number(e.target.value);
      if (val >= 3 && val <= 12) {
        state.eurRate = val;
        saveState();
        updateHeader();
        renderSafView();
      }
    });
    document.getElementById("cfgBudget").addEventListener("change", (e) => {
      const val = Number(e.target.value);
      if (val >= 0) {
        state.club.finances.transferBudget = val;
        saveState();
        updateHeader();
        renderSafView();
        showToast("Caixa inicial de transferências atualizado.");
      }
    });

    // Simulador SAF
    document.getElementById("simPickTarget").addEventListener("change", (e) => {
      const t = state.targets.find((x) => x.id === e.target.value);
      if (t) fillSimFromTarget(t);
    });
    document.getElementById("simForm").addEventListener("submit", (e) => {
      e.preventDefault();
      runSimulation();
    });

    // Briefings
    document.getElementById("briefingForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const b = {
        id: "br-" + Date.now(),
        title: document.getElementById("brTitle").value.trim(),
        pos: document.getElementById("brPos").value,
        formation: document.getElementById("brFormation").value.trim(),
        market: document.getElementById("brMarket").value,
        dealType: document.getElementById("brDeal").value.trim(),
        maxFeeBRL: Number(document.getElementById("brMaxFee").value) || 0,
        maxSalaryBRL: Number(document.getElementById("brMaxSalary").value) || 0,
        ageRange: document.getElementById("brAge").value.trim(),
        profile: document.getElementById("brProfile").value.trim(),
        status: "Aberto",
        assignedTo: "Henrique Almeida / Equipe",
        createdAt: new Date().toISOString().slice(0, 10)
      };
      state.briefings.unshift(b);
      document.getElementById("briefingForm").reset();
      document.getElementById("brFormation").value = "4-2-3-1 / 4-3-3";
      document.getElementById("brDeal").value = "Empréstimo ou Livre";
      document.getElementById("brMaxFee").value = 10000000;
      document.getElementById("brMaxSalary").value = 500000;
      document.getElementById("brAge").value = "19–27 anos";
      saveState();
      updateHeader();
      renderBriefings();
      showToast("Pedido salvo! Clique em 'Copiar Briefing p/ Chat' quando quiser pesquisar.");
    });
  }

  /* ===================== INIT ===================== */
  updateHeader();
  renderRadar();
  bindEvents();
  initApiBridge();
})();
