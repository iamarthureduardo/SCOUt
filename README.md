# Equipe SCOUT — São Paulo FC 2027 (FIDC & Austeridade)

Painel profissional de scouting, análise tática e governança financeira criado sob medida para a sua carreira com o **São Paulo Futebol Clube em 2027 no PES 2021 + Gogosz Ultimate**.

Totalmente adaptado ao momento real do clube na transição 2026→2027: gestão eleita **Marcelo Portugal Gouvêa**, executivo **Cícero Souza**, dívida total acima de **R$ 1,054 bilhão**, **covenants do FIDC** e foco em **Made in Cotia**.

---

## Como abrir

### Modo Offline (rápido, sem instalar nada)
Dê **duplo clique** no arquivo `index.html`. Todas as 5 abas e os 48 alvos reais pré-carregados funcionam offline.

### Modo Online com Scout IA + Transfermarkt (Node.js + Gemini API Grátis)
Para consultar **qualquer jogador do mundo**, puxar **elencos reais do Transfermarkt** e receber automaticamente **Dossiê + DNA Tricolor + Parecer do Comitê FIDC**:

1. **Instale o Node.js LTS (18+)** em [nodejs.org](https://nodejs.org) (zero `npm install`).
2. **Gere uma chave gratuita** da Gemini API: [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
3. Na pasta `Equipe SCOUT`, copie `.env.example` para `.env` e preencha:
   ```env
   GEMINI_API_KEY=sua_chave_aqui
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_USE_SEARCH=false
   TRANSFERMARKT_API_URL=https://transfermarkt-api.fly.dev
   PORT=3000
   ```
4. Rode `node server.js` (ou `npm run local`) e abra **http://localhost:3000**.

### Publicar na Vercel (Online 24h)
1. Suba os arquivos para o GitHub (`.env` está no `.gitignore`).
2. Importe em [vercel.com/new](https://vercel.com/new) com **Framework Preset: Other**.
3. Configure as variáveis de ambiente na Vercel:
   - `GEMINI_API_KEY` = sua chave do Google AI Studio
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GEMINI_USE_SEARCH` = `false`
   - `TRANSFERMARKT_API_URL` = `https://transfermarkt-api.fly.dev` *(opcional — já é o padrão)*
4. Faça o deploy. *(Na Vercel, como o filesystem é somente-leitura, os jogadores pesquisados ficam salvos no `localStorage` do navegador — use **Exportar / Importar** para backup.)*

---

## Os 5 Módulos do Sistema

1. **Radar de Mercado (`Brasil + Mercosul`) + Scout IA + Explorador Transfermarkt**
   - **48 jogadores reais** calibrados para **Posse Organizada & Intensidade** (`4-2-3-1` / `4-3-3` / `3-4-2-1`), incluindo o alvo real **Patrick (Novorizontino)**, **Marcos Paulo**, **Rômulo**, **Alex Luna**, **Bruno Zapelli**, **Lautaro Di Lollo**, **Chrystian Barletta**, **Santiago Montiel** e benchmarks como **Kevin Lomónaco**, **Caio Alexandre** e **Rodrigo Garro**.
   - **Scout IA**: busca qualquer jogador do mundo combinando **Transfermarkt API + TheSportsDB/Wikipedia + Gemini API** e emite o parecer do FIDC na hora.
   - **Explorador Transfermarkt**: puxa o elenco inteiro de qualquer clube (atalhos: Novorizontino, Juventude, Bahia, Athletico-PR, Bragantino, Boca Juniors, Racing Club, Independiente, Peñarol, Nacional), com filtros por **Posição**, **Idade**, **Valor de Mercado** e **Fim de Contrato**.

2. **Comparador Lado a Lado**
   - Compara até **3 atletas** nos 4 pilares do DNA Tricolor (*Construção & Passe*, *Pressão Pós-Perda*, *Transição & 1x1* e *Duelos & Físico*), além de custo e salário.

3. **Elenco 2027 & Shadow Team**
   - **28 atletas reais do São Paulo FC 2027** (titulares, retornos de empréstimo e crias **Made in Cotia** como Pablo Maia, Ryan Francisco, Igão, Igor Felisberto, Patryck Lanza, Felipe Negrucci, Pedro Ferreira e Felipe Preis).
   - Campo tático interativo alternando entre **`4-2-3-1`**, **`4-3-3`** e **`3-4-2-1`**.
   - Edição completa do elenco e registro de saídas/vendas que atualizam folha e caixa automaticamente.

4. **Comitê FIDC & Simulador de Proposta**
   - Governança de **Marcelo Portugal Gouvêa**, **Cícero Souza** e **Comitê de Crédito FIDC (OutField/Galapagos)**:
     - Receita projetada 2027: **R$ 720M** | Dívida total 2026: **R$ 1,054B** | Déficit futebol 2026: **~R$ 100M**.
     - Caixa líquido inicial de compras: **R$ 25M** (editável).
     - Teto da folha mensal: **R$ 14,0M/mês**.
     - Teto individual padrão: **R$ 650 mil/mês** (máx. **3 exceções** até **R$ 900 mil/mês**, inicialmente ocupadas por Wendell, Lucas Moura e Calleri).
     - Limite de **2 anos** de contrato para atletas com **31+ anos**.

5. **Central de Pedidos de Scout (CIFUT Barra Funda)**
   - Staff interno com olheiro dedicado à transição **Made in Cotia** + 3 pedidos abertos (ZAG destro, MEI 10 e Extremo sub-25).
   - Botão **🤖 Pesquisar 5 Nomes (IA)** e **Copiar Briefing p/ Chat**.

---

## Alternador de Moeda (`R$` / `€`)
No topo direito, alterne instantaneamente entre **Reais (R$)** e **Euro (€)** (câmbio padrão `1 € = R$ 6,10`, editável na aba **Comitê FIDC**).
