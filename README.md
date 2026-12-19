# Equipe SCOUT — Grêmio Novorizontino SAF 2027 (Série A)

Painel profissional de scouting e governança financeira criado sob medida para a sua carreira com o **Novorizontino em 2027 no PES 2021 + Gogosz Ultimate**.

Funciona **100% offline no navegador**, sem precisar instalar Node.js, Python ou qualquer servidor.

## Como abrir

### Modo Offline (rápido, sem instalar nada)
Dê **duplo clique** no arquivo `index.html`. Todas as 5 abas e os 48 alvos reais pré-carregados funcionam offline.

### Modo Online com Scout IA (Node.js + Gemini API Grátis)
Para consultar **qualquer jogador do mundo** e receber automaticamente **Dossiê + DNA Reativo + Veredito da SAF** (com busca real na web via Google Search Grounding):

1. **Instale o Node.js LTS (18+)** em [nodejs.org](https://nodejs.org) (não precisa rodar `npm install` — o servidor usa apenas módulos nativos do Node).
2. **Gere uma chave gratuita** da Gemini API no Google AI Studio: [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
3. Na pasta `Equipe SCOUT`, copie o arquivo `.env.example` para `.env` e cole sua chave em:
   ```env
   GEMINI_API_KEY=sua_chave_aqui
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_USE_SEARCH=false
   PORT=3000
   ```
   > `GEMINI_USE_SEARCH=false` é o padrão recomendado no plano gratuito porque o *Google Search Grounding* tem cota própria muito restrita e costuma retornar erro `429`. Mesmo com `false`, o servidor busca dados reais gratuitos em **TheSportsDB + Wikipedia** e usa a Gemini API (com fallback automático entre modelos) para gerar o dossiê completo e a avaliação da SAF. Se a cota do Gemini estourar (`429`), o sistema ainda devolve o dossiê montado a partir de TheSportsDB/Wikipedia para você testar na SAF.
4. Abra o terminal na pasta `Equipe SCOUT` e rode:
   ```bash
   node server.js
   ```
5. Acesse **http://localhost:3000** no navegador.
   - Todo jogador pesquisado (individualmente no **Radar de Mercado** ou em lote de 5 nomes na aba **Pedidos de Scout**) é salvo automaticamente em `data/scout_cache.json`.
   - Nas próximas consultas do mesmo jogador, o sistema lê direto do cache local para economizar sua cota gratuita — e você pode clicar em **↻ Reatualizar da API** quando quiser dados frescos.
   - O arquivo `.env` já está no `.gitignore` para proteger sua chave.

### Publicar na Vercel (Online 24h)
O projeto já está pronto para rodar na Vercel com **Static Frontend + Serverless Functions** (`api/`) sem nenhuma dependência npm.

#### Opção 1 — Via GitHub + Painel da Vercel (mais simples)
1. Crie um repositório no GitHub e suba os arquivos desta pasta (o `.env` está protegido pelo `.gitignore` e **não** será enviado).
2. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório.
3. Em **Framework Preset**, mantenha **Other** (sem build command).
4. Em **Environment Variables**, adicione:
   - `GEMINI_API_KEY` = sua chave do Google AI Studio
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GEMINI_USE_SEARCH` = `false`
   - `TRANSFERMARKT_API_URL` = `https://transfermarkt-api.fly.dev` *(opcional — já é o padrão)*
5. Clique em **Deploy**.

#### Opção 2 — Via Terminal (`npx vercel`)
1. No terminal dentro da pasta `Equipe SCOUT`, rode:
   ```bash
   npx vercel
   ```
2. Siga o assistente (faça login e confirme as opções padrão).
3. Adicione a chave nas variáveis de ambiente da Vercel:
   ```bash
   npx vercel env add GEMINI_API_KEY production
   npx vercel env add GEMINI_MODEL production
   npx vercel env add GEMINI_USE_SEARCH production
   ```
4. Publique em produção:
   ```bash
   npx vercel --prod
   ```

> **Nota:** na Vercel, como o servidor serverless não grava arquivos em disco, os jogadores consultados pela IA ficam salvos automaticamente no `localStorage` do seu navegador (use **Exportar / Importar** no topo para levar seu save para outro dispositivo).

> Tudo o que você editar (favoritos, contratações, vendas, novos alvos, salários, câmbio e briefings) fica salvo automaticamente no navegador (`localStorage`). Use os botões **Exportar** / **Importar** no topo para fazer backup em JSON quando quiser.

---

## Os 5 Módulos do Sistema

1. **Radar de Mercado (`Brasil + Mercosul`)**
   - Base inicial com **48 jogadores reais** filtrados pelo DNA Reativo (`3-5-2` / `5-4-1` / `4-4-2`) e pela cartilha financeira da SAF.
   - Filtros por posição, mercado (`Brasil` / `Mercosul`), modelo de negócio (`Livre`, `Pré-Contrato`, `Empréstimo`, `Compra`), parecer SAF, teto de taxa, teto salarial e ordenação.
   - Botão **★ Favoritos** e **+ Novo Alvo Manual** para cadastrar qualquer nome que você encontre jogando.
   - Clique em **Dossiê** para ver prós/contras, dica de uso no PES 2021 e **links reais clicáveis** (Transfermarkt, Sofascore, FBref e YouTube Highlights).

2. **Comparador Lado a Lado**
   - Compare até **3 atletas** simultaneamente em aderência tática, idade, altura, pé, custo, salário e os 4 pilares do DNA Reativo (*Duelos*, *Bola Aérea*, *Transição* e *Intensidade*).

3. **Elenco 2027 & Shadow Team**
   - Pré-carregado com o **elenco real atualizado para 2027** (base campeã da Série B 2026 + reforços reais como Lucas Ribeiro, Jefferson Maciel, Marcelo Hermes, Pedro Perotti, Carlos Eduardo e Ronald Barcellos).
   - Seletor tático entre **3-5-2**, **5-4-1** e **4-4-2** mostrando Titular, Reserva e alertas de carência (ex: Ala-Direito, após saída de Jhilmar Lora).
   - Edição completa do elenco e botão de **Saída/Venda** que recalcula folha e caixa em tempo real.

4. **Comitê da SAF & Simulador de Proposta**
   - Reflete a política real de **Genilson da Rocha Santos**, **Edgard Montemor** e da **Família Biasi**:
     - Receita projetada 2027: ~R$ 108M (com reserva para CT Gino de Biasi, estrutura e staff).
     - Caixa líquido inicial de transferências: **R$ 20M** (editável).
     - Teto da folha mensal: **R$ 3,8M/mês**.
     - Teto individual padrão: **R$ 180 mil/mês** (exceção até **R$ 250 mil/mês** para no máximo 3 atletas).
     - Trava para contratos acima de 2 anos em atletas com 31+ anos.
   - Receba parecer **APROVADO**, **CONTRAPROPOSTA** ou **VETADO** com falas da diretoria, sugestão de ajuste e botão para **efetivar a contratação direto no save**.

5. **Pedidos de Scout (Briefings)**
   - Apresenta sua equipe interna de olheiros e permite abrir novos pedidos específicos.
   - Clique em **Copiar Briefing p/ Chat** e cole aqui na conversa para eu pesquisar novos jogadores reais na web e atualizar sua base.

---

## Alternador de Moeda (`R$` / `€`)
No topo direito, alterne instantaneamente entre **Reais (R$)** e **Euro (€)** para bater direto com os valores da Master League no PES 2021. O câmbio (padrão `1 € = R$ 6,10`) pode ser ajustado na aba **Comitê da SAF**.

---

## Estrutura de Arquivos
- `index.html` — Página principal do dashboard
- `server.js` — Servidor local Node.js (zero dependências) + proxy seguro para Gemini API
- `.env.example` — Modelo de configuração da `GEMINI_API_KEY`
- `.gitignore` — Protege `.env` contra vazamento
- `css/styles.css` — Visual Dark Mode (Preto & Amarelo-Ouro do Novorizontino)
- `data/club.js` — Governança SAF, orçamento 2027, formações e staff de olheiros
- `data/squad.js` — Elenco real 2027 e saídas recentes de 2026
- `data/targets.js` — Base inicial de 48 alvos reais (Brasil + Mercosul)
- `data/scout_cache.json` — Base crescente em disco preenchida pelas consultas da Gemini API
- `data/briefings.js` — Pedidos iniciais de scout
- `js/financeEngine.js` — Motor financeiro e regras de aprovação da SAF
- `js/app.js` — Controlador interativo da aplicação
