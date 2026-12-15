-- PlantBox Store - Migração segura para ciclo de status dos pedidos
-- Pode ser executada mais de uma vez em bancos existentes (idempotente).
-- Pedidos legados com status 'FINALIZADO' são preservados como estado terminal,
-- sem inventar envio ou entrega.

BEGIN;

-- 1. Novos pedidos passam a ser criados com status PENDENTE.
ALTER TABLE pedidos
  ALTER COLUMN status SET DEFAULT 'PENDENTE';

-- 2. Restringe os valores aceitos na coluna status, preservando o legado FINALIZADO.
ALTER TABLE pedidos
  DROP CONSTRAINT IF EXISTS pedidos_status_check;

ALTER TABLE pedidos
  ADD CONSTRAINT pedidos_status_check
  CHECK (status IN ('PENDENTE', 'ENVIADO', 'ENTREGUE', 'CANCELADO', 'FINALIZADO'));

-- 3. Índice para a listagem administrativa de pedidos mais recentes primeiro.
CREATE INDEX IF NOT EXISTS idx_pedidos_criado_em
  ON pedidos (criado_em DESC, id DESC);

COMMIT;
