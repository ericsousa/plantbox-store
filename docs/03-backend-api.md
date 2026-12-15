# 03 — Backend e Contrato da API REST

O backend da PlantBox é uma API REST construída com **Node.js**, **Express 5** e **TypeScript**, comunicando-se diretamente com o PostgreSQL (Neon) via driver `pg` com consultas parametrizadas (`$1`, `$2`, …).

---

## Estrutura dos módulos (`backend/src/`)

| Arquivo | Responsabilidade |
| :--- | :--- |
| [`server.ts`](../backend/src/server.ts) | Carrega `dotenv/config`, ativa `cors()` e `express.json()`, expõe `/api/health` e `/api/health/db`, monta os roteadores (`/api/auth`, `/api/produtos`, `/api/pedidos`, `/api/usuarios`) e define o middleware global de erros. Exporta `app` para a Vercel e só chama `app.listen()` fora da Vercel e de testes. |
| [`db.ts`](../backend/src/db.ts) | Instancia um único `Pool` (`pg`) com `max: 5`, `idleTimeoutMillis: 5000`, `connectionTimeoutMillis: 5000` e `enableChannelBinding: true`. Trata erros de conexões ociosas (`pool.on('error')`) e integra `attachDatabasePool(pool)` quando rodando na Vercel. |
| [`valores.ts`](../backend/src/valores.ts) | Define os limites compatíveis com o PostgreSQL (`MAX_INT4 = 2_147_483_647` e `MAX_CENTAVOS = 9_999_999_999`) e os validadores `estoqueValido()` e `precoValido()`. |
| [`middlewares/auth.ts`](../backend/src/middlewares/auth.ts) | Middlewares `autenticar` (valida `Authorization: Bearer <token>` via `jwt.verify` e grava `res.locals.usuario = { id, isAdmin }`) e `somenteAdmin` (confere `isAdmin` no token e o perfil atual no banco). |
| [`routes/auth.routes.ts`](../backend/src/routes/auth.routes.ts) | Cadastro (`POST /api/auth/cadastro`) e login (`POST /api/auth/login`), com hash `bcryptjs` (custo 10) e JWT com expiração de `1d`. |
| [`routes/produtos.routes.ts`](../backend/src/routes/produtos.routes.ts) | Consulta pública do catálogo e CRUD administrativo com controle otimista de estoque (`estoqueEsperado`) e proteção contra exclusão de produto vendido. |
| [`routes/pedidos.routes.ts`](../backend/src/routes/pedidos.routes.ts) | Finalização transacional de pedidos (`BEGIN` / `FOR UPDATE` / `COMMIT` / `ROLLBACK`) e histórico do usuário logado. |

### Middleware global de erros (`server.ts`)

- Se o cliente enviar um JSON malformado (capturado pelo `express.json()` com `SyntaxError`, `status === 400` e `type === 'entity.parse.failed'`), a API devolve **`400`** `{ "erro": "JSON inválido no corpo da requisição" }` em vez de `500`.
- Qualquer outro erro inesperado registra o código no log e devolve **`500`** `{ "erro": "Erro interno no servidor" }`.

---

## Resumo de endpoints

| Método | Rota | Autenticação | Finalidade |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Pública | Verifica se a API está no ar. |
| `GET` | `/api/health/db` | Pública | Testa conectividade com o PostgreSQL (`SELECT NOW()`). |
| `POST` | `/api/auth/cadastro` | Pública | Cria conta (`role = 'cliente'`) e retorna JWT + usuário. |
| `POST` | `/api/auth/login` | Pública | Autentica e-mail/senha e retorna JWT + usuário. |
| `GET` | `/api/produtos` | Pública | Lista todos os produtos ordenados por `id`. |
| `GET` | `/api/produtos/:id` | Pública | Busca um produto específico por ID. |
| `POST` | `/api/produtos` | Admin (`autenticar`, `somenteAdmin`) | Cadastra novo produto no catálogo. |
| `PUT` | `/api/produtos/:id` | Admin (`autenticar`, `somenteAdmin`) | Atualiza produto com conferência opcional de `estoqueEsperado`. |
| `DELETE` | `/api/produtos/:id` | Admin (`autenticar`, `somenteAdmin`) | Exclui produto ainda não vendido. |
| `POST` | `/api/pedidos` | Autenticado (`autenticar`) | Registra pedido, valida preços/estoque e baixa estoque na mesma transação. |
| `GET` | `/api/pedidos` | Admin | Lista pedidos com itens e dados do cliente. |
| `PATCH` | `/api/pedidos/:id/status` | Admin | Envia ou cancela um pedido pendente ou confirma a entrega de um enviado. |
| `GET` | `/api/usuarios` | Admin | Lista ID, nome, e-mail e perfil. |
| `PATCH` | `/api/usuarios/:id/role` | Admin | Alterna o perfil de outra conta entre cliente e administrador. |
| `GET` | `/api/pedidos/meus` | Autenticado (`autenticar`) | Retorna histórico de pedidos do usuário autenticado (mais recente primeiro). |

---

## Contrato detalhado dos endpoints

### 1. Saúde da aplicação

- **`GET /api/health`** → `200 OK`: `{ "ok": true }`
- **`GET /api/health/db`** → `200 OK`: `{ "ok": true, "banco": "conectado", "agora": "2026-04-15T12:00:00.000Z" }`

---

### 2. Autenticação (`/api/auth`)

#### `POST /api/auth/cadastro`
- **Corpo**: `{ "nome": "Maria", "email": "maria@exemplo.com", "senha": "******" }`
- **Regras**:
  - `nome` passa por `.trim()`, `email` por `.trim().toLowerCase()`. Todos obrigatórios (rejeita texto só com espaços).
  - Limites: `nome` ≤ 120 caracteres, `email` ≤ 180 caracteres.
  - Senha armazenada apenas como hash `bcrypt.hash(senha, 10)` — nunca é devolvida nas respostas.
  - Todo cadastro nasce com `role = 'cliente'`.
  - Conflito de e-mail duplicado (verificação prévia ou código PostgreSQL `23505` em corrida simultânea) devolve `409`.
- **Respostas**:
  - `201 Created`: `{ "token": "<jwt>", "usuario": { "id": 1, "nome": "Maria", "email": "maria@exemplo.com", "isAdmin": false } }`
  - `400 Bad Request`: campos vazios ou acima do limite de caracteres.
  - `409 Conflict`: `{ "erro": "Este e-mail já está cadastrado" }`

#### `POST /api/auth/login`
- **Corpo**: `{ "email": "maria@exemplo.com", "senha": "******" }`
- **Regras**:
  - Normaliza o e-mail (`.trim().toLowerCase()`) e compara a senha com `bcrypt.compare`.
  - Retorna a mesma mensagem genérica para e-mail inexistente ou senha incorreta.
- **Respostas**:
  - `200 OK`: `{ "token": "<jwt>", "usuario": { "id": 1, "nome": "...", "email": "...", "isAdmin": false } }`
  - `400 Bad Request`: `{ "erro": "Informe e-mail e senha" }`
  - `401 Unauthorized`: `{ "erro": "E-mail ou senha incorretos" }`

> **Token JWT**: assinado com `JWT_SECRET`, payload `{ id, isAdmin }` e validade de `1d`. Rotas protegidas exigem o header `Authorization: Bearer <token>`.

---

### 3. Produtos (`/api/produtos`)

Formato JSON retornado para cada produto (`preco::float as preco, imagem_url as "imagemUrl"`):

```json
{
  "id": 1,
  "nome": "Samambaia",
  "preco": 29.9,
  "imagemUrl": "https://placehold.co/300x200?text=Samambaia",
  "estoque": 12
}
```

#### `GET /api/produtos`
- `200 OK`: array de produtos ordenados por `id`.

#### `GET /api/produtos/:id`
- Valida `:id` como inteiro positivo 32-bit (`1..MAX_INT4`).
- `200 OK`: objeto do produto.
- `400 Bad Request`: `{ "erro": "ID inválido" }`
- `404 Not Found`: `{ "erro": "Produto não encontrado" }`

#### `POST /api/produtos` *(somente admin)*
- **Corpo**: `{ "nome": "Monstera", "preco": 89.9, "estoque": 5, "imagemUrl": "" }`
- **Validações**: `nome` não vazio e ≤ 150 caracteres; `preco` válido (`>= 0`, até 2 casas decimais, `<= MAX_CENTAVOS`); `estoque` inteiro `0..MAX_INT4`; `imagemUrl` opcional (string, gravada com `.trim()` ou `''`).
- **Respostas**: `201 Created` (produto criado), `400`, `401`, `403`.

#### `PUT /api/produtos/:id` *(somente admin)*
- **Corpo**: `{ "nome": "...", "preco": 64.5, "estoque": 12, "imagemUrl": "...", "estoqueEsperado": 8 }`
- **Controle otimista de estoque (`estoqueEsperado` / `ESTOQUE_ALTERADO`)**:
  - O painel Admin envia em `estoqueEsperado` o estoque lido ao abrir a edição.
  - O `UPDATE` executa condicionalmente:
    ```sql
    UPDATE produtos SET nome = $1, preco = $2, imagem_url = $3, estoque = $4
    WHERE id = $5 AND ($6::int IS NULL OR estoque = $6)
    RETURNING ...
    ```
  - Se nenhuma linha for atualizada, uma segunda consulta distingue se o produto foi excluído (`404`) ou se o estoque mudou entre a leitura e o salvamento — devolvendo **`409 Conflict`**:
    ```json
    {
      "erro": "O estoque mudou durante a edição. Atualize a lista e revise o produto.",
      "codigo": "ESTOQUE_ALTERADO"
    }
    ```
  - O campo `estoqueEsperado` é opcional para manter compatibilidade com clientes que não o enviam; quando informado, é validado com `estoqueValido()`.
- **Respostas**: `200 OK`, `400`, `401`, `403`, `404`, `409` (`ESTOQUE_ALTERADO`).

#### `DELETE /api/produtos/:id` *(somente admin)*
- **Respostas**:
  - `204 No Content`: produto removido com sucesso.
  - `400 Bad Request`: `{ "erro": "ID inválido" }`
  - `404 Not Found`: `{ "erro": "Produto não encontrado" }`
  - `409 Conflict`: se o PostgreSQL retornar **`23503`** (violação de chave estrangeira) ou **`23001`** (violação de `ON DELETE RESTRICT`), responde:
    ```json
    { "erro": "Este produto já foi vendido e não pode ser excluído. Zere o estoque." }
    ```

---

### Administração de pedidos e usuários

Estas rotas exigem `autenticar` e `somenteAdmin`.

- `GET /api/pedidos` retorna todos os pedidos no formato do histórico, com `cliente` contendo ID, nome e e-mail.
- `PATCH /api/pedidos/:id/status` recebe `{"status":"ENVIADO"}`, por exemplo. Um pedido pendente pode ser enviado ou cancelado. O cancelamento repõe o estoque na mesma transação. Após o envio, só é possível confirmar a entrega. Pedidos antigos marcados como `FINALIZADO` permanecem encerrados.
- `GET /api/usuarios` retorna uma lista com `id`, `nome`, `email` e `role`.
- `PATCH /api/usuarios/:id/role` aceita `{"role":"admin"}` ou `{"role":"cliente"}` para outra conta. A promoção exige novo login. Após o rebaixamento, a API devolve `403` na próxima requisição administrativa mesmo com o JWT anterior.

### 4. Pedidos (`/api/pedidos`)

#### `POST /api/pedidos` *(usuário autenticado)*
- **Corpo**:
  ```json
  {
    "itens": [
      { "produtoId": 7, "quantidade": 2, "precoEsperado": 89.9 }
    ]
  }
  ```
- **Etapas de validação e transação**:
  1. **Pré-validação antes de abrir conexão**: exige array não vazio, `produtoId` e `quantidade` inteiros positivos (`1..MAX_INT4`), agrupa itens com o mesmo `produtoId` (rejeitando se a soma passar de `MAX_INT4` ou se o mesmo produto vier com `precoEsperado` diferentes) e valida `precoEsperado` com `precoValido()`.
  2. **Transação dedicada (`pool.connect()` + `BEGIN`)**: trava os produtos envolvidos com `SELECT id, nome, preco, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE` (ordenar por `id` evita *deadlocks* entre compras concorrentes).
  3. **Existência e estoque**: se faltar algum produto, faz `ROLLBACK` e responde `404` com `{ erro, produtoId }`. Se `estoque < quantidade`, faz `ROLLBACK` e responde `409` com `{ erro, produtoId, disponivel }`.
  4. **Conferência de `precoEsperado` (`PRECO_ALTERADO`)**: compara o preço visto pelo cliente (em centavos) com o preço atual do banco. Se divergir, faz `ROLLBACK` e responde **`409 Conflict`**:
     ```json
     {
       "erro": "O preço de Monstera mudou. Confira o carrinho e confirme novamente.",
       "codigo": "PRECO_ALTERADO",
       "produtoId": 7,
       "precoAtual": 95
     }
     ```
  5. **Cálculo seguro e gravação**: soma o total em **centavos inteiros** (verificando `totalCentavos <= MAX_CENTAVOS`), insere o pedido (`status` padrão `'PENDENTE'`), insere cada item em `itens_pedido` com o `preco_unitario` do banco, baixa `estoque = estoque - quantidade` e finaliza com **`COMMIT`**. Em qualquer exceção, executa `ROLLBACK` e sempre libera a conexão no `finally` (`client.release()`).
- **Resposta de sucesso (`201 Created`)**:
  ```json
  {
    "id": 42,
    "total": 179.8,
    "status": "PENDENTE",
    "criadoEm": "2026-04-15T12:00:00.000Z"
  }
  ```

#### `GET /api/pedidos/meus` *(usuário autenticado)*
- Consulta apenas os pedidos de `res.locals.usuario.id`, agrupando os itens com `json_agg(...)` ordenados por `i.id`, e retornando os pedidos do mais recente para o mais antigo (`ORDER BY p.criado_em DESC, p.id DESC`).
- Exibe `nome` e `imagemUrl` atuais do produto, mas preserva `precoUnitario` e `total` registrados na data da venda.
- **Resposta (`200 OK`)**:
  ```json
  [
    {
      "id": 42,
      "total": 179.8,
      "status": "PENDENTE",
      "criadoEm": "2026-04-15T12:00:00.000Z",
      "itens": [
        {
          "produtoId": 7,
          "nome": "Monstera",
          "imagemUrl": "https://...",
          "quantidade": 2,
          "precoUnitario": 89.9
        }
      ]
    }
  ]
  ```

---

## Limites de tamanho e validações

| Campo | Limite / Regra | Onde é validado |
| :--- | :--- | :--- |
| Nome do usuário | Obrigatório (sem só espaços), máx. **120** caracteres | `auth.routes.ts` e `VARCHAR(120)` |
| E-mail do usuário | Obrigatório, normalizado em minúsculas, único, máx. **180** caracteres | `auth.routes.ts` e `VARCHAR(180) UNIQUE` |
| Nome do produto | Obrigatório (sem só espaços), máx. **150** caracteres | `produtos.routes.ts` e `VARCHAR(150)` |
| Preço / `precoEsperado` | Número finito `>= 0`, no máximo **2 casas decimais** (rejeita ex.: `19.999`), até `99.999.999,99` (`MAX_CENTAVOS`) | `valores.ts` e `NUMERIC(10, 2)` |
| Total do pedido | Soma em centavos `<= MAX_CENTAVOS` (`9.999.999.999` centavos) | `pedidos.routes.ts` e `NUMERIC(10, 2)` |
| IDs, estoque e quantidades | Inteiro 32-bit até `MAX_INT4` (`2.147.483.647`); estoque `>= 0`, IDs e quantidades `>= 1` | `valores.ts`, `produtos.routes.ts`, `pedidos.routes.ts` e `INTEGER` |

---

## Códigos HTTP padronizados

| Código | Significado na PlantBox |
| :---: | :--- |
| `200` | Leitura, login ou atualização concluídos com sucesso. |
| `201` | Usuário, produto ou pedido criado com sucesso. |
| `204` | Produto ou usuário excluído com sucesso (sem corpo). |
| `400` | Dados inválidos, ID inválido, limite excedido ou JSON malformado. |
| `401` | Sem token Bearer, token inválido/expirado ou e-mail/senha incorretos. |
| `403` | Usuário autenticado, mas sem perfil de administrador (`isAdmin = false`). |
| `404` | Produto, pedido ou usuário não encontrado. |
| `409` | Conflito de status do pedido, perfil já atribuído, e-mail já cadastrado, estoque insuficiente, `PRECO_ALTERADO`, `ESTOQUE_ALTERADO` ou exclusão de produto/usuário vinculado a pedidos (`23503`/`23001`). |
| `500` | Erro interno inesperado no servidor (ex.: banco indisponível ou `JWT_SECRET` ausente). |

---

## Testes automatizados da API

Executados com `npm test` em `backend/` (`tsx --test tests/api.test.ts`). A suíte possui **31 testes** isolados usando o `node:test` nativo e mocks de `pool.query` e `pool.connect` (não precisa de banco de dados real para rodar):

1. `POST /api/pedidos` rejeita item inválido misturado com válido (`400`) sem abrir conexão com o banco.
2. `GET`/`PUT`/`DELETE /api/produtos/:id` rejeitam IDs inválidos (`abc`, `0`, `-3`, `1.5`, overflow) com `400` e mantêm `404` para inexistente.
3. `POST /api/produtos` e `POST /api/auth/cadastro` rejeitam nomes apenas com espaços (`400`).
4. Corpo JSON malformado devolve `400` em vez de `500`.
5. `POST /api/auth/cadastro` trata erro de corrida `23505` no `INSERT` como `409`.
6. `POST /api/pedidos` com `precoEsperado` igual ao banco confirma (`201`), executa `BEGIN` + baixa de estoque + `COMMIT` e libera a conexão.
7. `POST /api/pedidos` com `precoEsperado` divergente faz `ROLLBACK` sem inserir/baixar estoque e devolve `409 PRECO_ALTERADO` com `precoAtual`.
8. `PUT /api/produtos/:id` com `estoqueEsperado` igual ao banco atualiza o produto (`200`).
9. `PUT /api/produtos/:id` com `estoqueEsperado` divergente devolve `409 ESTOQUE_ALTERADO` quando o produto existe.
10. `DELETE /api/produtos/:id` trata os códigos PostgreSQL `23503` e `23001` como `409` orientando zerar o estoque.
11. `POST /api/auth/cadastro` rejeita nome com mais de 120 caracteres ou e-mail com mais de 180 caracteres (`400`).
12. `POST /api/produtos` rejeita nome com mais de 150 caracteres ou preço com 3 casas decimais (`400`).

Os testes administrativos também cobrem a listagem de pedidos e usuários, as mudanças de status, a reposição de estoque e os limites de acesso. Para a alteração de perfil, a suíte verifica promoção, rebaixamento, rejeição de mudanças na própria conta, revogação de tokens antigos e revalidação da permissão após o bloqueio das linhas.
