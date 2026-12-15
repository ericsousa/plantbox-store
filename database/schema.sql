-- PlantBox Store - Schema PostgreSQL (Neon)
-- Cria contas, catálogo, pedidos e seus itens, com restrições de integridade e índices de consulta.

-- UNIQUE protege o e-mail contra duplicatas, inclusive quando dois cadastros chegam juntos.
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'cliente' CHECK (role IN ('cliente', 'admin')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NUMERIC preserva o preço com duas casas decimais. O CHECK de estoque impede saldo negativo.
CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  preco NUMERIC(10, 2) NOT NULL CHECK (preco >= 0),
  imagem_url TEXT NOT NULL DEFAULT '',
  estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ON DELETE RESTRICT preserva o vínculo do pedido com a conta enquanto houver histórico.
CREATE TABLE IF NOT EXISTS pedidos (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDENTE'
    CONSTRAINT pedidos_status_check CHECK (
      status IN ('PENDENTE', 'ENVIADO', 'ENTREGUE', 'CANCELADO', 'FINALIZADO')
    ),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- O preço unitário registra o valor da venda mesmo após mudanças no catálogo.
-- Excluir um pedido remove seus itens em cascata. O produto continua protegido enquanto estiver ligado a um item.
CREATE TABLE IF NOT EXISTS itens_pedido (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario >= 0)
);

-- Índice para buscar os pedidos de uma conta em ordem de data.
CREATE INDEX IF NOT EXISTS idx_pedidos_usuario_id
  ON pedidos (usuario_id, criado_em DESC);

-- Índice para listar os pedidos mais recentes na administração, com desempate por ID.
CREATE INDEX IF NOT EXISTS idx_pedidos_criado_em
  ON pedidos (criado_em DESC, id DESC);

-- Índice para localizar os itens de cada pedido pelo vínculo usado no histórico.
CREATE INDEX IF NOT EXISTS idx_itens_pedido_pedido_id
  ON itens_pedido (pedido_id);
