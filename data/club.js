/* =====================================================================
   EQUIPE SCOUT — SÃO PAULO FUTEBOL CLUBE 2027 (FIDC & AUSTERIDADE)
   Dados institucionais, orçamento, governança e esquemas táticos.
   Carregado via <script> para compatibilidade total com file:// e Vercel
   ===================================================================== */
window.SCOUT_DB = window.SCOUT_DB || {};

window.SCOUT_DB.club = {
  id: "spfc-2027",
  name: "São Paulo Futebol Clube",
  shortName: "São Paulo",
  nickname: "Tricolor Paulista",
  season: 2027,
  division: "Série A • Copa Sul-Americana • Copa do Brasil • Paulistão",
  stadium: "Estádio Cícero Pompeu de Toledo (MorumBIS)",
  trainingCenter: "CT da Barra Funda & CFA Laudo Natel (Cotia)",
  city: "São Paulo, SP",
  context2026: "Transição política histórica: Marcelo Portugal Gouvêa (eleito em 10/12/2026) assume para o triênio 2027–2029 com foco total em austeridade após dívida superar R$ 1,054 bilhão e déficit de quase R$ 100M no futebol em 2026. Estreia no Paulistão 2027 em janeiro contra o Mirassol.",
  governance: {
    model: "Associação + FIDC (Covenants de Austeridade)",
    president: "Marcelo Portugal Gouvêa",
    footballExecutive: "Cícero Souza",
    controllingGroup: "Comitê de Crédito FIDC (OutField Ventures / Galapagos Capital)",
    currentCoachReal: "Rafael Guanaes (base real; você assume o comando no save)",
    philosophy: "Austeridade fiscal obrigatória e proteção dos covenants do FIDC (R$ 400M). Com dívida total acima de R$ 1,054 bi, a ordem de Marcelo Portugal Gouvêa e Cícero Souza é cortar a folha, não assumir novas dívidas bancárias, aproveitar crias de Cotia (Made in Cotia) e buscar reforços cirúrgicos — livres, empréstimos ou ativos sub-25 com revenda."
  },
  currency: {
    default: "BRL",
    eurRate: 6.10 // 1 € = R$ 6,10 (editável no painel)
  },
  finances: {
    totalRevenue2027: 720000000,       // ~R$ 720M (receita operacional projetada 2027)
    previousRevenue2026: 685000000,    // Referência 2026 (com déficit de ~R$ 100M no futebol)
    totalDebt2026: 1054000000,         // Dívida total consolidada em set/2026
    deficit2026: 100000000,            // Déficit operacional acumulado do futebol em 2026
    ctAndStructureReserve: 260000000,  // Serviço da dívida, FIDC (CDI + spread) e passivos
    operationalBudget: 267000000,      // Operacional, MorumBIS, Barra Funda, CFA Cotia e impostos
    annualPayrollCap: 168000000,       // R$ 14,0M/mês * 12 (teto rígido da folha 2027)
    monthlyPayrollCap: 14000000,       // R$ 14.000.000/mês
    transferBudget: 25000000,          // R$ 25.000.000 líquido para taxas + luvas (covenant FIDC)
    individualSalaryCap: 650000,       // Teto padrão individual mensal
    individualSalaryException: 900000, // Teto de exceção (referência técnica / ídolo)
    maxSalaryExceptions: 3,            // Máximo de atletas acima de R$ 650k/mês
    minSquadSize: 26,
    maxSquadSize: 30,
    maxContractYearsOver31: 2          // Política FIDC: máx 2 anos para atletas 31+
  },
  revenueBreakdown: [
    { label: "Serviço da Dívida & FIDC", value: 260000000, color: "#ef4444" },
    { label: "Operacional, MorumBIS & Cotia", value: 267000000, color: "#64748b" },
    { label: "Folha Salarial (Teto Anual)", value: 168000000, color: "#ffffff" },
    { label: "Caixa Transferências & Luvas", value: 25000000, color: "#22c55e" }
  ],
  tacticalDNA: {
    title: "Posse Organizada & Intensidade",
    targetPoints: "G-4 no Brasileirão + Título da Sul-Americana / Copa BR",
    pillars: [
      { key: "construcao", label: "Construção & Passe", desc: "Saída qualificada desde a defesa, jogo apoiado e passe vertical entre linhas." },
      { key: "pressao", label: "Pressão Pós-Perda", desc: "Reação imediata após perder a bola para recuperar alto no campo rival." },
      { key: "transicao", label: "Transição & 1x1", desc: "Extremos agudos, infiltração pelas beiradas e velocidade para atacar espaços." },
      { key: "duelos", label: "Duelos & Físico", desc: "Solidez nos confrontos centrais, vigor físico em mata-matas e bola parada." }
    ]
  },
  formations: {
    "4-2-3-1": {
      label: "4-2-3-1 (Posse & Intensidade — Padrão)",
      desc: "Base protagonista no MorumBIS: dupla de volantes de construção e pressão (Pablo Maia / Marcos Antônio), meia central articulando próximo a Calleri e extremos de 1x1.",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "ae", label: "LE", accept: ["AE"], x: 15, y: 71, priority: "estavel", note: "Wendell / Enzo Díaz dão profundidade" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 38, y: 75, priority: "estavel", note: "Canhoto/saída limpa (Sabino/Dória)" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 62, y: 75, priority: "atencao", note: "Atenção à possível saída de Arboleda" },
        { id: "ad", label: "LD", accept: ["AD"], x: 85, y: 71, priority: "estavel", note: "Lucas Ramon / Cédric / Felisberto" },
        { id: "vol_1", label: "VOL (5)", accept: ["VOL"], x: 38, y: 54, priority: "estavel", note: "Equilíbrio e proteção da zaga" },
        { id: "vol_2", label: "VOL (8)", accept: ["VOL", "MC"], x: 62, y: 54, priority: "estavel", note: "Motor de saída qualificada" },
        { id: "pe", label: "PE/SA", accept: ["SA", "MEI"], x: 16, y: 34, priority: "estavel", note: "1x1 e corte para dentro" },
        { id: "mei", label: "MEI (10)", accept: ["MEI", "MC"], x: 50, y: 36, priority: "critica", note: "Prioridade: reposição de Cauly e reserva p/ Lucas" },
        { id: "pd", label: "PD/SA", accept: ["SA", "MEI"], x: 84, y: 34, priority: "estavel", note: "Atacando linha de fundo / diagonal" },
        { id: "ca", label: "CA (9)", accept: ["CA"], x: 50, y: 16, priority: "estavel", note: "Calleri referência de área" }
      ]
    },
    "4-3-3": {
      label: "4-3-3 (Pressão Alta & Amplitude)",
      desc: "Alternativa para sufocar adversários no MorumBIS: três meio-campistas móveis ocupando o terço final, alas/pontas abertos e Calleri centralizado atacando a pequena área.",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "ae", label: "LE", accept: ["AE"], x: 15, y: 71, priority: "estavel" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 38, y: 75, priority: "estavel" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 62, y: 75, priority: "atencao" },
        { id: "ad", label: "LD", accept: ["AD"], x: 85, y: 71, priority: "estavel" },
        { id: "vol_1", label: "VOL (5)", accept: ["VOL"], x: 50, y: 58, priority: "estavel" },
        { id: "mc_e", label: "MC (E)", accept: ["MC", "VOL", "MEI"], x: 31, y: 44, priority: "atencao" },
        { id: "mc_d", label: "MC (D)", accept: ["MC", "VOL", "MEI"], x: 69, y: 44, priority: "estavel" },
        { id: "pe", label: "PE", accept: ["SA"], x: 18, y: 24, priority: "estavel" },
        { id: "ca", label: "CA", accept: ["CA"], x: 50, y: 16, priority: "estavel" },
        { id: "pd", label: "PD", accept: ["SA"], x: 82, y: 24, priority: "estavel" }
      ]
    },
    "3-4-2-1": {
      label: "3-4-2-1 (Controle & Mata-Mata)",
      desc: "Linha de 3 para jogos grandes de Sul-Americana e Copa do Brasil: construção com superioridade numérica, alas liberados e dois meias-atacantes próximos a Calleri.",
      slots: [
        { id: "gol", label: "GOL", accept: ["GOL"], x: 50, y: 89, priority: "estavel" },
        { id: "zag_e", label: "ZAG (E)", accept: ["ZAG"], x: 26, y: 74, priority: "estavel" },
        { id: "zag_c", label: "ZAG (C)", accept: ["ZAG"], x: 50, y: 76, priority: "atencao" },
        { id: "zag_d", label: "ZAG (D)", accept: ["ZAG"], x: 74, y: 74, priority: "atencao" },
        { id: "ae", label: "AE", accept: ["AE"], x: 11, y: 50, priority: "estavel" },
        { id: "ad", label: "AD", accept: ["AD"], x: 89, y: 50, priority: "estavel" },
        { id: "vol_1", label: "VOL (5)", accept: ["VOL"], x: 38, y: 54, priority: "estavel" },
        { id: "vol_2", label: "VOL (8)", accept: ["VOL", "MC"], x: 62, y: 54, priority: "estavel" },
        { id: "mei_e", label: "MEI (E)", accept: ["MEI", "SA"], x: 34, y: 31, priority: "critica" },
        { id: "mei_d", label: "MEI (D)", accept: ["MEI", "SA"], x: 66, y: 31, priority: "estavel" },
        { id: "ca", label: "CA", accept: ["CA"], x: 50, y: 15, priority: "estavel" }
      ]
    }
  },
  scoutingStaff: [
    {
      id: "sc-coord",
      name: "Eduardo Barros",
      role: "Coordenador do CIFUT (Barra Funda)",
      region: "Estratégia & Compliance FIDC",
      focus: "Validação de encaixe em posse/pressão e respeito rigoroso aos covenants de folha.",
      badge: "Direção"
    },
    {
      id: "sc-data",
      name: "Mariana Vasconcelos",
      role: "Analista de Dados & Vídeo",
      region: "Séries A/B e América do Sul",
      focus: "Passes progressivos, PPDA (pressão pós-perda), xG/90 e eficiência em 1x1 ofensivo.",
      badge: "Dados"
    },
    {
      id: "sc-br",
      name: "Ricardo Fonseca",
      role: "Olheiro Brasil (Séries A & B)",
      region: "Mercado Nacional & Estaduais",
      focus: "Destaques acessíveis da Série A/B (ex: Patrick do Novorizontino) e oportunidades de empréstimo.",
      badge: "Brasil"
    },
    {
      id: "sc-merco",
      name: "Hernán Salgado",
      role: "Olheiro Mercosul",
      region: "ARG, URU, PAR, COL, EQU",
      focus: "Talentos sub-24 prontos para MorumBIS com forte potencial de revenda em Euro.",
      badge: "Mercosul"
    },
    {
      id: "sc-cotia",
      name: "Lucas Andrade",
      role: "Coordenador de Transição Made in Cotia",
      region: "CFA Laudo Natel (Sub-17 / Sub-20)",
      focus: "Promoção sustentável de joias da base para reduzir folha e gerar receitas de venda.",
      badge: "Cotia"
    }
  ]
};
