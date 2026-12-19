/* =====================================================================
   EQUIPE SCOUT — ELENCO REAL NOVORIZONTINO 2027 (EDITÁVEL NO DASHBOARD)
   Base real do título da Série B 2026 + reforços anunciados para 2027.
   Salários são estimativas realistas de mercado compatíveis com a SAF.
   ===================================================================== */
window.SCOUT_DB = window.SCOUT_DB || {};

window.SCOUT_DB.squad = [
  // GOLEIROS (3)
  {
    id: "sq-jordi",
    name: "Jordi",
    pos: "GOL",
    secondaryPos: "",
    age: 33,
    heightCm: 192,
    foot: "Destro",
    salaryBRL: 145000,
    contractEnd: "2028-12",
    roleStatus: "Titular",
    tacticalFit: 86,
    notes: "Pilar defensivo da campanha campeã da Série B 2026. Segurança sob as traves e liderança no vestiário."
  },
  {
    id: "sq-cesar",
    name: "César Augusto",
    pos: "GOL",
    secondaryPos: "",
    age: 31,
    heightCm: 195,
    foot: "Destro",
    salaryBRL: 75000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 74,
    notes: "Reserva imediato confiável com boa envergadura para bola aérea."
  },
  {
    id: "sq-scapin",
    name: "João Scapin",
    pos: "GOL",
    secondaryPos: "",
    age: 22,
    heightCm: 190,
    foot: "Destro",
    salaryBRL: 28000,
    contractEnd: "2028-12",
    roleStatus: "Base",
    tacticalFit: 68,
    notes: "Terceiro goleiro oriundo da base; opção de desenvolvimento no CT Gino de Biasi."
  },

  // ZAGUEIROS (5)
  {
    id: "sq-brock",
    name: "Eduardo Brock",
    pos: "ZAG",
    secondaryPos: "AE",
    age: 35,
    heightCm: 186,
    foot: "Canhoto",
    salaryBRL: 155000,
    contractEnd: "2027-12",
    roleStatus: "Titular",
    tacticalFit: 83,
    notes: "Experiente, canhoto e líder da linha defensiva. Exige reposição jovem para rodar jogos de alta intensidade."
  },
  {
    id: "sq-patrick",
    name: "Patrick",
    pos: "ZAG",
    secondaryPos: "",
    age: 27,
    heightCm: 189,
    foot: "Destro",
    salaryBRL: 115000,
    contractEnd: "2028-12",
    roleStatus: "Titular",
    tacticalFit: 82,
    notes: "Regular na Série B 2026, firme na bola aérea e nos duelos físicos dentro da área."
  },
  {
    id: "sq-lucas-ribeiro",
    name: "Lucas Ribeiro",
    pos: "ZAG",
    secondaryPos: "",
    age: 27,
    heightCm: 190,
    foot: "Destro",
    salaryBRL: 140000,
    contractEnd: "2028-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 81,
    notes: "Reforço vindo do Goiás (ex-Vitória, Hoffenheim e Inter). Boa saída limpa e presença física para linha de 3."
  },
  {
    id: "sq-jefferson-maciel",
    name: "Jefferson Maciel",
    pos: "ZAG",
    secondaryPos: "",
    age: 24,
    heightCm: 188,
    foot: "Destro",
    salaryBRL: 85000,
    contractEnd: "2028-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 78,
    notes: "Contratado em definitivo até 2028 (ex-Avaí/Botafogo/Ceará). Perfil SAF com margem de evolução e revenda."
  },
  {
    id: "sq-gabriel-bahia",
    name: "Gabriel Bahia",
    pos: "ZAG",
    secondaryPos: "",
    age: 28,
    heightCm: 187,
    foot: "Destro",
    salaryBRL: 75000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 75,
    notes: "Composição confiável para dar profundidade em linha de 3 zagueiros durante a maratona de 2027."
  },

  // ALAS / LATERAIS DIREITOS (1 — CARÊNCIA CRÍTICA)
  {
    id: "sq-madson",
    name: "Madson",
    pos: "AD",
    secondaryPos: "",
    age: 34,
    heightCm: 182,
    foot: "Destro",
    salaryBRL: 135000,
    contractEnd: "2027-12",
    roleStatus: "Titular",
    tacticalFit: 79,
    notes: "Renovado após o acesso, forte no jogo aéreo e bola parada. ALERTA: único lateral/ala-direito após saída de Jhilmar Lora."
  },

  // ALAS / LATERAIS ESQUERDOS (2)
  {
    id: "sq-marcelo-hermes",
    name: "Marcelo Hermes",
    pos: "AE",
    secondaryPos: "MEI",
    age: 31,
    heightCm: 175,
    foot: "Canhoto",
    salaryBRL: 135000,
    contractEnd: "2028-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 84,
    notes: "Reforço ex-Criciúma (ex-Grêmio/Cruzeiro/Benfica). Excelente bola parada, cruzamento e fôlego para ala esquerda."
  },
  {
    id: "sq-sander",
    name: "Sander",
    pos: "AE",
    secondaryPos: "",
    age: 36,
    heightCm: 179,
    foot: "Canhoto",
    salaryBRL: 110000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 78,
    notes: "Renovado pela entrega tática e intensidade defensiva. Bom reserva para fechar corredor fora de casa."
  },

  // VOLANTES (4)
  {
    id: "sq-oyama",
    name: "Luís Oyama",
    pos: "VOL",
    secondaryPos: "MC",
    age: 29,
    heightCm: 173,
    foot: "Destro",
    salaryBRL: 150000,
    contractEnd: "2028-12",
    roleStatus: "Titular",
    tacticalFit: 86,
    notes: "Motor do meio-campo campeão. Forte desarme, posicionamento e primeiro passe na transição rápida."
  },
  {
    id: "sq-leo-naldi",
    name: "Léo Naldi",
    pos: "VOL",
    secondaryPos: "MC",
    age: 25,
    heightCm: 185,
    foot: "Destro",
    salaryBRL: 120000,
    contractEnd: "2029-12",
    roleStatus: "Titular",
    tacticalFit: 84,
    notes: "Comprado em definitivo junto ao Vitória. Porte físico, bola aérea e chegada de trás no 3-5-2."
  },
  {
    id: "sq-juninho",
    name: "Juninho",
    pos: "VOL",
    secondaryPos: "MC",
    age: 30,
    heightCm: 176,
    foot: "Destro",
    salaryBRL: 105000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 80,
    notes: "Peça-chave e autor do gol do título contra o Criciúma. Entrega tática e experiência em jogos decisivos."
  },
  {
    id: "sq-miguel-contiero",
    name: "Miguel Contiero",
    pos: "VOL",
    secondaryPos: "",
    age: 21,
    heightCm: 182,
    foot: "Destro",
    salaryBRL: 25000,
    contractEnd: "2028-12",
    roleStatus: "Base",
    tacticalFit: 70,
    notes: "Jovem promessa da base para compor elenco e ganhar minutos no Paulistão."
  },

  // MEIAS / MEIO-CAMPISTAS (4)
  {
    id: "sq-romulo",
    name: "Rômulo",
    pos: "MEI",
    secondaryPos: "MC",
    age: 25,
    heightCm: 175,
    foot: "Destro",
    salaryBRL: 175000,
    contractEnd: "2027-12",
    roleStatus: "Titular",
    tacticalFit: 90,
    notes: "Principal articulador e líder de assistências do time em 2026 (ex-Palmeiras). Acelerador ideal de contra-ataques."
  },
  {
    id: "sq-bianqui",
    name: "Matheus Bianqui",
    pos: "MC",
    secondaryPos: "MEI",
    age: 28,
    heightCm: 179,
    foot: "Destro",
    salaryBRL: 120000,
    contractEnd: "2028-12",
    roleStatus: "Rotação",
    tacticalFit: 81,
    notes: "Box-to-box equilibrado; ajuda na recomposição das duas linhas de 4 e chega bem na entrada da área."
  },
  {
    id: "sq-diego-galo",
    name: "Diego Galo",
    pos: "MEI",
    secondaryPos: "SA",
    age: 22,
    heightCm: 174,
    foot: "Canhoto",
    salaryBRL: 50000,
    contractEnd: "2028-12",
    roleStatus: "Base",
    tacticalFit: 74,
    notes: "Jovem canhoto de drible curto e boa leitura entre linhas; opção de segundo tempo."
  },
  {
    id: "sq-tavinho",
    name: "Tavinho",
    pos: "MC",
    secondaryPos: "MEI",
    age: 24,
    heightCm: 177,
    foot: "Destro",
    salaryBRL: 65000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 75,
    notes: "Opção versátil de intensidade no meio-campo para fechar placares na etapa final."
  },

  // ATACANTES / CENTROAVANTES (5)
  {
    id: "sq-robson",
    name: "Robson",
    pos: "SA",
    secondaryPos: "CA",
    age: 35,
    heightCm: 179,
    foot: "Destro",
    salaryBRL: 185000,
    contractEnd: "2027-12",
    roleStatus: "Titular",
    tacticalFit: 88,
    notes: "Vice-artilheiro da Série B 2026 com 17 gols. Referência técnica de transição e experiência na elite (única exceção salarial atual)."
  },
  {
    id: "sq-perotti",
    name: "Pedro Perotti",
    pos: "CA",
    secondaryPos: "",
    age: 29,
    heightCm: 186,
    foot: "Destro",
    salaryBRL: 155000,
    contractEnd: "2028-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 86,
    notes: "Reforço vindo de grande Série B (15 gols em 2026). Atacante de área, pivô e forte presença aérea."
  },
  {
    id: "sq-carlos-eduardo",
    name: "Carlos Eduardo",
    pos: "SA",
    secondaryPos: "",
    age: 30,
    heightCm: 174,
    foot: "Destro",
    salaryBRL: 145000,
    contractEnd: "2028-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 82,
    notes: "Ex-Mirassol/Palmeiras/Athletico-PR. Ponta/segundo atacante veloz, excelente para atacar espaço no 5-4-1 e 4-4-2."
  },
  {
    id: "sq-ronald-barcellos",
    name: "Ronald Barcellos",
    pos: "CA",
    secondaryPos: "SA",
    age: 24,
    heightCm: 182,
    foot: "Destro",
    salaryBRL: 85000,
    contractEnd: "2029-12",
    roleStatus: "Reforço 2027",
    tacticalFit: 79,
    notes: "Comprado em definitivo junto ao Maringá. Atacante móvel, agressivo na pressão e com potencial de valorização."
  },
  {
    id: "sq-diego-mathias",
    name: "Diego Mathias",
    pos: "SA",
    secondaryPos: "MEI",
    age: 26,
    heightCm: 176,
    foot: "Canhoto",
    salaryBRL: 65000,
    contractEnd: "2027-12",
    roleStatus: "Rotação",
    tacticalFit: 73,
    notes: "Alternativa para amplitude pelo lado esquerdo no 4-4-2 ou 5-4-1."
  }
];

window.SCOUT_DB.recentDepartures = [
  { name: "Jhilmar Lora", pos: "AD", reason: "Fim de contrato / Retorno (abriu carência crítica na ala direita)" },
  { name: "Ariel Alvariño", pos: "ZAG/VOL", reason: "Fim de vínculo na reformulação de elenco" },
  { name: "Nicolas Careca", pos: "CA", reason: "Saída ao término de 2026" },
  { name: "Hélio Borges", pos: "SA", reason: "Não renovação após fim do ciclo" },
  { name: "Carlão", pos: "CA", reason: "Fim de contrato" },
  { name: "Titi Ortiz", pos: "MEI", reason: "Saída na reestruturação de folha" },
  { name: "Vinícius Paiva", pos: "SA", reason: "Fim de empréstimo / saída" }
];
