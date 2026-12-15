# PlantBox

E-commerce acadêmico de plantas desenvolvido para a disciplina *Técnicas de Programação I — Angular*.

- **Frontend (`frontend/`)**: Angular 21 (standalone components, signals, CSS customizado responsivo, `@angular/ssr`, Vitest)
- **Backend (`backend/`)**: Node.js + Express 5 + TypeScript (`tsx`)
- **Banco de dados (`database/`)**: PostgreSQL (**Neon** serverless com connection pooling)
- **Deploy**: **Vercel** (API serverless e frontend Angular publicados em projetos separados)

## Pré-requisitos

- **Node.js LTS** (com `npm`)
- **Banco PostgreSQL**: uma instância no **Neon** (endpoint pooled) ou PostgreSQL local com os scripts [`database/schema.sql`](database/schema.sql) e [`database/seed.sql`](database/seed.sql) executados.

## Instalação e Configuração Local

### 1. Preparar o banco de dados

Execute os scripts SQL na ordem abaixo no seu banco PostgreSQL (console SQL do Neon ou `psql` local):

1. [`database/schema.sql`](database/schema.sql) — cria as tabelas `usuarios`, `produtos`, `pedidos`, `itens_pedido` e seus índices.
2. [`database/seed.sql`](database/seed.sql) — insere os 6 produtos iniciais do catálogo (pode ser executado novamente sem duplicar registros).

> Para acessar a tela `/admin`, crie uma conta pela tela `/login` (ou `POST /api/auth/cadastro`) e promova o usuário para administrador no banco:
> ```sql
> UPDATE usuarios SET role = 'admin' WHERE email = 'seu-email@exemplo.com';
> ```

### 2. Configurar variáveis de ambiente do backend

Copie o arquivo modelo [`backend/.env.example`](backend/.env.example) para `backend/.env` e preencha os valores do seu ambiente (o arquivo `.env` é ignorado pelo Git e nunca deve ser versionado):

```powershell
Copy-Item backend\.env.example backend\.env
```

Variáveis esperadas em `backend/.env`:
- `PORT` — porta local da API (padrão `3000`)
- `DATABASE_URL` — URL de conexão PostgreSQL (use `sslmode=verify-full` para Neon pooled ou `sslmode=disable` para banco local)
- `JWT_SECRET` — segredo qualquer definido por você para assinar os tokens JWT localmente

### 3. Instalar dependências

```powershell
# Backend
cd backend
npm install

# Frontend (em outro terminal ou voltando para a raiz)
cd ..\frontend
npm install
```

## Execução Local

Abra dois terminais na raiz do repositório:

```powershell
# Terminal 1 — API (porta 3000)
cd backend
npm run dev
```

Verifique se a API e o banco responderam corretamente:
- `http://localhost:3000/api/health` → `{ "ok": true }`
- `http://localhost:3000/api/health/db` → `{ "ok": true, "banco": "conectado", "agora": "..." }`

```powershell
# Terminal 2 — Frontend Angular (porta 4200)
cd frontend
npm start
```

Acesse `http://localhost:4200`. Em desenvolvimento (`npm start`), o Angular substitui automaticamente `environment.ts` por `environment.development.ts` via `fileReplacements`, apontando as requisições para `http://localhost:3000/api`.

## Testes

```powershell
# Testes do backend (Node test runner + tsx, com mocks de banco)
cd backend
npm test

# Testes do frontend (Angular + Vitest)
cd frontend
npm test
```

## Build de Produção

```powershell
# Backend (compila TypeScript para backend/dist/)
cd backend
npm run build

# Frontend (usa environment.ts apontando para a API na Vercel e gera build SSR/CSR)
cd frontend
npm run build
```

No frontend, a estratégia de renderização em `frontend/src/app/app.routes.server.ts` pré-renderiza apenas rotas estáticas (`/sobre`) e mantém em CSR (`RenderMode.Client`) as rotas dinâmicas ou dependentes de sessão/`localStorage` (`produtos/:id`, `carrinho`, `login`, `admin`, `pedidos`).

## As 5 Telas da Aplicação

| Tela | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| **Login / Cadastro** | `/login` | Público | Formulários de entrar e criar conta; armazena o token JWT e redireciona para `/produtos`. |
| **Produtos** | `/produtos` | Público | Catálogo em cards com imagem, nome, preço em `R$`, estoque atual e botão *Adicionar ao carrinho* (também há detalhes em `/produtos/:id`). |
| **Carrinho** | `/carrinho` | Público (checkout autenticado) | Lista de itens com ajuste de quantidade limitado ao estoque, subtotal, remoção e finalização de pedido via `POST /api/pedidos`. |
| **Meus Pedidos** | `/pedidos` | Autenticado (`autenticadoGuard`) | Histórico de compras do usuário logado (`GET /api/pedidos/meus`), do mais recente ao mais antigo, com itens, valores da venda e status `FINALIZADO`. |
| **Admin** | `/admin` | Administrador (`adminGuard`) | CRUD completo de produtos (criar, editar, excluir e ajustar estoque) acessível pelo rodapé quando autenticado como admin e conectado aos endpoints protegidos da API. |

> A aplicação também inclui a página inicial (`/`), a página institucional pré-renderizada (`/sobre`) e os modais informativos **Guia de cuidados** e **Sobre nós** (`ModalInformativo`), acessíveis pelo cabeçalho e pelo rodapé sem sair da página atual.

## Estrutura e Documentação Adicional

- [`docs/README.md`](docs/README.md) — índice geral da documentação técnica e didática do projeto
- [`docs/04-banco-de-dados.md`](docs/04-banco-de-dados.md) — diagrama ER, relacionamentos e regras do banco de dados
- [`docs/06-guia-de-arguicao.md`](docs/06-guia-de-arguicao.md) — guia único de preparação do grupo para a arguição (3 níveis)
- [`docs/07-simulacao-de-bugs.md`](docs/07-simulacao-de-bugs.md) — 10 exercícios práticos de simulação e diagnóstico de bugs
- [`database/schema.sql`](database/schema.sql) e [`database/seed.sql`](database/seed.sql) — schema e carga inicial do catálogo
- [`backend/.env.example`](backend/.env.example) — modelo de variáveis de ambiente da API
- [`.agents/context/api-and-db.md`](.agents/context/api-and-db.md) — contrato completo dos endpoints REST, status codes e ambientes
