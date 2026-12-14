/* ==========================================================================
   PlantBox Docs — Módulo 1: Visão Geral, Arquitetura e Guia Rápido ("Colinha")
   ========================================================================== */
(function () {
  const DOCS = window.PLANTBOX_DOCS;

  DOCS.groups.push(
    { id: 'comecando', title: 'Começando' },
    { id: 'frontend', title: 'Front-end: Conceitos Angular' },
    { id: 'fe-arquivos', title: 'Front-end: Arquivo por Arquivo' },
    { id: 'backend', title: 'Back-end: Express 5' },
    { id: 'database', title: 'Banco de Dados: PostgreSQL' }
  );

  DOCS.pages.push(
    /* ----------------------------------------------------------------------
       PÁGINA 1: VISÃO GERAL & ARQUITETURA
       ---------------------------------------------------------------------- */
    {
      id: 'visao-geral',
      group: 'comecando',
      shortTitle: 'Visão Geral & Arquitetura',
      title: 'Visão Geral & Arquitetura da PlantBox',
      tag: 'Início',
      readTime: '4 min de leitura',
      keywords: 'arquitetura monorepo angular express postgresql neon vercel como rodar estrutura pastas',
      lead: 'Entenda em poucos minutos como o front-end Angular 21, a API Express 5 e o banco PostgreSQL (Neon) se conectam para formar o e-commerce completo da PlantBox.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li>A PlantBox é dividida em <strong>3 camadas independentes</strong> no mesmo repositório: <code>frontend/</code> (Angular 21), <code>backend/</code> (Express 5 + TS) e <code>database/</code> (scripts SQL do PostgreSQL no Neon).</li>
            <li>O front-end <strong>nunca acessa o banco diretamente</strong>: toda conversa passa por requisições HTTP JSON (<code>HttpClient</code>) para <code>/api/*</code>.</li>
            <li>O <strong>carrinho vive no navegador</strong> (Signals + <code>localStorage</code>) e só vai para o banco quando o usuário clica em <strong>Finalizar compra</strong> (<code>POST /api/pedidos</code>).</li>
            <li>Autenticação usa <strong>JWT</strong> (crachá digital enviado no header <code>Authorization: Bearer &lt;token&gt;</code>) — anexado automaticamente pelo <code>authInterceptor</code>.</li>
          </ul>
        </div>

        <h2>Arquitetura Ponta a Ponta</h2>
        <p>Como cada integrante do grupo construiu uma parte com auxílio de IA, este diagrama amarra o sistema inteiro de uma ponta à outra:</p>

        <div class="diagram-card">
          <svg class="diagram-svg" viewBox="0 0 780 260" width="780" height="260" role="img" aria-label="Diagrama da arquitetura da PlantBox">
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
              </marker>
            </defs>

            <!-- Frontend box -->
            <rect x="14" y="24" width="230" height="212" rx="12" fill="rgba(16,185,129,0.08)" stroke="#10b981" stroke-width="1.6"/>
            <text x="129" y="50" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">FRONT-END (Angular 21)</text>
            <text x="129" y="68" text-anchor="middle" font-size="11" fill="#64748b">Vercel / localhost:4200</text>

            <rect x="30" y="82" width="198" height="36" rx="7" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="129" y="104" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">Telas (Standalone + Signals)</text>

            <rect x="30" y="128" width="198" height="36" rx="7" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="129" y="150" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">Services + Guards + localStorage</text>

            <rect x="30" y="174" width="198" height="44" rx="7" fill="rgba(2,132,199,0.1)" stroke="#0284c7"/>
            <text x="129" y="193" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0284c7">HttpClient + authInterceptor</text>
            <text x="129" y="209" text-anchor="middle" font-size="10" fill="#64748b">Anexa Bearer JWT automaticamente</text>

            <!-- Arrow Front -> Back -->
            <line x1="244" y1="130" x2="296" y2="130" stroke="#10b981" stroke-width="2" marker-end="url(#arrow)" marker-start="url(#arrow)"/>
            <text x="270" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="#10b981">HTTP</text>
            <text x="270" y="148" text-anchor="middle" font-size="10" fill="#64748b">JSON / JWT</text>

            <!-- Backend box -->
            <rect x="298" y="24" width="234" height="212" rx="12" fill="rgba(2,132,199,0.07)" stroke="#0284c7" stroke-width="1.6"/>
            <text x="415" y="50" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">BACK-END (Express 5 + TS)</text>
            <text x="415" y="68" text-anchor="middle" font-size="11" fill="#64748b">Vercel Serverless / localhost:3000</text>

            <rect x="314" y="82" width="202" height="36" rx="7" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="415" y="104" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">cors() + express.json()</text>

            <rect x="314" y="128" width="202" height="36" rx="7" fill="rgba(217,119,6,0.1)" stroke="#d97706"/>
            <text x="415" y="150" text-anchor="middle" font-size="11.5" font-weight="700" fill="#d97706">Middlewares: autenticar / admin</text>

            <rect x="314" y="174" width="202" height="44" rx="7" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="415" y="193" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">Rotas: /auth · /produtos · /pedidos</text>
            <text x="415" y="209" text-anchor="middle" font-size="10" fill="#64748b">Pool pg (queries $1, transações)</text>

            <!-- Arrow Back -> DB -->
            <line x1="532" y1="130" x2="584" y2="130" stroke="#10b981" stroke-width="2" marker-end="url(#arrow)" marker-start="url(#arrow)"/>
            <text x="558" y="116" text-anchor="middle" font-size="10.5" font-weight="700" fill="#10b981">SQL</text>
            <text x="558" y="148" text-anchor="middle" font-size="10" fill="#64748b">SSL Pool</text>

            <!-- DB box -->
            <rect x="586" y="24" width="180" height="212" rx="12" fill="rgba(124,58,237,0.07)" stroke="#7c3aed" stroke-width="1.6"/>
            <text x="676" y="50" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">POSTGRESQL (Neon)</text>
            <text x="676" y="68" text-anchor="middle" font-size="11" fill="#64748b">4 tabelas relacionais</text>

            <rect x="602" y="84" width="148" height="28" rx="6" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="676" y="102" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">usuarios</text>

            <rect x="602" y="120" width="148" height="28" rx="6" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="676" y="138" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">produtos</text>

            <rect x="602" y="156" width="148" height="28" rx="6" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="676" y="174" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">pedidos</text>

            <rect x="602" y="192" width="148" height="28" rx="6" fill="var(--bg)" stroke="var(--border-strong)"/>
            <text x="676" y="210" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">itens_pedido</text>
          </svg>
          <p class="diagram-caption">Fluxo completo: o Angular conversa com o Express via HTTP/JSON; o Express valida JWT/permissões e executa SQL no PostgreSQL Neon.</p>
        </div>

        <h2>As 5 Telas Principais do Sistema</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tela</th>
                <th>Rota Angular</th>
                <th>Quem acessa</th>
                <th>O que faz na prática</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Produtos</strong></td>
                <td><code>/produtos</code> (e <code>/</code>)</td>
                <td>Público</td>
                <td>Lista plantas vindas de <code>GET /api/produtos</code> com preço em R$, estoque e botão <em>Adicionar ao Carrinho</em>.</td>
              </tr>
              <tr>
                <td><strong>Login / Cadastro</strong></td>
                <td><code>/login</code></td>
                <td>Público</td>
                <td>Autentica ou cria conta (<code>/api/auth/login</code> ou <code>/cadastro</code>), salva JWT no <code>localStorage</code> e vai para <code>/produtos</code>.</td>
              </tr>
              <tr>
                <td><strong>Carrinho</strong></td>
                <td><code>/carrinho</code></td>
                <td>Público (checkout exige login)</td>
                <td>Ajusta quantidades (limitadas ao estoque), calcula total via <code>computed()</code> e finaliza via <code>POST /api/pedidos</code>.</td>
              </tr>
              <tr>
                <td><strong>Meus Pedidos</strong></td>
                <td><code>/pedidos</code></td>
                <td>Logado (<code>autenticadoGuard</code>)</td>
                <td>Exibe histórico do cliente (<code>GET /api/pedidos/meus</code>) com data, itens, preços da época da venda e status <code>FINALIZADO</code>.</td>
              </tr>
              <tr>
                <td><strong>Admin</strong></td>
                <td><code>/admin</code></td>
                <td>Admin (<code>adminGuard</code>)</td>
                <td>CRUD completo de produtos (criar, editar, ajustar estoque e excluir) com bloqueio se o produto já tiver sido vendido.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>Mapa de Pastas do Repositório</h2>
        <p>Para nunca mais se perder procurando onde cada responsabilidade mora:</p>
        <div class="tree-box">plantbox-store/
├── database/
│   ├── schema.sql               <span class="tree-comment"># Criação das 4 tabelas, FKs, CHECKs e índices</span>
│   └── seed.sql                 <span class="tree-comment"># 6 plantas iniciais do catálogo</span>
├── backend/
│   └── src/
│       ├── server.ts            <span class="tree-comment"># Entrada Express (cors, json, rotas, erro global)</span>
│       ├── db.ts                <span class="tree-comment"># Pool de conexões pg para Neon/Vercel</span>
│       ├── middlewares/auth.ts  <span class="tree-comment"># Porteiros JWT: autenticar() e somenteAdmin()</span>
│       └── routes/
│           ├── auth.routes.ts     <span class="tree-comment"># POST /api/auth/cadastro e /login</span>
│           ├── produtos.routes.ts <span class="tree-comment"># GET público + POST/PUT/DELETE só admin</span>
│           └── pedidos.routes.ts  <span class="tree-comment"># POST /api/pedidos (transação) e GET /meus</span>
└── frontend/
    └── src/
        ├── environments/        <span class="tree-comment"># apiUrl local (localhost:3000) vs prod (Vercel)</span>
        └── app/
            ├── app.config.ts    <span class="tree-comment"># Providers globais: Router, HttpClient, Interceptor, pt-BR</span>
            ├── app.routes.ts    <span class="tree-comment"># Mapa de rotas + Guards</span>
            ├── core/            <span class="tree-comment"># Header, Footer, AuthService, Guards, Interceptor, Logger</span>
            ├── features/        <span class="tree-comment"># Telas: home, produtos, carrinho, login, pedidos, admin</span>
            ├── model/           <span class="tree-comment"># Interfaces Produto (com ProdutoMapper) e ItemPedido</span>
            └── shared/          <span class="tree-comment"># Pipes (DescontoPipe, Truncar) e controles reutilizáveis</span></div>

        <div class="deep-only">
          <h2>Como Rodar o Projeto Localmente</h2>
          <p>Você precisa de dois terminais abertos (um para a API na porta <code>3000</code> e outro para o Angular na porta <code>4200</code>):</p>
          <pre><code data-lang="powershell" data-file="Terminal 1 — Backend (porta 3000)">cd backend
Copy-Item .env.example .env   # Preencha DATABASE_URL e JWT_SECRET
npm install
npm run dev                   # Testa em http://localhost:3000/api/health/db</code></pre>
          <pre><code data-lang="powershell" data-file="Terminal 2 — Frontend Angular (porta 4200)">cd frontend
npm install
npm start                     # Abre http://localhost:4200 (aponta para localhost:3000/api)</code></pre>

          <div class="callout info">
            <p class="callout-title">💡 Troca automática de ambiente (Local vs Vercel)</p>
            <p>Em desenvolvimento (<code>npm start</code>), o <code>angular.json</code> usa <code>fileReplacements</code> para trocar <code>environment.ts</code> por <code>environment.development.ts</code>, mudando <code>API_URL</code> de <code>https://plantbox-api.vercel.app/api</code> para <code>http://localhost:3000/api</code> sem editar código.</p>
          </div>
        </div>

        <h2>Por onde estudar agora?</h2>
        <div class="card-grid">
          <a class="info-card clickable" href="#angular-signals">
            <span class="card-badge">Front-end</span>
            <h4>Signals na Prática →</h4>
            <p>O conceito central do Angular moderno: <code>signal</code>, <code>computed</code>, <code>effect</code>, <code>input</code> e <code>toSignal</code> com código real.</p>
          </a>
          <a class="info-card clickable" href="#angular-fluxo-dados">
            <span class="card-badge blue">Fluxo completo</span>
            <h4>Fluxo de Dados & Services →</h4>
            <p>Acompanhe passo a passo o caminho de um clique na tela até o banco de dados e de volta.</p>
          </a>
          <a class="info-card clickable" href="#backend-rotas">
            <span class="card-badge amber">Back-end</span>
            <h4>API REST & Transação →</h4>
            <p>Entenda os endpoints, o bloqueio <code>FOR UPDATE</code> e o cálculo em centavos do checkout.</p>
          </a>
          <a class="info-card clickable" href="#guia-rapido">
            <span class="card-badge purple">Revisão</span>
            <h4>Colinha de Estudo Rápido →</h4>
            <p>Glossário, mapa de perguntas frequentes e resumo de 1 página para o grupo alinhar tudo rápido.</p>
          </a>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA 2: ÍNDICE ARQUIVO POR ARQUIVO
       ---------------------------------------------------------------------- */
    {
      id: 'mapa-arquivos',
      group: 'comecando',
      shortTitle: 'Índice Arquivo por Arquivo',
      title: 'Mapa Completo: O Que Cada Arquivo Faz',
      tag: '38 arq.',
      readTime: 'Referência rápida',
      keywords: 'indice mapa arquivos todos os arquivos onde fica cada arquivo catalogo login carrinho pedidos admin backend database',
      lead: 'Lista completa de todos os arquivos de código da PlantBox (Front-end, Back-end e Banco), com o papel de cada um e link direto para a página que explica o código inteiro.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Como usar este índice</p>
          <ul>
            <li>Use os filtros abaixo para isolar rapidamente uma camada (ex.: só <strong>Features</strong> ou só <strong>Back-end</strong>).</li>
            <li>Clique no link da coluna <strong>Ver explicação</strong> para ler o <strong>código inteiro daquele arquivo</strong> comentado bloco por bloco.</li>
          </ul>
        </div>

        <div class="filter-bar" data-filter-group="fileMapTable">
          <button type="button" class="filter-chip active" data-filter="all">Todos os arquivos</button>
          <button type="button" class="filter-chip" data-filter="fe-core">Front-end: Bootstrap, Core &amp; Shared</button>
          <button type="button" class="filter-chip" data-filter="fe-feat">Front-end: Telas (Features)</button>
          <button type="button" class="filter-chip" data-filter="be">Back-end (Express 5)</button>
          <button type="button" class="filter-chip" data-filter="db">Banco de Dados (SQL)</button>
        </div>

        <div class="table-wrap">
          <table id="fileMapTable">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Papel no sistema</th>
                <th>Ver explicação</th>
              </tr>
            </thead>
            <tbody>
              <!-- FRONTEND BOOTSTRAP & CORE -->
              <tr data-cat="fe-core">
                <td><code>frontend/src/index.html</code></td>
                <td>HTML raiz servido ao navegador; contém <code>&lt;app-root&gt;</code> e fontes Material/Roboto.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/main.ts</code></td>
                <td>Inicializa o Angular no navegador ligando <code>App</code> + <code>appConfig</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/main.server.ts</code> / <code>server.ts</code></td>
                <td>Inicialização do servidor Express/SSR do Angular (<code>AngularNodeAppEngine</code>).</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/environments/environment*.ts</code></td>
                <td>Define <code>apiUrl</code> de produção (Vercel) e desenvolvimento (<code>localhost:3000</code>).</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/app.config.ts</code></td>
                <td>Registra providers globais: Router, HttpClient, <code>authInterceptor</code>, Hydration e <code>pt-BR</code>.</td>
                <td><a href="#angular-rotas-ssr">Rotas &amp; SSR →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/app.routes.ts</code></td>
                <td>Mapeia URLs (<code>/produtos</code>, <code>/carrinho</code>, <code>/pedidos</code>, <code>/admin</code>) aos componentes e guards.</td>
                <td><a href="#angular-rotas-ssr">Rotas &amp; SSR →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/app.routes.server.ts</code></td>
                <td>Define <code>RenderMode.Prerender</code> para <code>/sobre</code> e <code>RenderMode.Client</code> para telas dinâmicas.</td>
                <td><a href="#angular-rotas-ssr">Rotas &amp; SSR →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/app.ts</code> / <code>app.html</code></td>
                <td>Casca global da aplicação: <code>&lt;app-header&gt;</code> + <code>&lt;router-outlet&gt;</code> + <code>&lt;app-footer&gt;</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/config/api.ts</code></td>
                <td>Exporta a constante <code>API_URL</code> usada por todos os serviços HTTP.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/header/header.ts</code> (.html)</td>
                <td>Barra superior: mostra badge reativo do carrinho e alterna links conforme <code>auth.logado()</code> e <code>auth.ehAdmin()</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/footer/footer.ts</code> (.html)</td>
                <td>Rodapé fixo exibido em todas as telas da loja.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/services/logger/logger.service.ts</code></td>
                <td>Wrapper centralizado de logs (<code>info</code>, <code>warn</code>, <code>error</code>) injetado no <code>ProdutoService</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/services/auth/auth.service.ts</code></td>
                <td>Gerencia sessão (JWT + <code>Usuario</code> em Signals e <code>localStorage</code>), login, cadastro e logout.</td>
                <td><a href="#fe-auth">Login &amp; Sessão →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/interceptors/auth.interceptor.ts</code></td>
                <td>Anexa <code>Authorization: Bearer</code> nas chamadas da API e desloga automaticamente em erro <code>401</code>.</td>
                <td><a href="#fe-auth">Login &amp; Sessão →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/core/guards/auth.guard.ts</code></td>
                <td>Exporta <code>autenticadoGuard</code> (para <code>/pedidos</code>) e <code>adminGuard</code> (para <code>/admin</code>).</td>
                <td><a href="#fe-auth">Login &amp; Sessão →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/model/produto.ts</code> &amp; <code>item-pedido.ts</code></td>
                <td>Contratos TypeScript (<code>Produto</code>, <code>ItemPedido</code>) e adaptador <code>ProdutoMapper</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>
              <tr data-cat="fe-core">
                <td><code>frontend/src/app/shared/pipes/*</code> &amp; <code>quantidade-controle/*</code></td>
                <td>Pipes <code>Truncar</code> e <code>DescontoPipe</code> + componente de contador com <code>model()</code>.</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>

              <!-- FRONTEND FEATURES -->
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/home/home.ts</code> (.html)</td>
                <td>Página inicial (<code>/</code>); renderiza diretamente <code>&lt;app-lista-produtos&gt;</code>.</td>
                <td><a href="#fe-catalogo">Catálogo &amp; Detalhe →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/produtos/services/produto.service.ts</code></td>
                <td>Consome <code>GET /api/produtos</code> e <code>GET /api/produtos/:id</code>, convertendo via <code>ProdutoMapper</code>.</td>
                <td><a href="#fe-catalogo">Catálogo &amp; Detalhe →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/produtos/lista-produtos/*</code></td>
                <td>Tela do catálogo: usa <code>toSignal()</code>, trata loading/erro/vazio e renderiza a grade de cards.</td>
                <td><a href="#fe-catalogo">Catálogo &amp; Detalhe →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/produto/card-produto/*</code></td>
                <td>Card individual de cada planta com preço <code>BRL</code>, estoque e botão <em>Adicionar ao Carrinho</em>.</td>
                <td><a href="#fe-catalogo">Catálogo &amp; Detalhe →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/produtos/produto-detalhe/*</code></td>
                <td>Tela <code>/produtos/:id</code>: lê parâmetro da URL com <code>switchMap</code> + <code>takeUntilDestroyed</code>.</td>
                <td><a href="#fe-catalogo">Catálogo &amp; Detalhe →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/login/login/login.ts</code> (.html)</td>
                <td>Tela dupla <em>Entrar</em> + <em>Criar Conta</em> com validação de formulário <code>ngForm</code>.</td>
                <td><a href="#fe-auth">Login &amp; Sessão →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/carrinho/services/carrinho.service.ts</code></td>
                <td>Estado global do carrinho com <code>signal</code>, <code>computed</code>, <code>effect</code> (<code>localStorage</code>) e limite de estoque.</td>
                <td><a href="#fe-carrinho">Carrinho &amp; Checkout →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/carrinho/carrinho/*</code></td>
                <td>Tela <code>/carrinho</code>: edita quantidades, exibe total e envia compra via <code>POST /api/pedidos</code>.</td>
                <td><a href="#fe-carrinho">Carrinho &amp; Checkout →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/pedidos/services/pedido.service.ts</code></td>
                <td>Serviço HTTP de <code>POST /api/pedidos</code> e <code>GET /api/pedidos/meus</code> + DTOs TypeScript.</td>
                <td><a href="#fe-pedidos">Meus Pedidos →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/pedidos/pedidos.ts</code> (.html)</td>
                <td>Tela <code>/pedidos</code>: histórico de compras, banner pós-checkout e <code>effect()</code> para troca de conta.</td>
                <td><a href="#fe-pedidos">Meus Pedidos →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/admin/admin-produto.service.ts</code></td>
                <td>Serviço CRUD exclusivo do Admin (<code>listar</code>, <code>criar</code>, <code>atualizar</code>, <code>excluir</code>).</td>
                <td><a href="#fe-admin">Painel Admin →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/admin/admin.ts</code> (.html)</td>
                <td>Tela <code>/admin</code>: formulário criar/editar, tabela de produtos, confirmação inline e tratamento de erro 409.</td>
                <td><a href="#fe-admin">Painel Admin →</a></td>
              </tr>
              <tr data-cat="fe-feat">
                <td><code>frontend/src/app/features/sobre/sobre.ts</code> (.html)</td>
                <td>Página institucional estática (pré-renderizada no build SSR).</td>
                <td><a href="#fe-bootstrap-core">Bootstrap &amp; Core →</a></td>
              </tr>

              <!-- BACKEND -->
              <tr data-cat="be">
                <td><code>backend/src/server.ts</code></td>
                <td>Cria o app Express, ativa <code>cors</code>/<code>json</code>, monta rotas, trata erros globais e exporta p/ Vercel.</td>
                <td><a href="#backend-arquitetura">Express &amp; Segurança →</a></td>
              </tr>
              <tr data-cat="be">
                <td><code>backend/src/db.ts</code></td>
                <td>Configura o <code>Pool</code> do PostgreSQL (<code>pg</code>) + integração <code>attachDatabasePool</code> na Vercel.</td>
                <td><a href="#backend-arquitetura">Express &amp; Segurança →</a></td>
              </tr>
              <tr data-cat="be">
                <td><code>backend/src/middlewares/auth.ts</code></td>
                <td>Middlewares <code>autenticar</code> (valida Bearer JWT → <code>401</code>) e <code>somenteAdmin</code> (→ <code>403</code>).</td>
                <td><a href="#backend-arquitetura">Express &amp; Segurança →</a></td>
              </tr>
              <tr data-cat="be">
                <td><code>backend/src/routes/auth.routes.ts</code></td>
                <td>Endpoints <code>POST /api/auth/cadastro</code> e <code>POST /api/auth/login</code> com <code>bcryptjs</code> e JWT.</td>
                <td><a href="#backend-rotas">Rotas da API →</a></td>
              </tr>
              <tr data-cat="be">
                <td><code>backend/src/routes/produtos.routes.ts</code></td>
                <td>CRUD completo de <code>/api/produtos</code> (<code>GET</code> público; <code>POST/PUT/DELETE</code> só admin; trata erro <code>23503</code>).</td>
                <td><a href="#backend-rotas">Rotas da API →</a></td>
              </tr>
              <tr data-cat="be">
                <td><code>backend/src/routes/pedidos.routes.ts</code></td>
                <td>Transação ACID <code>POST /api/pedidos</code> (<code>FOR UPDATE</code> + centavos) e <code>GET /api/pedidos/meus</code> (<code>json_agg</code>).</td>
                <td><a href="#backend-rotas">Rotas da API →</a></td>
              </tr>

              <!-- DATABASE -->
              <tr data-cat="db">
                <td><code>database/schema.sql</code></td>
                <td>DDL das 4 tabelas (<code>usuarios</code>, <code>produtos</code>, <code>pedidos</code>, <code>itens_pedido</code>), constraints e índices.</td>
                <td><a href="#banco-de-dados">Banco de Dados →</a></td>
              </tr>
              <tr data-cat="db">
                <td><code>database/seed.sql</code></td>
                <td>Insere as 6 plantas iniciais do catálogo de forma idempotente (<code>WHERE NOT EXISTS</code>).</td>
                <td><a href="#banco-de-dados">Banco de Dados →</a></td>
              </tr>
            </tbody>
          </table>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA 3: GUIA RÁPIDO ("COLINHA" PARA O GRUPO)
       ---------------------------------------------------------------------- */
    {
      id: 'guia-rapido',
      group: 'comecando',
      shortTitle: 'Colinha de Estudo Rápido',
      title: 'Guia Rápido ("Colinha") para os 4 Alunos',
      tag: 'Resumo',
      readTime: '3 min de leitura',
      keywords: 'resumo colinha glossario revisao apresentacao perguntas frequentes termos',
      lead: 'Uma página condensada para revisar todo o funcionamento da PlantBox antes de apresentar, dar manutenção ou responder perguntas técnicas.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Dica de uso</p>
          <ul>
            <li>Clique em <strong>⚡ Modo Rápido</strong> no topo direito para navegar por toda a documentação vendo apenas resumos, diagramas e tabelas.</li>
            <li>Aperte <code>Ctrl + K</code> (ou <code>/</code>) a qualquer momento para pular direto para um conceito como <code>computed</code>, <code>adminGuard</code> ou <code>FOR UPDATE</code>.</li>
          </ul>
        </div>

        <h2>Glossário Essencial (O que significa cada termo no nosso código)</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Termo</th>
                <th>Camada</th>
                <th>Explicação em 1 frase</th>
                <th>Onde aparece na PlantBox</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>signal()</code></td>
                <td>Angular</td>
                <td>Caixinha reativa de estado: quando muda via <code>.set()</code> ou <code>.update()</code>, o HTML atualiza sozinho.</td>
                <td><code>CarrinhoService</code>, <code>AuthService</code>, <code>Admin</code>, <code>Pedidos</code></td>
              </tr>
              <tr>
                <td><code>computed()</code></td>
                <td>Angular</td>
                <td>Valor calculado automaticamente a partir de outros signals (nunca editado na mão).</td>
                <td><code>qtdItens</code>, <code>valorTotal</code>, <code>logado</code>, <code>ehAdmin</code></td>
              </tr>
              <tr>
                <td><code>effect()</code></td>
                <td>Angular</td>
                <td>Função que roda sozinha toda vez que um signal lido dentro dela muda (para efeitos colaterais).</td>
                <td>Salvar carrinho no <code>localStorage</code>; recarregar pedidos ao trocar usuário</td>
              </tr>
              <tr>
                <td><code>toSignal()</code></td>
                <td>Angular</td>
                <td>Converte um <code>Observable</code> (RxJS/HTTP) em um Signal pronto para usar no template.</td>
                <td><code>ListaProdutos</code> (converte <code>produtoService.listar()</code>)</td>
              </tr>
              <tr>
                <td><code>Standalone</code></td>
                <td>Angular</td>
                <td>Componente autocontido que declara seus próprios <code>imports: [...]</code> sem precisar de <code>NgModule</code>.</td>
                <td>Todos os componentes do projeto (padrão no Angular 21)</td>
              </tr>
              <tr>
                <td><code>Guard</code></td>
                <td>Angular</td>
                <td>Porteiro de rota no front-end: bloqueia acesso a <code>/pedidos</code> ou <code>/admin</code> se não tiver permissão.</td>
                <td><code>autenticadoGuard</code> e <code>adminGuard</code> em <code>auth.guard.ts</code></td>
              </tr>
              <tr>
                <td><code>Interceptor</code></td>
                <td>Angular</td>
                <td>Intercepta toda requisição <code>HttpClient</code> para anexar o JWT e fazer logout automático em erro <code>401</code>.</td>
                <td><code>authInterceptor</code> em <code>auth.interceptor.ts</code></td>
              </tr>
              <tr>
                <td><code>Middleware</code></td>
                <td>Express</td>
                <td>Porteiro de rota no back-end: valida o JWT real no servidor antes de executar a rota.</td>
                <td><code>autenticar</code> e <code>somenteAdmin</code> em <code>middlewares/auth.ts</code></td>
              </tr>
              <tr>
                <td><code>JWT</code></td>
                <td>Auth</td>
                <td>Token assinado pelo servidor (<code>id</code> + <code>isAdmin</code>, válido por 1 dia) que prova quem está logado.</td>
                <td>Gerado em <code>auth.routes.ts</code>, validado em <code>middlewares/auth.ts</code></td>
              </tr>
              <tr>
                <td><code>Transação SQL</code></td>
                <td>PostgreSQL</td>
                <td>Bloco "tudo ou nada" (<code>BEGIN</code> → <code>COMMIT</code>/<code>ROLLBACK</code>) para gravar pedido e baixar estoque juntos.</td>
                <td><code>POST /api/pedidos</code> em <code>pedidos.routes.ts</code></td>
              </tr>
              <tr>
                <td><code>SSR / CSR</code></td>
                <td>Angular</td>
                <td>SSR gera HTML no servidor; CSR renderiza no navegador (necessário quando usa <code>localStorage</code>).</td>
                <td><code>app.routes.server.ts</code> + checagem <code>isPlatformBrowser()</code></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>As 7 Perguntas Mais Prováveis numa Apresentação</h2>

        <details class="deep-dive" open>
          <summary>1. Por que proteger as rotas no front-end (Guard) E no back-end (Middleware)?</summary>
          <div class="deep-body">
            <p>O <strong>Guard</strong> no Angular (<code>adminGuard</code>) serve apenas para <strong>experiência de usuário</strong> (evitar abrir a tela <code>/admin</code> para quem não é admin). Como qualquer pessoa pode chamar a API via Postman/curl, a <strong>segurança real</strong> está nos middlewares <code>autenticar</code> e <code>somenteAdmin</code> no Express, que verificam a assinatura do JWT com <code>JWT_SECRET</code>.</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>2. Por que o carrinho não envia o preço dos produtos para a API na hora da compra?</summary>
          <div class="deep-body">
            <p>Por segurança! Se o front-end enviasse o preço, alguém poderia alterar o JSON no navegador para pagar R$ 0,01. Por isso o <code>Carrinho</code> envia <strong>apenas <code>produtoId</code> e <code>quantidade</code></strong>, e o back-end consulta o preço oficial direto no PostgreSQL dentro da transação.</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>3. O que impede duas pessoas de comprarem o último item em estoque ao mesmo tempo?</summary>
          <div class="deep-body">
            <p>Em <code>POST /api/pedidos</code>, a consulta usa <code>SELECT ... FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE</code> dentro de uma transação. O <code>FOR UPDATE</code> trava aquelas linhas no PostgreSQL até o <code>COMMIT</code> ou <code>ROLLBACK</code>, obrigando a segunda compra a esperar e enxergar o estoque já atualizado (retornando <code>409 Conflict</code> se acabou).</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>4. Por que o preço do produto no banco é salvo de novo na tabela <code>itens_pedido</code>?</summary>
          <div class="deep-body">
            <p>Para preservar o histórico (<code>preco_unitario</code>). Se o admin aumentar o preço da Samambaia de R$ 29,90 para R$ 39,90 amanhã, os pedidos antigos em <strong>Meus Pedidos</strong> continuam mostrando o valor real pago na data da compra.</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>5. Por que o Admin não consegue excluir um produto que já foi vendido?</summary>
          <div class="deep-body">
            <p>A tabela <code>itens_pedido</code> tem <code>REFERENCES produtos(id) ON DELETE RESTRICT</code>. Se tentar apagar, o PostgreSQL devolve o código de erro <code>23503</code>, o backend traduz para HTTP <code>409</code> e o painel <code>/admin</code> orienta o administrador a <strong>zerar o estoque</strong> em vez de excluir.</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>6. Quando o projeto usa Signals e quando usa RxJS (Observables)?</summary>
          <div class="deep-body">
            <p><strong>Signals</strong> guardam <em>estado síncrono na tela e nos serviços</em> (lista de itens no carrinho, total, usuário logado, flags de carregando/erro). <strong>RxJS Observables</strong> cuidam de <em>operações assíncronas</em> como chamadas HTTP (<code>HttpClient</code>) e mudanças de parâmetro de rota (<code>route.paramMap</code> com <code>switchMap</code>). Quando queremos trazer um Observable para o mundo dos Signals, usamos <code>toSignal()</code>.</p>
          </div>
        </details>

        <details class="deep-dive">
          <summary>7. Por que o código checa <code>isPlatformBrowser(PLATFORM_ID)</code> antes de usar <code>localStorage</code>?</summary>
          <div class="deep-body">
            <p>Porque o projeto tem suporte a <code>@angular/ssr</code> (Server-Side Rendering). No servidor Node.js não existe <code>window</code> nem <code>localStorage</code>. Checar <code>isPlatformBrowser()</code> evita que a aplicação quebre se algum código rodar no servidor.</p>
          </div>
        </details>
      `,
    }
  );
})();
