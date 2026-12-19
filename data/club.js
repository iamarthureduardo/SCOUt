/* =====================================================================
   EQUIPE SCOUT — GRÊMIO NOVORIZONTINO SAF 2027
   Dados institucionais, orçamento, governança e esquemas táticos.
   Carregado via <script> para compatibilidade total com file://
   ===================================================================== */
window.SCOUT_DB = window.SCOUT_DB || {};

window.SCOUT_DB.club = {
  id: "novorizontino-2027",
  name: "Grêmio Novorizontino",
  shortName: "Novorizontino",
  nickname: "Tigre do Vale",
  season: 2027,
  division: "Campeonato Brasileiro — Série A",
  stadium: "Estádio Dr. Jorge Ismael de Biasi (Jorjão)",
  trainingCenter: "CT Gino de Biasi",
  city: "Novo Horizonte, SP",
  context2026: "Campeão inédito da Série B 2026 (73 pts, melhor ataque com 67 gols) e vice-campeão Paulista 2026. Estreia no Paulistão 2027 em 10/01 contra o Corinthians na Neo Química Arena.",
  governance: {
    model: "SAF (Sociedade Anônima do Futebol)",
    president: "Genilson da Rocha Santos",
    footballExecutive: "Edgard Montemor",
    controllingGroup: "Família Biasi (Jorge Ismael de Biasi Filho e Roberto de Biasi)",
    currentCoachReal: "Enderson Moreira (base real; você assume o comando no save)",
    philosophy: "Pés no chão, rigor de caixa e sustentabilidade. Evitar o erro clássico de clubes recém-promovidos que incham a folha salarial com contratos longos — parte relevante das novas receitas da Série A é reservada para modernização do CT, departamentos internos, tecnologia e staff multidisciplinar."
  },
  currency: {
    default: "BRL",
    eurRate: 6.10 // 1 € = R$ 6,10 (editável no painel)
  },
  finances: {
    totalRevenue2027: 108000000,       // ~R$ 108M (cotas Série A + patrocínios + bilheteria + Paulistão)
    previousRevenue2026: 15000000,     // ~R$ 15M em cotas na Série B
    ctAndStructureReserve: 28000000,   // Investimento em CT Gino de Biasi, staff, dados e reserva de liquidez
    operationalBudget: 24000000,       // Viagens, logística, base, médico e encargos administrativos
    annualPayrollCap: 45600000,        // R$ 3,8M/mês * 12 (teto total da folha do futebol profissional)
    monthlyPayrollCap: 3800000,        // R$ 3.800.000/mês
    transferBudget: 20000000,          // R$ 20.000.000 líquido para taxas de transferência + luvas
    individualSalaryCap: 180000,       // Teto padrão individual
    individualSalaryException: 250000, // Teto de exceção (referência técnica / titular indiscutível)
    maxSalaryExceptions: 3,            // Máximo de atletas acima de R$ 180k/mês
    minSquadSize: 26,
    maxSquadSize: 30,
    maxContractYearsOver31: 2          // Política SAF: máx 2 anos para atletas 31+
  },
  revenueBreakdown: [
    { label: "Folha Salarial (Teto Anual)", value: 45600000, color: "#F5C400" },
    { label: "CT, Estrutura, Staff & Reserva SAF", value: 28000000, color: "#38BDF8" },
    { label: "Operacional, Logística & Base", value: 24000000, color: "#94A3B8" },
    { label: "Caixa de Transferências & Luvas", value: 20000000, color: "#22C55E" }
  ],
  tacticalDNA: {
    title: "DNA Reativo & Solidez Defensiva",
    targetPoints: "45+ pontos (Permanência consolidada na Série A)",
    pillars: [
      { key: "duelos", label: "Duelos Físicos", desc: "Imposição no 1x1 defensivo, desarmes e firmeza no contato." },
      { key: "bolaAerea", label: "Bola Aérea", desc: "Defesa sólida de cruzamentos e força em bolas paradas ofensivas." },
      { key: "transicao", label: "Transição Rápida", desc: "Ataque vertical em poucos passes após roubada de bola." },
      { key: "intensidade", label: "Intensidade & Recomposição", desc: "Compactação sem bola, fôlego para ala-a-ala e disciplina tática." }
    ]
  },
  formations: {
    "3-5-2": {
      label: "3-5-2 (Bloco Médio / Transição)",
      desc: "Linha de 3 zagueiros protegendo a área, alas com alto vigor físico, 2 volantes de cobertura + 1 articulador vertical e dupla de ataque complementar (mobilidade + referência).",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 26, y: 74, priority: "atencao", note: "Ideal: canhoto ou bom passe lateral" },
        { id: "zag_c", label: "ZAG (C)", accept: ["ZAG"], x: 50, y: 76, priority: "estavel", note: "Líder de bola aérea" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 74, y: 74, priority: "estavel", note: "Forte em cobertura de espaço" },
        { id: "ae", label: "AE", accept: ["AE"], x: 11, y: 51, priority: "estavel", note: "Fôlego para corredor inteiro" },
        { id: "ad", label: "AD", accept: ["AD"], x: 89, y: 51, priority: "critica", note: "Prioridade #1: só Madson no elenco" },
        { id: "vol_1", label: "VOL (5)", accept: ["VOL"], x: 37, y: 58, priority: "atencao", note: "Primeiro volante marcador" },
        { id: "vol_2", label: "VOL/MC (8)", accept: ["VOL", "MC"], x: 63, y: 58, priority: "estavel", note: "Chegada e saída vertical" },
        { id: "mei", label: "MEI (10)", accept: ["MEI", "MC"], x: 50, y: 40, priority: "estavel", note: "Ligação rápida com a dupla" },
        { id: "sa", label: "SA", accept: ["SA", "CA"], x: 37, y: 20, priority: "estavel", note: "Velocidade em transição" },
        { id: "ca", label: "CA", accept: ["CA", "SA"], x: 63, y: 18, priority: "estavel", note: "Referência física / pivô" }
      ]
    },
    "5-4-1": {
      label: "5-4-1 (Bloco Baixo / Fora de Casa)",
      desc: "Compactação máxima contra gigantes da Série A fora do Jorjão: 5 defensores fechando corredores, 4 meias/extremos disciplinados e 1 atacante de pivô e escape.",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "ae", label: "AE", accept: ["AE"], x: 10, y: 69, priority: "estavel" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 30, y: 74, priority: "atencao" },
        { id: "zag_c", label: "ZAG (C)", accept: ["ZAG"], x: 50, y: 76, priority: "estavel" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 70, y: 74, priority: "estavel" },
        { id: "ad", label: "AD", accept: ["AD"], x: 90, y: 69, priority: "critica", note: "Carência de reserva/titular imediato" },
        { id: "me", label: "ME/SA", accept: ["SA", "MEI", "AE"], x: 16, y: 44, priority: "estavel" },
        { id: "vol_1", label: "VOL (5)", accept: ["VOL"], x: 38, y: 50, priority: "atencao" },
        { id: "vol_2", label: "VOL (8)", accept: ["VOL", "MC"], x: 62, y: 50, priority: "estavel" },
        { id: "md", label: "MD/SA", accept: ["SA", "MEI", "AD"], x: 84, y: 44, priority: "estavel" },
        { id: "ca", label: "CA", accept: ["CA"], x: 50, y: 19, priority: "estavel" }
      ]
    },
    "4-4-2": {
      label: "4-4-2 (Duas Linhas de 4)",
      desc: "Alternativa equilibrada para jogos no Jorjão: defesa sólida com 4 defensores, duas linhas compactas protegendo o funil central e dupla de ataque atacando a última linha.",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "ae", label: "LE", accept: ["AE"], x: 15, y: 70, priority: "estavel" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 38, y: 74, priority: "atencao" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 62, y: 74, priority: "estavel" },
        { id: "ad", label: "LD", accept: ["AD"], x: 85, y: 70, priority: "critica", note: "Prioridade #1 no mercado" },
        { id: "me", label: "ME", accept: ["MEI", "SA"], x: 15, y: 45, priority: "estavel" },
        { id: "vol_1", label: "VOL", accept: ["VOL"], x: 38, y: 49, priority: "atencao" },
        { id: "vol_2", label: "MC/VOL", accept: ["MC", "VOL"], x: 62, y: 49, priority: "estavel" },
        { id: "md", label: "MD", accept: ["SA", "MEI"], x: 85, y: 45, priority: "estavel" },
        { id: "sa", label: "SA", accept: ["SA", "CA"], x: 37, y: 20, priority: "estavel" },
        { id: "ca", label: "CA", accept: ["CA"], x: 63, y: 18, priority: "estavel" }
      ]
    }
  },
  scoutingStaff: [
    {
      id: "sc-coord",
      name: "Henrique Almeida",
      role: "Coordenador de Scout / CIFUT",
      region: "Nacional & Estratégia SAF",
      focus: "Validação final de perfil tático (3-5-2 / 5-4-1 / 4-4-2) e equilíbrio financeiro.",
      badge: "Direção"
    },
    {
      id: "sc-data",
      name: "Camila Nogueira",
      role: "Analista de Dados & Vídeo",
      region: "Séries A, B e Ligas Sul-Americanas",
      focus: "Métricas de duelos aéreos, interceptações, xG/90 e aceleração em transição.",
      badge: "Dados"
    },
    {
      id: "sc-br",
      name: "Marcos Tavares",
      role: "Olheiro Brasil (Séries A, B e C)",
      region: "Brasil & Paulistão",
      focus: "Destaques da Série B 2026, estaduais e jovens sub-24 prontos para a elite.",
      badge: "Brasil"
    },
    {
      id: "sc-merco",
      name: "Diego Ferreyra",
      role: "Olheiro Mercosul",
      region: "ARG, URU, PAR, COL, EQU",
      focus: "Jogadores físicos, intensos e com margem de revenda ou empréstimo viável.",
      badge: "Mercosul"
    },
    {
      id: "sc-free",
      name: "Rafael Mendes",
      role: "Analista de Oportunidades & Livres",
      region: "Fim de Contrato & Empréstimos",
      focus: "Atletas livres em dez/2026, reservas subutilizados da Série A e pré-contratos.",
      badge: "Mercado"
    }
  ]
};
