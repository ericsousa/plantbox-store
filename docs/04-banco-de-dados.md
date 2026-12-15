# 04 — Banco de Dados da PlantBox

A PlantBox usa **PostgreSQL no Neon**. O modelo relacional completo atende o catálogo de plantas, a administração de produtos, a autenticação de usuários e o registro/histórico de pedidos. As quatro tabelas, suas restrições e seus índices estão definidos em [`database/schema.sql`](../database/schema.sql), e a carga inicial do catálogo fica em [`database/seed.sql`](../database/seed.sql).

---

## Diagrama de entidade-relacionamento

```mermaid
erDiagram
    USUARIOS ||..o{ PEDIDOS : realiza
    PEDIDOS ||..|{ ITENS_PEDIDO : contem
    PRODUTOS ||..o{ ITENS_PEDIDO : aparece_em

    USUARIOS {
        serial id PK
        varchar(120) nome
        varchar(180) email UK
        text senha_hash
        varchar(20) role "cliente ou admin"
        timestamptz criado_em
    }

    PRODUTOS {
        serial id PK
        varchar(150) nome
        numeric preco "10 digitos, 2 decimais"
        text imagem_url
        integer estoque
        timestamptz criado_em
    }

    PEDIDOS {
        serial id PK
        integer usuario_id FK
        numeric total "10 digitos, 2 decimais"
        varchar(30) status "padrao PENDENTE"
        timestamptz criado_em
    }

    ITENS_PEDIDO {
        serial id PK
        integer pedido_id FK
        integer produto_id FK
        integer quantidade
        numeric preco_unitario "10 digitos, 2 decimais"
    }
```

**PK** identifica uma linha. **FK** referencia a chave de outra tabela. **UK** exige um valor único. No SQL, os campos obrigatórios usam `NOT NULL`. Os IDs são gerados automaticamente pelo PostgreSQL (`SERIAL`).

| Relação | Como ler |
| :--- | :--- |
| **Usuário e pedidos** | Um usuário pode ter zero ou vários pedidos. Cada pedido pertence a um usuário (`ON DELETE RESTRICT`). |
| **Pedido e itens** | Uma compra finalizada contém um ou mais itens. Cada item pertence a um pedido (`ON DELETE CASCADE`). |
| **Produto e itens** | Um produto pode aparecer em vários pedidos ou nunca ter sido comprado. Cada item refere-se a um produto (`ON DELETE RESTRICT`). |

O mínimo de um item por pedido é garantido pela regra da compra: a chave estrangeira assegura que cada item aponta para um pedido existente, e `POST /api/pedidos` rejeita carrinhos vazios antes mesmo de abrir a transação, gravando pedido e itens juntos no mesmo `COMMIT`.

---

## Restrições e índices do schema

Além das chaves primárias e estrangeiras, [`database/schema.sql`](../database/schema.sql) impõe diretamente no banco:

- **Restrições `CHECK` e `UNIQUE`**:
  - `usuarios.email`: `UNIQUE` (a API ainda trata condição de corrida SQLSTATE `23505` como `409 Conflict`).
  - `usuarios.role`: `DEFAULT 'cliente' CHECK (role IN ('cliente', 'admin'))`.
  - `produtos.preco`: `NUMERIC(10, 2) CHECK (preco >= 0)`.
  - `produtos.estoque`: `INTEGER DEFAULT 0 CHECK (estoque >= 0)`.
  - `pedidos.total`: `NUMERIC(10, 2) CHECK (total >= 0)` e `status VARCHAR(30) DEFAULT 'PENDENTE'`.
  - `itens_pedido.quantidade`: `INTEGER CHECK (quantidade > 0)` e `preco_unitario NUMERIC(10, 2) CHECK (preco_unitario >= 0)`.
- **Índices criados para as consultas do histórico**:
  - `idx_pedidos_criado_em` em `pedidos (criado_em DESC, id DESC)` atende à ordenação da lista administrativa.
  - `idx_pedidos_usuario_id` em `pedidos (usuario_id, criado_em DESC)` — acelera `GET /api/pedidos/meus`.
  - `idx_itens_pedido_pedido_id` em `itens_pedido (pedido_id)` — acelera o `JOIN` dos itens de cada pedido.

---

## Decisões implementadas no projeto

- **Cliente e administrador usam a mesma tabela (`usuarios`).** O campo `role` define a permissão (`'cliente'` ou `'admin'`). Todo cadastro via `POST /api/auth/cadastro` nasce como `cliente`, e o primeiro administrador é definido via SQL. Na aba Usuários, administradores podem alterar o perfil de outras contas. A API impede a alteração do próprio perfil e revalida o administrador durante a transação para evitar que duas alterações simultâneas removam todos os administradores.
- **O estoque fica no produto e tem proteção contra concorrência nos dois sentidos.**
  - Na **compra** (`POST /api/pedidos`), a API trava as linhas envolvidas com `SELECT ... ORDER BY id FOR UPDATE` dentro de uma transação, impede vender acima do disponível e só reduz o estoque no `COMMIT`.
  - Na **edição pelo Admin** (`PUT /api/produtos/:id`), o painel envia `estoqueEsperado` (valor visto ao abrir o formulário). Se uma compra alterou o estoque nesse intervalo, o `UPDATE` condicional não sobrescreve a venda e a API devolve `409` com `codigo: 'ESTOQUE_ALTERADO'`.
- **O carrinho fica no navegador até a finalização, mas só o banco define o valor cobrado.** O Angular envia `produtoId`, `quantidade` e `precoEsperado`. Na transação, a API consulta o preço atual no banco; se divergir de `precoEsperado`, desfaz com `ROLLBACK` e responde `409` com `codigo: 'PRECO_ALTERADO'`. Ao concluir, `itens_pedido.preco_unitario` grava o valor aplicado naquela venda: mesmo que o catálogo mude de preço depois, o histórico preserva o preço pago.
- **Produtos vendidos permanecem referenciáveis.** A chave estrangeira `itens_pedido.produto_id REFERENCES produtos(id) ON DELETE RESTRICT` impede excluir um produto vinculado a vendas. Em `DELETE /api/produtos/:id`, a API captura tanto o código PostgreSQL **`23503`** (violação de chave estrangeira) quanto **`23001`** (violação de restrição `RESTRICT`), retornando `409 Conflict` e orientando o administrador a zerar o estoque. O banco também restringe excluir um usuário que possua pedidos (`ON DELETE RESTRICT`); já apagar um pedido diretamente no banco remove seus itens em cascata (`ON DELETE CASCADE`).
- **Pedidos** começam como `PENDENTE` e seguem para `ENVIADO` e `ENTREGUE`. Só um pedido pendente pode passar a `CANCELADO`. O bloqueio do pedido e a reposição de estoque na mesma transação evitam devolver itens duas vezes. Pedidos antigos com status `FINALIZADO` permanecem no histórico sem alterações.

---

## Como a API de pedidos garante a integridade das compras

Todo o fluxo descrito abaixo já está implementado em [`backend/src/routes/pedidos.routes.ts`](../backend/src/routes/pedidos.routes.ts):

1. **Autenticação obrigatória**: o middleware `autenticar` valida o JWT e identifica `usuarioId = res.locals.usuario.id`, vinculando o pedido exclusivamente à conta autenticada.
2. **Validação prévia antes do banco**: rejeita carrinho vazio, IDs ou quantidades inválidas (`1..MAX_INT4`), preços esperados inválidos e soma de quantidades acima do limite antes de reservar uma conexão do pool.
3. **Bloqueio de linhas em ordem determinística (`FOR UPDATE`)**: abre transação (`BEGIN`) em uma conexão dedicada (`pool.connect()`) e executa `SELECT id, nome, preco, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`, impedindo que duas compras concorrentes vendam as mesmas unidades e evitando *deadlocks*.
4. **Conferência de existência, estoque e `precoEsperado`**: qualquer produto ausente (`404`), sem estoque suficiente (`409` com `disponivel`) ou com preço divergente (`409 PRECO_ALTERADO` com `precoAtual`) executa `ROLLBACK` imediato sem gravar nada.
5. **Gravação atômica com soma em centavos**: calcula o total em centavos inteiros (limitado a `MAX_CENTAVOS` para caber em `NUMERIC(10, 2)`), grava `pedidos`, grava cada linha em `itens_pedido` com `preco_unitario` do banco, baixa `estoque` e executa `COMMIT`. Qualquer falha aciona `ROLLBACK` e a conexão é sempre devolvida ao pool no `finally`.
6. **Histórico isolado por usuário**: `GET /api/pedidos/meus` filtra `WHERE p.usuario_id = $1` usando o ID do token, ordena do mais recente ao mais antigo (`ORDER BY p.criado_em DESC, p.id DESC`) e devolve os itens agregados com `precoUnitario` da data da compra.

---

## Carga inicial (`seed.sql`)

O script [`database/seed.sql`](../database/seed.sql) insere os 6 produtos iniciais (*Samambaia*, *Suculenta*, *Jiboia*, *Orquídea*, *Cacto* e *Espada-de-São-Jorge*) usando `WHERE NOT EXISTS` para poder ser executado mais de uma vez sem duplicar linhas. O arquivo também traz o comando SQL comentado para promover o primeiro administrador após o cadastro via API:

```sql
UPDATE usuarios SET role = 'admin' WHERE email = 'admin@plantbox.com';
```

---

## Onde conferir

- [Definição das tabelas, restrições e índices](../database/schema.sql)
- [Dados iniciais de exemplo do catálogo](../database/seed.sql)
- [Rotas de autenticação](../backend/src/routes/auth.routes.ts)
- [Rotas de produtos](../backend/src/routes/produtos.routes.ts)
- [Rotas de pedidos](../backend/src/routes/pedidos.routes.ts)
