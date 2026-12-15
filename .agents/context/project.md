# PlantBox — Visão Geral do Projeto

## Resumo

Loja virtual de plantas (**PlantBox**) desenvolvida em grupo de 5 pessoas para a disciplina *Técnicas de Programação I — Angular*.

- **Entrega final**: 16/12/2026 às 23:59 (`.zip` no Moodle, sem `node_modules`)
- **Freeze de código**: 15/12/2026 à noite
- **Apresentação**: 17/12/2026

## Arquitetura e Hospedagem

- **Banco de dados**: **Neon** (PostgreSQL serverless com connection pooling), estruturado por `database/schema.sql` e populado por `database/seed.sql`.
- **Backend (`backend/`)**: API REST em Node.js + Express 5 + TypeScript publicada como Serverless Function na **Vercel** (`https://plantbox-api.vercel.app/api`).
- **Frontend (`frontend/`)**: Aplicação Angular 21 publicada na **Vercel** em um projeto separado, consumindo a API via `API_URL` (`frontend/src/app/core/config/api.ts`).

## As 5 Telas do Protótipo

1. **Login / Cadastro (`/login`)** — Entrar (e-mail, senha) e Criar conta (nome, e-mail, senha) lado a lado. Ao autenticar, salva o token JWT e redireciona para `/produtos`.
2. **Produtos (`/produtos`)** — Catálogo em cards mostrando imagem (URL), nome, preço em `R$`, estoque disponível e botão *Adicionar ao carrinho* (além da visualização individual em `/produtos/:id`).
3. **Carrinho (`/carrinho`)** — Tabela com produto, preço, controle de quantidade (limite = estoque), subtotal, remover e resumo com botão *Finalizar pedido* integrado ao `POST /api/pedidos`.
4. **Meus Pedidos (`/pedidos`)** — Histórico de pedidos do usuário logado (`GET /api/pedidos/meus`, protegido por `autenticadoGuard`), exibindo pedidos do mais novo para o mais antigo, itens comprados, total e status atual.
5. **Admin (`/admin`)** — Gerenciamento de produtos, pedidos e usuários protegido por `adminGuard` (link **Admin** exibido apenas no rodapé quando autenticado como administrador): tabela com nome, preço, estoque, ações *Editar*/*Excluir* e formulário de criar/editar (nome, preço `R$`, URL da imagem, estoque).

> O frontend também conta com a página de entrada `/` (Home), os modais informativos **Guia de cuidados** e **Sobre nós** (`ModalInformativo`, abertos pelo cabeçalho e rodapé sem sair da página atual) e a rota institucional `/sobre` (pré-renderizada).

## Divisão de Responsabilidades

| Integrante | Área | Entregas principais |
| :--- | :--- | :--- |
| **Gustavo** | Backend: base e login | Conexão PostgreSQL (Neon), `GET/POST/PUT/DELETE /api/produtos`, auth JWT e middlewares `autenticar` / `somenteAdmin` |
| **Gabriel** | Backend: pedidos | `POST /api/pedidos` (transação + `FOR UPDATE` + validação/baixa de estoque) e `GET /api/pedidos/meus` |
| **Eric** | Banco, deploy e Admin | Banco Neon (`schema.sql` + `seed.sql`), tela `/admin`, deploy na Vercel (API serverless + frontend Angular em projetos separados) e `.zip` final |
| **Pedro** | Loja (frontend) | Catálogo, estoque no card, preço em `R$`, carrinho, checkout integrado ao backend e tela `/pedidos` |
| **Carol** | Login e conta (frontend) | Tela `/login`, `AuthService`, HTTP interceptor (`Bearer <token>`), ajuste do header e route guards (`autenticadoGuard` / `adminGuard`) |

## Convenções de Código

- **Frontend (`frontend/`)**: Angular 21 standalone components, `signal()`/`computed()` para estado reativo, `inject()` para DI, CSS customizado responsivo, textos de UI e comentários em PT-BR, moeda formatada em `R$ 29,90`.
- **Backend (`backend/`)**: Express 5 + TypeScript (`commonjs`), rotas agrupadas em `src/routes/`, pool PostgreSQL em `src/db.ts` com `@vercel/functions/db-connections`, respostas de erro padronizadas em JSON (`{ erro: '...' }`).
