# 🌿 PlantBox

Uma loja virtual completa de plantas ornamentais construída com **Angular 21**, **Express 5**, **TypeScript** e **PostgreSQL (Neon)**.

A **PlantBox** foi desenvolvida em grupo para a disciplina *Técnicas de Programação I — Angular*. Mais do que uma vitrine, o projeto entrega um e-commerce funcional de ponta a ponta: catálogo responsivo, carrinho persistido no navegador, autenticação com JWT, checkout com controle transacional de estoque e painel administrativo para gestão de produtos, pedidos e usuários.

## 🌐 Acesso Online

O frontend e a API estão publicados na **Vercel** em projetos separados, conectados ao banco PostgreSQL no **Neon**:

- 🌱 **Loja (Frontend):** [https://plantbox-store.vercel.app](https://plantbox-store.vercel.app)
- ⚙️ **API REST (Backend):** [https://plantbox-api.vercel.app/api](https://plantbox-api.vercel.app/api)
- 💚 **Verificação rápida da API:** [`/api/health`](https://plantbox-api.vercel.app/api/health) (servidor) · [`/api/health/db`](https://plantbox-api.vercel.app/api/health/db) (banco Neon)

### 🔑 Acesso Administrativo (Avaliação)

Para acessar o painel administrativo (`/admin`) diretamente na versão publicada:

- **E-mail:** `admin@admin.com`
- **Senha:** `admin`

## 🚀 Funcionalidades

- ✅ **Catálogo e detalhes (`/produtos`, `/produtos/:id`):** cards com imagem, preço em `R$` e estoque real; itens sem estoque somem automaticamente da vitrine.
- ✅ **Carrinho persistente (`/carrinho`):** salvo no `localStorage`, com limite de quantidade respeitando o estoque disponível.
- ✅ **Autenticação JWT (`/login`):** cadastro e login com hash de senha (`bcryptjs`), rotas protegidas por guards (`autenticadoGuard` / `adminGuard`) e interceptor HTTP para envio automático do token.
- ✅ **Checkout seguro:** criação de pedidos em transação SQL (`SELECT ... FOR UPDATE`), validando o preço em centavos e a quantidade em estoque com baixa atômica para evitar vendas concorrentes acima do disponível.
- ✅ **Meus Pedidos (`/pedidos`):** histórico de compras do usuário logado com itens, valores da venda e status atualizado.
- ✅ **Painel Admin (`/admin`)** — gestão de produtos e estoque, promoção e rebaixamento de usuários e acompanhamento de pedidos. O fluxo é `PENDENTE` → `ENVIADO` → `ENTREGUE`. Cancelar um pedido pendente devolve os itens ao estoque.

## ☁️ Arquitetura & Deploy Serverless

A aplicação roda em três camadas desacopladas (**Angular 21 ↔ Express 5 ↔ PostgreSQL**), usando uma arquitetura moderna de deploy **serverless**:

- **Backend Serverless na Vercel:** em vez de manter um servidor ligado 24h, a API Express (`backend/src/server.ts`) roda sob demanda como *Serverless Function*. Quando várias pessoas acessam ao mesmo tempo, a Vercel sobe **múltiplas instâncias paralelas** da API automaticamente e as encerra quando ficam ociosas.
- **Neon + Connection Pooling:** em um banco tradicional, várias instâncias serverless abrindo conexões diretas podem esgotar rapidamente o limite do PostgreSQL. Por isso, usamos o endpoint **pooled** do **Neon** (que reaproveita conexões entre instâncias) combinado a um pool enxuto no driver `pg` (`max: 5`) e ao `attachDatabasePool` (`backend/src/db.ts`), que fecha conexões ociosas antes de cada função ser suspensa.
- **Vantagens práticas:** escalabilidade automática em picos de acesso, zero desperdício em períodos ociosos, baixa latência e proteção contra esgotamento de conexões no banco.

> O diagrama completo, a modelagem ER e os fluxos ponta a ponta estão em [`docs/01-arquitetura.md`](docs/01-arquitetura.md) e [`docs/04-banco-de-dados.md`](docs/04-banco-de-dados.md).

## 🛠️ Tecnologias

- **Frontend:** Angular 21 (*standalone components*, `signals`, `@angular/ssr`), TypeScript, CSS customizado e Vitest.
- **Backend:** Node.js, Express 5, TypeScript (`tsx`), `bcryptjs`, `jsonwebtoken` e Node Test Runner.
- **Banco e Infra:** PostgreSQL serverless no **Neon** (`pg` com connection pooling) e deploy separado na **Vercel**.

## 🧱 Estrutura do Projeto

```text
plantbox-store/
├── backend/       # API REST (Express 5 + TypeScript + testes)
├── frontend/      # Aplicação Angular 21 (core, shared, features)
├── database/      # schema.sql, seed.sql e migrations/
└── docs/          # Arquitetura, diagrama ER, contratos e guias de estudo
```

## ▶️ Como Rodar Localmente

**Pré-requisitos:** Node.js LTS (`npm`) e um banco PostgreSQL (**Neon** ou local).

### 1. Clonar e configurar o banco

```powershell
git clone https://github.com/ericsousa/plantbox-store.git
cd plantbox-store
```

Para um banco novo, execute [`database/schema.sql`](database/schema.sql) e depois [`database/seed.sql`](database/seed.sql) no seu PostgreSQL (console SQL do Neon ou `psql` local).

Para atualizar um banco existente, aplique a [migração de pedidos](database/migrations/001_pedidos_status.sql) imediatamente antes de publicar a nova API nesse ambiente. Ela preserva pedidos antigos como `FINALIZADO` e faz as novas compras nascerem como `PENDENTE`.

> **Primeiro administrador:** cadastre uma conta em `/login` e execute no banco:
> ```sql
> UPDATE usuarios SET role = 'admin' WHERE email = 'seu-email@exemplo.com';
> ```
> Em **Admin → Usuários**, administradores podem alterar o perfil de outras contas. A promoção exige novo login. O rebaixamento bloqueia a próxima requisição administrativa mesmo com o token anterior.

### 2. Configurar variáveis do backend

```powershell
Copy-Item backend\.env.example backend\.env
```

Preencha `PORT` (padrão `3000`), `DATABASE_URL` (`sslmode=verify-full` no Neon *pooled* ou `sslmode=disable` local) e `JWT_SECRET` (nunca versione o `.env`).

### 3. Instalar dependências e iniciar

```powershell
# Terminal 1 — API (http://localhost:3000)
cd backend
npm install
npm run dev
```

```powershell
# Terminal 2 — Frontend Angular (http://localhost:4200)
cd frontend
npm install
npm start
```

> Em desenvolvimento (`npm start`), o Angular aponta automaticamente para `http://localhost:3000/api` (`environment.development.ts`). No build de produção (`npm run build`), usa a API publicada na Vercel (`environment.ts`).

### 4. Testes e Build

```powershell
# Backend
cd backend  ; npm test ; npm run build

# Frontend
cd ../frontend ; npm test -- --watch=false ; npm run build
```

## 📚 Documentação Adicional

- [`docs/README.md`](docs/README.md) — índice geral da documentação técnica e didática
- [`docs/01-arquitetura.md`](docs/01-arquitetura.md) — arquitetura, deploy na Vercel e estratégia SSR/CSR
- [`docs/03-backend-api.md`](docs/03-backend-api.md) — contrato completo dos endpoints REST, validações e status codes
- [`docs/04-banco-de-dados.md`](docs/04-banco-de-dados.md) — diagrama ER, chaves e regras transacionais
- [`docs/06-guia-de-arguicao.md`](docs/06-guia-de-arguicao.md) e [`docs/07-simulacao-de-bugs.md`](docs/07-simulacao-de-bugs.md) — preparação para a apresentação
