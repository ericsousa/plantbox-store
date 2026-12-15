-- PlantBox Store - Migração do ciclo de status em bancos que já têm a tabela pedidos.
-- Pode ser executada mais de uma vez em bancos existentes (idempotente).
-- Pedidos legados com status 'FINALIZADO' são preservados como estado terminal,
-- sem inventar envio ou entrega.

-- Aplica as alterações em uma transação, para evitar que só parte da migração seja confirmada.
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
