# PlantBox — Visão Geral do Projeto

## Resumo

Loja virtual de plantas (**PlantBox**) desenvolvida em grupo de 5 pessoas para a disciplina *Técnicas de Programação I — Angular*.

- **Entrega final**: 16/12/2026 às 23:59 (`.zip` no Moodle, sem `node_modules`)
- **Freeze de código**: 15/12/2026 à noite
- **Apresentação**: 17/12/2026

## As 5 Telas do Protótipo

1. **Login / Cadastro (`/login`)** — Entrar (e-mail, senha) e Criar conta (nome, e-mail, senha) lado a lado. Ao autenticar, redireciona para `/produtos`.
2. **Produtos (`/produtos`)** — Catálogo em cards mostrando imagem (URL), nome, preço em `R$`, estoque e botão *Adicionar ao carrinho*.
3. **Carrinho (`/carrinho`)** — Tabela com produto, preço, controle de quantidade (limite = estoque), subtotal, remover e resumo com botão *Finalizar pedido*.
4. **Meus Pedidos (`/pedidos`)** — Histórico de pedidos do usuário logado (mais novo primeiro), itens, total e status `FINALIZADO`.
5. **Admin (`/admin`)** — Gerenciamento de produtos (visível apenas para administrador): tabela com nome, preço, estoque, ações *Editar*/*Excluir* e formulário de criar/editar (nome, preço `R$`, URL da imagem, estoque).

## Divisão de Responsabilidades

| Integrante | Área | Entregas principais |
| :--- | :--- | :--- |
| **Gustavo** | Backend: base e login | Conexão Supabase, `GET/POST/PUT/DELETE /api/produtos`, auth JWT e middlewares `autenticar` / `somenteAdmin` |
| **Gabriel** | Backend: pedidos | `POST /api/pedidos` (transação + validação/baixa de estoque) e `GET /api/pedidos/meus` |
| **Eric** | Banco, deploy e Admin | Supabase (`schema.sql` + `seed.sql`), tela `/admin`, deploy (Render + Vercel) e `.zip` final |
| **Pedro** | Loja (frontend) | Correção de bugs do carrinho, estoque no card, preço em `R$`, finalizar pedido e tela `/pedidos` |
| **Carol** | Login e conta (frontend) | Tela `/login`, `AuthService`, HTTP interceptor (`Bearer <token>`), ajuste do header e route guards |

## Convenções de Código

- **Frontend (`frontend/`)**: Angular 21 standalone components, `signal()`/`computed()` para estado reativo, `inject()` para DI, Angular Material, textos de UI e comentários em PT-BR, moeda formatada em `R$ 29,90`.
- **Backend (`backend/`)**: Express 5 + TypeScript (`commonjs`), rotas agrupadas em `src/routes/`, respostas de erro em JSON (`{ erro: '...' }`).
