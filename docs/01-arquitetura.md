# 01 — Arquitetura da PlantBox

A **PlantBox** é um e-commerce acadêmico de plantas desenvolvido em três camadas desacopladas: um frontend SPA/SSR em **Angular 21**, uma API REST em **Node.js + Express 5 + TypeScript** e um banco de dados relacional **PostgreSQL (Neon)**.

---

## Visão geral da arquitetura

```mermaid
flowchart LR
    U["Navegador do usuário<br/>(Angular 21 + localStorage)"]
    API["API REST<br/>(Node.js + Express 5 + TS)"]
    DB[("PostgreSQL (Neon)<br/>Connection Pooling")]

    U -- "HTTPS / JSON<br/>(Bearer JWT nas rotas protegidas)" --> API
    API -- "SQL parametrizado (pg Pool)<br/>Transações com FOR UPDATE" --> DB
```

### Divisão de responsabilidades

| Camada | Pasta | Responsabilidade principal |
| :--- | :--- | :--- |
| **Frontend** | [`frontend/`](../frontend) | Vitrine de plantas, carrinho local no navegador, formulários de login/cadastro, histórico de pedidos e painel administrativo. |
| **Backend** | [`backend/`](../backend) | Autenticação (bcrypt + JWT), validação de regras de negócio, controle de estoque/preços em transações SQL e exposição dos endpoints `/api/*`. |
| **Banco de dados** | [`database/`](../database) | Schema relacional (`usuarios`, `produtos`, `pedidos`, `itens_pedido`), restrições de integridade e carga inicial do catálogo. |

---

## Deploy separado na Vercel

Frontend e backend são publicados em **dois projetos independentes na Vercel**, conectados ao mesmo banco PostgreSQL no **Neon**:

1. **Frontend (`frontend/`)**:
   - Configurado em [`frontend/vercel.json`](../frontend/vercel.json).
   - Publica a saída estática de `dist/plantbox-store/browser`.
   - Usa uma regra de *rewrite* (`/(.*)` → `/index.csr.html`) para que qualquer rota acessada diretamente (como `/produtos/3`, `/carrinho` ou `/pedidos`) carregue a aplicação Angular e deixe o roteador do cliente resolver a tela.
   - Em produção (`npm run build`), aponta para `https://plantbox-api.vercel.app/api`.

2. **Backend (`backend/`)**:
   - O arquivo [`backend/src/server.ts`](../backend/src/server.ts) exporta `app` como *default export* para rodar como **Serverless Function** na Vercel.
   - O `app.listen(...)` só é executado fora da Vercel e fora de testes (`!process.env.VERCEL && process.env.NODE_ENV !== 'test'`).
   - Em [`backend/src/db.ts`](../backend/src/db.ts), quando `process.env.VERCEL` está definido, o pool do `pg` é registrado via `attachDatabasePool(pool)` (`@vercel/functions/db-connections`) para encerrar conexões ociosas antes da suspensão da função.

3. **Banco de dados (Neon)**:
   - Usa o endpoint *pooled* do Neon com `sslmode=verify-full` na `DATABASE_URL` e `enableChannelBinding: true` no driver `pg`.
   - Cada instância da API mantém um pool pequeno (`max: 5`, `idleTimeoutMillis: 5000`, `connectionTimeoutMillis: 5000`) para economizar conexões no plano serverless.

---

## Estrutura real de pastas

### Frontend (`frontend/`)

```text
frontend/
├── public/
│   └── Imagens/
│       ├── marca.svg                  # Ícone da marca (favicon e cabeçalho)
│       └── produtos/                  # Ilustrações SVG locais (samambaia, suculenta, jiboia,
│                                      # orquidea, cacto, espada, juniperu e fallback planta.svg)
├── src/
│   ├── environments/
│   │   ├── environment.ts             # Produção -> https://plantbox-api.vercel.app/api
│   │   └── environment.development.ts # Local    -> http://localhost:3000/api
│   ├── idioma.ts                      # Registro global do locale pt-BR (app + Vitest)
│   ├── index.html                     # Documento raiz (lang="pt-BR", favicon marca.svg)
│   ├── main.ts                        # Bootstrap no navegador
│   ├── main.server.ts                 # Bootstrap no servidor SSR
│   ├── server.ts                      # Servidor Express do @angular/ssr
│   ├── styles.css                     # Tokens visuais V3, tipografia e classes utilitárias
│   └── app/
│       ├── app.ts / .html / .css      # Componente raiz (Header, RouterOutlet, Footer, Modal)
│       ├── app.config.ts              # Providers globais (HttpClient, Router, Hydration, idioma)
│       ├── app.config.server.ts       # Merge com provideServerRendering(withRoutes(serverRoutes))
│       ├── app.routes.ts              # Rotas da aplicação e guards
│       ├── app.routes.server.ts       # Estratégia SSR/CSR por rota
│       ├── core/
│       │   ├── config/api.ts          # Exporta API_URL a partir de environment.apiUrl
│       │   ├── footer/                # Rodapé (link Admin visível só para administradores)
│       │   ├── guards/auth.guard.ts   # autenticadoGuard e adminGuard
│       │   ├── header/                # Cabeçalho, badge do carrinho e menu mobile
│       │   ├── interceptors/          # authInterceptor (anexa JWT e trata 401)
│       │   └── services/auth/         # AuthService (sessão em signals + localStorage)
│       ├── model/
│       │   ├── produto.ts             # Interfaces Produto e DadosProduto
│       │   └── item-pedido.ts         # Interface ItemPedido (usada no carrinho)
│       ├── shared/
│       │   ├── imagem-produto/        # Componente de imagem com fallback para SVG local
│       │   └── modal-informativo/     # Modal <dialog> nativo (Guia de cuidados / Sobre nós)
│       └── features/
│           ├── admin/                 # Painel administrativo (CRUD de produtos)
│           ├── carrinho/
│           │   ├── carrinho/          # Tela /carrinho (revisão + checkout)
│           │   └── services/          # CarrinhoService (signal/computed/effect)
│           ├── home/                  # Tela inicial / (renderiza ListaProdutos)
│           ├── login/login/           # Tela /login (Entrar + Criar conta)
│           ├── pedidos/
│           │   ├── pedidos.*          # Tela /pedidos (histórico do usuário)
│           │   └── services/          # PedidoService (POST /pedidos e GET /pedidos/meus)
│           ├── produtos/
│           │   ├── card-produto/      # Card individual da vitrine
│           │   ├── lista-produtos/    # Hero V3 + grade do catálogo
│           │   ├── produto-detalhe/   # Tela /produtos/:id
│           │   └── services/          # ProdutoService unificado (vitrine + admin)
│           └── sobre/                 # Página institucional /sobre
└── vercel.json                        # Rewrite para SPA/CSR na Vercel
```

### Backend (`backend/`)

```text
backend/
├── src/
│   ├── server.ts                      # Express 5, CORS, JSON, rotas, tratador global de erros
│   ├── db.ts                          # Pool PostgreSQL (pg) + integração serverless Vercel
│   ├── valores.ts                     # Limites do PostgreSQL (MAX_INT4, MAX_CENTAVOS) e validadores
│   ├── middlewares/
│   │   └── auth.ts                    # autenticar (JWT) e somenteAdmin (role admin)
│   └── routes/
│       ├── auth.routes.ts             # POST /api/auth/cadastro e POST /api/auth/login
│       ├── produtos.routes.ts         # GET/POST/PUT/DELETE /api/produtos
│       ├── pedidos.routes.ts          # Compra, histórico e gestão de pedidos
│       └── usuarios.routes.ts         # Listagem e alteração de perfil
├── tests/
│   └── api.test.ts                    # Testes automatizados da API (node:test + tsx)
└── .env.example                       # Modelo de variáveis locais (PORT, DATABASE_URL, JWT_SECRET)
```

### Banco de dados (`database/`)

```text
database/
├── schema.sql                         # Criação das 4 tabelas, CHECKs, FKs e 3 índices
├── migrations/                        # Atualização do status em bancos existentes
└── seed.sql                           # Carga idempotente dos 6 produtos iniciais
```

---

## Estratégia de renderização (SSR vs. CSR)

O projeto usa `@angular/ssr`, mas configura explicitamente em [`frontend/src/app/app.routes.server.ts`](../frontend/src/app/app.routes.server.ts) o que deve ser pré-renderizado e o que deve renderizar apenas no cliente (**CSR**):

| Rota | Modo (`RenderMode`) | Motivo |
| :--- | :--- | :--- |
| `/sobre` | `RenderMode.Prerender` | Conteúdo institucional totalmente estático. |
| `/produtos/:id` | `RenderMode.Client` | Rota parametrizada cujo produto vem da API em tempo real. |
| `/carrinho` | `RenderMode.Client` | Depende do `localStorage` e da conferência ao vivo de estoque/preço. |
| `/login` | `RenderMode.Client` | Depende da sessão local e query params (`?expirada=1`, `?retorno=carrinho`). |
| `/admin` | `RenderMode.Client` | Rota protegida por `adminGuard`, depende do JWT no `localStorage`. |
| `/pedidos` | `RenderMode.Client` | Rota protegida por `autenticadoGuard`, depende do JWT no `localStorage`. |
| `**` (inclui `/` e `/produtos`) | `RenderMode.Client` | Garante catálogo sempre com preço e estoque ao vivo da API sem congelar dados no build. |

---

## Ambientes no Angular (`environment.ts` vs. `environment.development.ts`)

Todos os serviços HTTP e o `authInterceptor` importam a constante `API_URL` de [`frontend/src/app/core/config/api.ts`](../frontend/src/app/core/config/api.ts), que lê `environment.apiUrl`.

| Comando | Arquivo ativo | `production` | `apiUrl` |
| :--- | :--- | :--- | :--- |
| `npm run build` | [`environment.ts`](../frontend/src/environments/environment.ts) | `true` | `https://plantbox-api.vercel.app/api` |
| `npm start` | [`environment.development.ts`](../frontend/src/environments/environment.development.ts) | `false` | `http://localhost:3000/api` |

A troca em desenvolvimento acontece automaticamente pela regra `fileReplacements` da configuração `development` em [`frontend/angular.json`](../frontend/angular.json). Assim, nenhum serviço precisa checar manualmente se está em localhost ou em produção.
