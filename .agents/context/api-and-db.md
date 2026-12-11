# PlantBox — Contrato da API e Banco de Dados

## Estado Atual vs. Planejado

- **Implementado hoje** (mock em memória em `backend/src/data/produtos.ts`):
  - `GET /api/health` → `{ ok: true }`
  - `GET /api/produtos` → lista de produtos
  - `GET /api/produtos/:id` → produto por ID ou `404 { erro: 'Produto não encontrado' }`
- **Planejado para integração**: autenticação JWT, persistência no Supabase (Postgres), CRUD admin e pedidos.

## Contrato REST

### Autenticação
- `POST /api/auth/cadastro` — body: `{ nome, email, senha }` → cria usuário e retorna token + dados do usuário.
- `POST /api/auth/login` — body: `{ email, senha }` → valida credenciais e retorna `{ token, usuario }`.
- Rotas protegidas exigem header `Authorization: Bearer <token>`.
- Middlewares previstos: `autenticar` (usuário logado) e `somenteAdmin` (perfil administrador).

### Produtos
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
- `GET /api/produtos` — público
- `GET /api/produtos/:id` — público
- `POST /api/produtos` — admin (`autenticar` + `somenteAdmin`)
- `PUT /api/produtos/:id` — admin (`autenticar` + `somenteAdmin`)
- `DELETE /api/produtos/:id` — admin (`autenticar` + `somenteAdmin`)

### Pedidos
- `POST /api/pedidos` — autenticado. Body:
  ```json
  {
    "itens": [{ "produtoId": 1, "quantidade": 2 }]
  }
  ```
  Deve rodar em **transação**: validar estoque, calcular total usando preços do banco, gravar pedido (`status = 'FINALIZADO'`) + itens e debitar estoque.
- `GET /api/pedidos/meus` — autenticado. Lista pedidos do usuário logado com seus itens, ordenados do mais novo para o mais antigo.

## Banco de Dados (Supabase / PostgreSQL)

- Conexão via `DATABASE_URL` no `backend/.env` usando a URL do **Session Pooler** do Supabase.
- Variáveis esperadas em `backend/.env` (ver `backend/.env.example`): `PORT`, `DATABASE_URL`, `JWT_SECRET`.
- Entidades principais esperadas no `schema.sql`:
  - `usuarios` (`id`, `nome`, `email` único, `senha_hash`, `role`/admin, `criado_em`)
  - `produtos` (`id`, `nome`, `preco`, `imagem_url`, `estoque`)
  - `pedidos` (`id`, `usuario_id`, `total`, `status`, `criado_em`)
  - `itens_pedido` (`id`, `pedido_id`, `produto_id`, `quantidade`, `preco_unitario`)
