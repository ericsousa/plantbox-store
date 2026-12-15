# PlantBox — Contrato da API, Banco de Dados e Ambientes

## Visão Geral da API

A API está implementada em `backend/src/server.ts` com **Express 5 + TypeScript** e conectada diretamente ao PostgreSQL (**Neon**) via `pg` (`backend/src/db.ts`).

- **Execução local**: `app.listen(PORT)` (padrão `3000`) quando fora da Vercel e fora de testes (`!process.env.VERCEL && process.env.NODE_ENV !== 'test'`).
- **Deploy na Vercel**: `export default app` roda como Serverless Function; `backend/src/db.ts` usa `attachDatabasePool(pool)` de `@vercel/functions/db-connections` quando `process.env.VERCEL` está ativo.
- **Formato de erros**: respostas de erro retornam JSON com `{ "erro": "mensagem em PT-BR" }`.
- **Tratamento global (`server.ts`)**:
  - `400` — `{ "erro": "JSON inválido no corpo da requisição" }` para corpo JSON malformado.
  - `500` — `{ "erro": "Erro interno no servidor" }` para falhas inesperadas (ex.: `JWT_SECRET` ausente ou erro de banco).

## Contrato REST Implementado

### Saúde da API e do Banco
- `GET /api/health` (público)
  - `200`: `{ "ok": true }`
- `GET /api/health/db` (público)
  - Consulta `SELECT NOW() AS agora` no PostgreSQL (Neon).
  - `200`: `{ "ok": true, "banco": "conectado", "agora": "2026-..." }`

### Autenticação (`backend/src/routes/auth.routes.ts`)
- Rotas protegidas exigem o header `Authorization: Bearer <token>`.
- Token JWT assinado com `JWT_SECRET`, payload `{ id, isAdmin }` e validade de `1d`.
- Middlewares em `backend/src/middlewares/auth.ts`:
  - `autenticar`: valida o token JWT e grava `res.locals.usuario`. Retorna `401` se o header não começar com `Bearer ` ou se o token for inválido/expirado (`500` se `JWT_SECRET` não estiver configurado).
  - `somenteAdmin`: usado após `autenticar`; exige `res.locals.usuario.isAdmin === true` e perfil `admin` atual no banco, retornando `403` caso contrário.

Formato do objeto `usuario` devolvido pela API (sem `senha_hash`):
```json
{
  "id": 1,
  "nome": "Maria Silva",
  "email": "maria@exemplo.com",
  "isAdmin": false
}
```

- `POST /api/auth/cadastro` (público)
  - Body: `{ "nome": "...", "email": "...", "senha": "..." }` (e-mail normalizado em minúsculas; toda conta nova é criada com `role = 'cliente'`).
  - `201`: `{ "token": "<jwt>", "usuario": { ... } }`
  - `400`: nome, e-mail ou senha ausentes/vazios, ou limites excedidos (`nome > 120` ou `email > 180` caracteres).
  - `409`: e-mail já cadastrado (checagem prévia e tratamento da constraint única `23505`).
- `POST /api/auth/login` (público)
  - Body: `{ "email": "...", "senha": "..." }`
  - `200`: `{ "token": "<jwt>", "usuario": { ... } }`
  - `400`: e-mail ou senha não informados.
  - `401`: e-mail ou senha incorretos.

### Produtos (`backend/src/routes/produtos.routes.ts`)
Formato padrão de um produto:
```json
{
  "id": 1,
  "nome": "Samambaia",
  "preco": 29.9,
  "imagemUrl": "https://placehold.co/300x200?text=Samambaia",
  "estoque": 12
}
```
Validações em `POST` e `PUT` (`backend/src/valores.ts` e `produtos.routes.ts`): `nome` texto não vazio com até `150` caracteres, `preco` número finito `>= 0` com até 2 casas decimais e máximo `99.999.999,99` (`MAX_CENTAVOS = 9_999_999_999`), `estoque` inteiro entre `0` e `2147483647`, `imagemUrl` opcional (string; ausente/nulo grava `""`). Parâmetro `:id` deve ser inteiro positivo de 32 bits (`1..2147483647`).

- `GET /api/produtos` (público)
  - `200`: lista de produtos ordenada por `id`.
- `GET /api/produtos/:id` (público)
  - `200`: produto encontrado.
  - `400`: ID inválido (`{ "erro": "ID inválido" }`).
  - `404`: `{ "erro": "Produto não encontrado" }`.
- `POST /api/produtos` (`autenticar` + `somenteAdmin`)
  - Body: `{ "nome": "...", "preco": 29.9, "estoque": 12, "imagemUrl": "https://..." }`
  - `201`: produto criado.
  - `400`: dados inválidos.
  - `401` / `403`: não autenticado ou sem perfil admin.
- `PUT /api/produtos/:id` (`autenticar` + `somenteAdmin`)
  - Body: mesmo formato do `POST`, aceitando o campo opcional `estoqueEsperado` (estoque lido ao abrir o formulário, verificado no `WHERE` do `UPDATE` para evitar sobrescrever vendas simultâneas).
  - `200`: produto atualizado.
  - `400`: ID, dados ou `estoqueEsperado` inválidos.
  - `401` / `403`: não autenticado ou sem perfil admin.
  - `404`: produto não encontrado.
  - `409`: estoque alterado durante a edição (`{ "erro": "O estoque mudou durante a edição. Atualize a lista e revise o produto.", "codigo": "ESTOQUE_ALTERADO" }`).
- `DELETE /api/produtos/:id` (`autenticar` + `somenteAdmin`)
  - `204`: excluído com sucesso (sem corpo).
  - `400`: ID inválido.
  - `401` / `403`: não autenticado ou sem perfil admin.
  - `404`: produto não encontrado.
  - `409`: produto vinculado a algum item de pedido (trata códigos PostgreSQL `23503` e `23001`; orienta zerar o estoque).

### Pedidos (`backend/src/routes/pedidos.routes.ts`)
- `POST /api/pedidos` (`autenticar`)
  - Body:
    ```json
    {
      "itens": [
        { "produtoId": 1, "quantidade": 2, "precoEsperado": 29.9 }
      ]
    }
    ```
    (`precoEsperado` é opcional e permite conferir se o preço exibido no carrinho não mudou no banco antes de fechar a compra.)
  - Comportamento:
    1. Valida o payload antes de abrir transação (lista não vazia, `produtoId` e `quantidade` inteiros positivos até `2147483647`, `precoEsperado` válido e sem divergência entre itens repetidos), somando quantidades de itens com o mesmo `produtoId`.
    2. Abre transação (`BEGIN`), bloqueia as linhas dos produtos com `SELECT ... WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE` para evitar venda concorrente acima do estoque.
    3. Confere estoque e `precoEsperado` (quando informado) em centavos, calcula o total em centavos a partir dos preços gravados no banco (validando `<= MAX_CENTAVOS`), insere o pedido (`status = 'PENDENTE'`), grava `itens_pedido` com `preco_unitario` do momento, debita o estoque e confirma (`COMMIT`). Em qualquer erro, faz `ROLLBACK`.
  - `201`: `{ "id": 1, "total": 59.8, "status": "PENDENTE", "criadoEm": "2026-..." }`
  - `400`: carrinho vazio, item com `produtoId`/`quantidade`/`precoEsperado` inválidos, preços divergentes para o mesmo produto ou soma/total excedendo o limite permitido.
  - `401`: não autenticado.
  - `404`: produto inexistente (`{ "erro": "Produto não encontrado", "produtoId": 99 }`).
  - `409`:
    - estoque insuficiente (`{ "erro": "Estoque insuficiente de ...", "produtoId": 1, "disponivel": 2 }`); ou
    - preço alterado (`{ "erro": "O preço de ... mudou. Confira o carrinho e confirme novamente.", "codigo": "PRECO_ALTERADO", "produtoId": 1, "precoAtual": 34.9 }`).
- `GET /api/pedidos/meus` (`autenticar`)
  - Retorna somente os pedidos do usuário logado, ordenados do mais novo para o mais antigo (`ORDER BY criado_em DESC, id DESC`), com itens agregados:
    ```json
    [
      {
        "id": 1,
        "total": 59.8,
        "status": "PENDENTE",
        "criadoEm": "2026-...",
        "itens": [
          {
            "produtoId": 1,
            "nome": "Samambaia",
            "imagemUrl": "https://placehold.co/300x200?text=Samambaia",
            "quantidade": 2,
            "precoUnitario": 29.9
          }
        ]
      }
    ]
    ```
  - `200`: array de pedidos (ou `[]` se o usuário ainda não comprou).
  - `401`: não autenticado.

### Administração de pedidos e usuários

Estas rotas exigem `autenticar` e `somenteAdmin`.

- `GET /api/pedidos` retorna todos os pedidos no formato do histórico, com `cliente` contendo ID, nome e e-mail.
- `PATCH /api/pedidos/:id/status` recebe `{"status":"ENVIADO"}`, por exemplo. Um pedido pendente pode ser enviado ou cancelado. O cancelamento repõe o estoque na mesma transação. Após o envio, só é possível confirmar a entrega. Pedidos antigos marcados como `FINALIZADO` permanecem encerrados.
- `GET /api/usuarios` retorna uma lista com `id`, `nome`, `email` e `role`.
- `PATCH /api/usuarios/:id/role` aceita `{"role":"admin"}` ou `{"role":"cliente"}` para outra conta. A promoção exige novo login. Após o rebaixamento, a API devolve `403` na próxima requisição administrativa mesmo com o JWT anterior.
- `DELETE /api/usuarios/:id` exclui outra conta (`204`) quando ela não possui pedidos vinculados. Bloqueia autoexclusão (`400`) e trata violação de chave estrangeira `pedidos.usuario_id` (`23503`/`23001`) como `409 Conflict`.

## Banco de Dados (Neon / PostgreSQL)

- **Provedor**: **Neon** (PostgreSQL serverless com endpoint pooled).
- **Variáveis de ambiente (`backend/.env`, modelo em `backend/.env.example`)**:
  - `PORT` (padrão `3000`)
  - `DATABASE_URL` — string de conexão PostgreSQL (no Neon pooled, usar `sslmode=verify-full`; em PostgreSQL local, `sslmode=disable`). O pool usa `enableChannelBinding: true`, `max: 5`, timeouts de `5000ms`.
  - `JWT_SECRET` — segredo usado para assinar e verificar tokens JWT.
- **Schema (`database/schema.sql`)** e **Seed (`database/seed.sql`)**:
  - `usuarios`: `id`, `nome`, `email` (`UNIQUE`), `senha_hash`, `role` (`'cliente'` ou `'admin'`, padrão `'cliente'`), `criado_em`.
  - `produtos`: `id`, `nome`, `preco` (`NUMERIC(10,2) >= 0`), `imagem_url`, `estoque` (`INTEGER >= 0`), `criado_em`.
  - `pedidos`: `id`, `usuario_id` (`FK -> usuarios`, `ON DELETE RESTRICT`), `total` (`NUMERIC(10,2) >= 0`), `status` (padrão `'PENDENTE'`), `criado_em`. Índice `idx_pedidos_usuario_id (usuario_id, criado_em DESC)`.
  - `itens_pedido`: `id`, `pedido_id` (`FK -> pedidos`, `ON DELETE CASCADE`), `produto_id` (`FK -> produtos`, `ON DELETE RESTRICT`), `quantidade` (`> 0`), `preco_unitario` (`NUMERIC(10,2) >= 0`). Índice `idx_itens_pedido_pedido_id (pedido_id)`.
- Mais detalhes e diagrama ER em `docs/04-banco-de-dados.md`.

## Ambientes do Angular e Estratégia SSR/CSR

### Ambientes (`frontend/src/app/core/config/api.ts`)
- `API_URL` lê `environment.apiUrl`.
- **Desenvolvimento (`npm start` / `ng serve`)**: o `frontend/angular.json` aplica `fileReplacements`, trocando `src/environments/environment.ts` por `src/environments/environment.development.ts` → `http://localhost:3000/api`.
- **Produção (`npm run build` / `ng build`)**: usa `src/environments/environment.ts` → `https://plantbox-api.vercel.app/api` (API serverless publicada na Vercel).

### Renderização SSR / CSR (`frontend/src/app/app.routes.server.ts`)
- O build usa `@angular/ssr` com `outputMode: "server"` e `allowedHosts: ["localhost", "127.0.0.1", "*.vercel.app"]`.
- **Pré-renderização (`RenderMode.Prerender`)**: apenas rotas estáticas (`/sobre`).
- **Renderização no cliente (`RenderMode.Client` / CSR)**: rotas dinâmicas (`produtos/:id`), páginas com estoque ao vivo da API ou dependentes de sessão/`localStorage` (`carrinho`, `login`, `admin`, `pedidos` e o fallback `**`).
