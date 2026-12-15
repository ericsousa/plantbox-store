// Testes HTTP das rotas do Express em uma porta local temporária. Os testes simulam consultas e transações do PostgreSQL.
// Com os retornos controlados, conferem respostas HTTP, parâmetros de consulta, ordem das operações e liberação da conexão.

import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import type { Express } from 'express';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Define o ambiente e o segredo de teste antes da importação do app, que assim não abre a porta de desenvolvimento.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-teste-plantbox';

let app: Express;
let pool: Pool;
let server: http.Server;
let baseUrl = '';

const tokenCliente = jwt.sign({ id: 10, isAdmin: false }, process.env.JWT_SECRET!);
const tokenAdmin = jwt.sign({ id: 1, isAdmin: true }, process.env.JWT_SECRET!);

function ehConsultaRoleAdmin(sql: string): boolean {
  return sql.trim() === 'SELECT role FROM usuarios WHERE id = $1';
}

// Monta um retorno no formato esperado pelo driver "pg" sem conectar ao banco real.
function resultadoQuery<T extends QueryResultRow>(rows: T[], rowCount = rows.length): QueryResult<T> {
  return {
    rows,
    rowCount,
    command: '',
    oid: 0,
    fields: [],
  };
}

// Simula um erro retornado pelo PostgreSQL com código SQLSTATE (ex.: 23505, 23503, 23001).
function erroPostgres(code: string, mensagem: string): Error & { code: string } {
  return Object.assign(new Error(mensagem), { code });
}

type MockQueryFn = (sql: string, params?: unknown[]) => Promise<QueryResult<QueryResultRow>>;

// Substitui pool.query apenas durante o teste atual (o mock é restaurado ao fim do teste).
function mockarPoolQuery(t: test.TestContext, fn: MockQueryFn): void {
  t.mock.method(pool, 'query', fn as unknown as Pool['query']);
}

// Substitui pool.query respondendo automaticamente como admin à checagem do middleware somenteAdmin.
function mockarPoolQueryComAdmin(t: test.TestContext, fn: MockQueryFn): void {
  mockarPoolQuery(t, async (sql, params) => {
    if (ehConsultaRoleAdmin(sql)) {
      return resultadoQuery([{ role: 'admin' }]);
    }
    return fn(sql, params);
  });
}

// Responde apenas à checagem do middleware somenteAdmin (útil para rotas que usam pool.connect).
function mockarAdminNoBanco(t: test.TestContext, role: 'admin' | 'cliente' | null = 'admin'): void {
  mockarPoolQuery(t, async (sql) => {
    if (ehConsultaRoleAdmin(sql)) {
      return resultadoQuery(role ? [{ role }] : []);
    }
    throw new Error(`Consulta inesperada em pool.query: ${sql}`);
  });
}

// Substitui pool.connect com um cliente falso para testar transações (BEGIN/COMMIT/ROLLBACK).
function mockarPoolConnect(
  t: test.TestContext,
  fn: MockQueryFn,
): { consultas: Array<{ sql: string; params?: unknown[] }>; liberado: () => boolean } {
  const consultas: Array<{ sql: string; params?: unknown[] }> = [];
  let clientLiberado = false;

  const clientFalso = {
    query: async (sql: string, params?: unknown[]) => {
      consultas.push({ sql, params });
      return fn(sql, params);
    },
    release: () => {
      clientLiberado = true;
    },
  } as unknown as PoolClient;

  t.mock.method(pool, 'connect', (async () => clientFalso) as unknown as Pool['connect']);

  return {
    consultas,
    liberado: () => clientLiberado,
  };
}

// Importa o app depois de preparar o ambiente. A porta 0 deixa o sistema escolher uma porta livre.
test.before(async () => {
  const serverMod = await import('../src/server');
  const dbMod = await import('../src/db');
  app = serverMod.default;
  pool = dbMod.pool;

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

// Fecha o servidor e encerra o pool para liberar os recursos da suíte.
test.after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await pool.end();
});

test('POST /api/pedidos rejeita item inválido misturado com válido sem abrir transação', async (t) => {
  let connectChamado = false;
  t.mock.method(pool, 'connect', async () => {
    connectChamado = true;
    throw new Error('Não deveria abrir conexão com o banco');
  });

  const casos = [
    [{ produtoId: 1, quantidade: 1 }, { produtoId: 0, quantidade: 1 }],
    [{ produtoId: 1, quantidade: 1 }, { produtoId: -2, quantidade: 1 }],
    [{ produtoId: 1, quantidade: 1 }, { produtoId: 'abc', quantidade: 1 }],
    [{ produtoId: 1, quantidade: 1 }, { produtoId: 2, quantidade: 0 }],
    [{ produtoId: 1, quantidade: 1 }, { produtoId: 2, quantidade: 1.5 }],
  ];

  for (const itens of casos) {
    const resp = await fetch(`${baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenCliente}`,
      },
      body: JSON.stringify({ itens }),
    });
    const body = await resp.json();
    assert.equal(resp.status, 400);
    assert.equal(typeof body.erro, 'string');
  }

  assert.equal(connectChamado, false);
});

test('GET/PUT/DELETE /api/produtos/:id rejeitam ID inválido com 400 e mantêm 404 para inexistente', async (t) => {
  let queries = 0;
  mockarPoolQueryComAdmin(t, async () => {
    queries++;
    return resultadoQuery([]);
  });

  for (const idInvalido of ['abc', '0', '-3', '1.5', '999999999999']) {
    const getResp = await fetch(`${baseUrl}/api/produtos/${idInvalido}`);
    assert.equal(getResp.status, 400);

    const putResp = await fetch(`${baseUrl}/api/produtos/${idInvalido}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ nome: 'Planta', preco: 10, estoque: 1 }),
    });
    assert.equal(putResp.status, 400);

    const delResp = await fetch(`${baseUrl}/api/produtos/${idInvalido}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    assert.equal(delResp.status, 400);
  }

  assert.equal(queries, 0);

  const notFound = await fetch(`${baseUrl}/api/produtos/999`);
  assert.equal(notFound.status, 404);
  assert.equal(queries, 1);
});

test('POST /api/produtos e POST /api/auth/cadastro rejeitam nomes só com espaços (400)', async (t) => {
  let queries = 0;
  mockarPoolQueryComAdmin(t, async () => {
    queries++;
    return resultadoQuery([]);
  });

  const respProd = await fetch(`${baseUrl}/api/produtos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ nome: '   ', preco: 20, estoque: 2 }),
  });
  assert.equal(respProd.status, 400);

  const respCadastro = await fetch(`${baseUrl}/api/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: '   ', email: 'novo@teste.com', senha: '123' }),
  });
  assert.equal(respCadastro.status, 400);

  assert.equal(queries, 0);
});

test('JSON malformado devolve 400 em vez de 500', async () => {
  const resp = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email": "quebrado"',
  });
  const body = await resp.json();
  assert.equal(resp.status, 400);
  assert.equal(body.erro, 'JSON inválido no corpo da requisição');
});

test('POST /api/auth/cadastro trata conflito 23505 no INSERT como 409', async (t) => {
  let chamada = 0;
  mockarPoolQuery(t, async () => {
    chamada++;
    if (chamada === 1) return resultadoQuery([]);
    throw erroPostgres('23505', 'duplicate key');
  });

  const resp = await fetch(`${baseUrl}/api/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Maria', email: 'maria@teste.com', senha: '123' }),
  });
  const body = await resp.json();
  assert.equal(resp.status, 409);
  assert.equal(body.erro, 'Este e-mail já está cadastrado');
});

test('POST /api/pedidos com precoEsperado igual ao banco confirma a compra (201), faz COMMIT e baixa o estoque', async (t) => {
  const criadoEm = '2026-04-15T12:00:00.000Z';

  // Simula passo a passo as consultas executadas dentro da transação de compra.
  const transacao = mockarPoolConnect(t, async (sql) => {
    if (sql.startsWith('SELECT id, nome, preco, estoque FROM produtos')) {
      return resultadoQuery([{ id: 7, nome: 'Monstera', preco: '89.90', estoque: 5 }]);
    }
    if (sql.startsWith('INSERT INTO pedidos')) {
      return resultadoQuery([{ id: 42, status: 'PENDENTE', criado_em: criadoEm }]);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/pedidos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenCliente}`,
    },
    body: JSON.stringify({
      itens: [{ produtoId: 7, quantidade: 2, precoEsperado: 89.9 }],
    }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 201);
  assert.deepEqual(body, {
    id: 42,
    total: 179.8,
    status: 'PENDENTE',
    criadoEm,
  });

  const insertPedido = transacao.consultas.find((c) => c.sql.startsWith('INSERT INTO pedidos'));
  assert.ok(insertPedido, 'Deveria executar o INSERT INTO pedidos');
  assert.deepEqual(insertPedido.params, [10, 179.8, 'PENDENTE']);

  const comandos = transacao.consultas.map((c) => c.sql);
  assert.equal(comandos[0], 'BEGIN');
  assert.ok(comandos.includes('COMMIT'), 'Deveria finalizar a transação com COMMIT');
  assert.ok(!comandos.includes('ROLLBACK'), 'Não deveria chamar ROLLBACK em pedido válido');

  const baixaEstoque = transacao.consultas.find((c) =>
    c.sql.startsWith('UPDATE produtos SET estoque = estoque - $1 WHERE id = $2'),
  );
  assert.ok(baixaEstoque, 'Deveria executar o UPDATE de baixa de estoque');
  assert.deepEqual(baixaEstoque.params, [2, 7]);
  assert.equal(transacao.liberado(), true);
});

test('POST /api/pedidos com precoEsperado diferente do banco faz ROLLBACK e devolve 409 PRECO_ALTERADO', async (t) => {
  const transacao = mockarPoolConnect(t, async (sql) => {
    if (sql.startsWith('SELECT id, nome, preco, estoque FROM produtos')) {
      return resultadoQuery([{ id: 7, nome: 'Monstera', preco: '95.00', estoque: 5 }]);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/pedidos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenCliente}`,
    },
    body: JSON.stringify({
      itens: [{ produtoId: 7, quantidade: 1, precoEsperado: 89.9 }],
    }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 409);
  assert.equal(body.codigo, 'PRECO_ALTERADO');
  assert.equal(body.produtoId, 7);
  assert.equal(body.precoAtual, 95);
  assert.equal(typeof body.erro, 'string');

  const comandos = transacao.consultas.map((c) => c.sql);
  assert.equal(comandos[0], 'BEGIN');
  assert.ok(comandos.includes('ROLLBACK'), 'Deveria desfazer a transação com ROLLBACK');
  assert.ok(!comandos.includes('COMMIT'), 'Não deveria confirmar a transação');
  assert.ok(
    !comandos.some((sql) => sql.startsWith('INSERT INTO') || sql.startsWith('UPDATE produtos')),
    'Não deveria inserir pedido nem baixar estoque quando o preço mudou',
  );
  assert.equal(transacao.liberado(), true);
});

test('PUT /api/produtos/:id com estoqueEsperado igual ao banco atualiza o produto (200)', async (t) => {
  const produtoAtualizado = {
    id: 3,
    nome: 'Zamioculca',
    preco: 64.5,
    imagemUrl: 'https://exemplo.com/zamioculca.jpg',
    estoque: 12,
  };
  let parametrosEnviados: unknown[] | undefined;
  let queries = 0;

  mockarPoolQueryComAdmin(t, async (_sql, params) => {
    queries++;
    parametrosEnviados = params;
    return resultadoQuery([produtoAtualizado]);
  });

  const resp = await fetch(`${baseUrl}/api/produtos/3`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({
      nome: 'Zamioculca',
      preco: 64.5,
      imagemUrl: 'https://exemplo.com/zamioculca.jpg',
      estoque: 12,
      estoqueEsperado: 8,
    }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 200);
  assert.deepEqual(body, produtoAtualizado);
  assert.equal(queries, 1);
  // $6 na query UPDATE corresponde ao estoqueEsperado usado no controle otimista.
  assert.equal(parametrosEnviados?.[5], 8);
});

test('PUT /api/produtos/:id com estoqueEsperado divergente devolve 409 ESTOQUE_ALTERADO quando o produto existe', async (t) => {
  let chamada = 0;

  mockarPoolQueryComAdmin(t, async () => {
    chamada++;
    // 1ª consulta (UPDATE condicional): não altera nenhuma linha pois o estoque mudou.
    if (chamada === 1) return resultadoQuery([]);
    // 2ª consulta (SELECT de verificação): confirma que o produto ainda existe no banco.
    return resultadoQuery([{ estoque: 4 }]);
  });

  const resp = await fetch(`${baseUrl}/api/produtos/3`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({
      nome: 'Zamioculca',
      preco: 64.5,
      estoque: 12,
      estoqueEsperado: 8,
    }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 409);
  assert.equal(body.codigo, 'ESTOQUE_ALTERADO');
  assert.equal(typeof body.erro, 'string');
  assert.equal(chamada, 2);
});

test('DELETE /api/produtos/:id devolve 409 para erros de integridade 23503 e 23001 do PostgreSQL', async (t) => {
  for (const codigoPg of ['23503', '23001']) {
    mockarPoolQueryComAdmin(t, async () => {
      throw erroPostgres(codigoPg, `violação de integridade ${codigoPg}`);
    });

    const resp = await fetch(`${baseUrl}/api/produtos/5`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const body = await resp.json();

    assert.equal(resp.status, 409);
    assert.equal(body.erro, 'Este produto já foi vendido e não pode ser excluído. Zere o estoque.');
  }
});

test('POST /api/auth/cadastro rejeita nome com mais de 120 caracteres ou e-mail com mais de 180 caracteres (400)', async (t) => {
  let queries = 0;
  mockarPoolQuery(t, async () => {
    queries++;
    return resultadoQuery([]);
  });

  const nomeGrande = 'A'.repeat(121);
  const respNome = await fetch(`${baseUrl}/api/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: nomeGrande, email: 'cliente@teste.com', senha: '123' }),
  });
  const bodyNome = await respNome.json();
  assert.equal(respNome.status, 400);
  assert.equal(typeof bodyNome.erro, 'string');

  const emailGrande = `${'a'.repeat(171)}@teste.com`; // 171 + 10 = 181 caracteres
  const respEmail = await fetch(`${baseUrl}/api/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Maria', email: emailGrande, senha: '123' }),
  });
  const bodyEmail = await respEmail.json();
  assert.equal(respEmail.status, 400);
  assert.equal(typeof bodyEmail.erro, 'string');

  assert.equal(queries, 0);
});

test('POST /api/produtos rejeita nome com mais de 150 caracteres ou preço com 3 casas decimais (400)', async (t) => {
  let queries = 0;
  mockarPoolQueryComAdmin(t, async () => {
    queries++;
    return resultadoQuery([]);
  });

  const respNomeGrande = await fetch(`${baseUrl}/api/produtos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ nome: 'P'.repeat(151), preco: 45.9, estoque: 3 }),
  });
  const bodyNome = await respNomeGrande.json();
  assert.equal(respNomeGrande.status, 400);
  assert.equal(typeof bodyNome.erro, 'string');

  const respPrecoTresCasas = await fetch(`${baseUrl}/api/produtos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ nome: 'Samambaia', preco: 19.999, estoque: 3 }),
  });
  const bodyPreco = await respPrecoTresCasas.json();
  assert.equal(respPrecoTresCasas.status, 400);
  assert.equal(typeof bodyPreco.erro, 'string');

  assert.equal(queries, 0);
});

test('POST /api/auth/cadastro ignora role enviado no corpo e sempre cria cliente', async (t) => {
  let sqlInsert = '';
  let chamada = 0;

  mockarPoolQuery(t, async (sql) => {
    chamada++;
    if (chamada === 1) return resultadoQuery([]);
    sqlInsert = sql;
    return resultadoQuery([
      {
        id: 22,
        nome: 'Carlos',
        email: 'carlos@teste.com',
        role: 'cliente',
        senha_hash: 'hash-falso',
      },
    ]);
  });

  const resp = await fetch(`${baseUrl}/api/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Carlos',
      email: 'carlos@teste.com',
      senha: '123',
      role: 'admin',
      isAdmin: true,
    }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 201);
  assert.equal(body.usuario.isAdmin, false);
  assert.match(sqlInsert.toLowerCase(), /'cliente'/);
});

test('GET /api/pedidos exige admin (401/403) e retorna lista com cliente e itens (200)', async (t) => {
  let queries = 0;
  let sqlExecutado = '';
  const pedidosMock = [
    {
      id: 15,
      total: 89.7,
      status: 'PENDENTE',
      criadoEm: '2026-04-20T10:00:00.000Z',
      cliente: { id: 10, nome: 'Maria Silva', email: 'maria@teste.com' },
      itens: [
        {
          produtoId: 1,
          nome: 'Samambaia',
          imagemUrl: 'https://placehold.co/300x200?text=Samambaia',
          quantidade: 3,
          precoUnitario: 29.9,
        },
      ],
    },
  ];

  mockarPoolQueryComAdmin(t, async (sql) => {
    queries++;
    sqlExecutado = sql;
    return resultadoQuery(pedidosMock);
  });

  const semToken = await fetch(`${baseUrl}/api/pedidos`);
  assert.equal(semToken.status, 401);

  const comoCliente = await fetch(`${baseUrl}/api/pedidos`, {
    headers: { Authorization: `Bearer ${tokenCliente}` },
  });
  assert.equal(comoCliente.status, 403);
  assert.equal(queries, 0);

  const comoAdmin = await fetch(`${baseUrl}/api/pedidos`, {
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  const body = await comoAdmin.json();

  assert.equal(comoAdmin.status, 200);
  assert.deepEqual(body, pedidosMock);
  assert.equal(queries, 1);
  assert.match(sqlExecutado, /JOIN usuarios u ON u\.id = p\.usuario_id/);
  assert.ok(!sqlExecutado.includes('senha_hash'));
});

test('PATCH /api/pedidos/:id/status exige admin e valida ID e status antes de abrir transação', async (t) => {
  let connectChamado = false;
  mockarAdminNoBanco(t, 'admin');
  t.mock.method(pool, 'connect', async () => {
    connectChamado = true;
    throw new Error('Não deveria abrir conexão com o banco');
  });

  const semToken = await fetch(`${baseUrl}/api/pedidos/1/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'ENVIADO' }),
  });
  assert.equal(semToken.status, 401);

  const comoCliente = await fetch(`${baseUrl}/api/pedidos/1/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenCliente}`,
    },
    body: JSON.stringify({ status: 'ENVIADO' }),
  });
  assert.equal(comoCliente.status, 403);

  for (const idInvalido of ['abc', '0', '-5', '999999999999']) {
    const resp = await fetch(`${baseUrl}/api/pedidos/${idInvalido}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ status: 'ENVIADO' }),
    });
    assert.equal(resp.status, 400);
  }

  for (const statusInvalido of [undefined, '', 'PENDENTE', 'FINALIZADO', 'DESCONHECIDO', 123]) {
    const resp = await fetch(`${baseUrl}/api/pedidos/1/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ status: statusInvalido }),
    });
    assert.equal(resp.status, 400);
  }

  assert.equal(connectChamado, false);
});

test('PATCH /api/pedidos/:id/status devolve 404 com ROLLBACK quando pedido não existe', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const transacao = mockarPoolConnect(t, async () => resultadoQuery([]));

  const resp = await fetch(`${baseUrl}/api/pedidos/999/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ status: 'ENVIADO' }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 404);
  assert.equal(body.erro, 'Pedido não encontrado');
  assert.ok(transacao.consultas.some((c) => c.sql.includes('FOR UPDATE')));
  assert.ok(transacao.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(transacao.liberado(), true);
});

test('PATCH /api/pedidos/:id/status permite PENDENTE -> ENVIADO e ENVIADO -> ENTREGUE sem alterar estoque', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const cenarios = [
    { atual: 'PENDENTE', proximo: 'ENVIADO' },
    { atual: 'ENVIADO', proximo: 'ENTREGUE' },
  ];

  for (const { atual, proximo } of cenarios) {
    const transacao = mockarPoolConnect(t, async (sql) => {
      if (sql.startsWith('SELECT id, status FROM pedidos')) {
        return resultadoQuery([{ id: 12, status: atual }]);
      }
      if (sql.startsWith('UPDATE pedidos SET status = $1')) {
        return resultadoQuery([{ id: 12, status: proximo }]);
      }
      return resultadoQuery([]);
    });

    const resp = await fetch(`${baseUrl}/api/pedidos/12/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ status: proximo }),
    });
    const body = await resp.json();

    assert.equal(resp.status, 200);
    assert.deepEqual(body, { id: 12, status: proximo });

    const comandos = transacao.consultas.map((c) => c.sql);
    assert.equal(comandos[0], 'BEGIN');
    assert.ok(comandos.includes('COMMIT'));
    assert.ok(!comandos.includes('ROLLBACK'));
    assert.ok(!comandos.some((sql) => sql.startsWith('UPDATE produtos')));
    assert.equal(transacao.liberado(), true);
  }
});

test('PATCH /api/pedidos/:id/status em PENDENTE -> CANCELADO repõe estoque atomicamente com bloqueio FOR UPDATE', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const transacao = mockarPoolConnect(t, async (sql) => {
    if (sql.startsWith('SELECT id, status FROM pedidos')) {
      return resultadoQuery([{ id: 20, status: 'PENDENTE' }]);
    }
    if (sql.startsWith('UPDATE pedidos SET status = $1')) {
      return resultadoQuery([{ id: 20, status: 'CANCELADO' }]);
    }
    if (sql.includes('FROM itens_pedido')) {
      return resultadoQuery([
        { produto_id: 2, quantidade: '3' },
        { produto_id: 5, quantidade: '1' },
      ]);
    }
    if (sql.startsWith('SELECT id, estoque FROM produtos')) {
      return resultadoQuery([
        { id: 2, estoque: 4 },
        { id: 5, estoque: 10 },
      ]);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/pedidos/20/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ status: 'CANCELADO' }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 200);
  assert.deepEqual(body, { id: 20, status: 'CANCELADO' });

  const comandos = transacao.consultas.map((c) => c.sql);
  assert.equal(comandos[0], 'BEGIN');
  assert.ok(comandos.some((sql) => sql.includes('FROM pedidos WHERE id = $1 FOR UPDATE')));
  assert.ok(comandos.some((sql) => sql.includes('FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE')));
  assert.ok(comandos.includes('COMMIT'));
  assert.ok(!comandos.includes('ROLLBACK'));

  const reposicoes = transacao.consultas.filter((c) =>
    c.sql.startsWith('UPDATE produtos SET estoque = estoque + $1 WHERE id = $2'),
  );
  assert.equal(reposicoes.length, 2);
  assert.deepEqual(reposicoes[0].params, [3, 2]);
  assert.deepEqual(reposicoes[1].params, [1, 5]);
  assert.equal(transacao.liberado(), true);
});

test('PATCH /api/pedidos/:id/status bloqueia transições inválidas, dupla reposição e legado FINALIZADO com 409', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const invalidas = [
    { atual: 'PENDENTE', tentativa: 'ENTREGUE' },
    { atual: 'ENVIADO', tentativa: 'CANCELADO' },
    { atual: 'ENVIADO', tentativa: 'ENVIADO' },
    { atual: 'ENTREGUE', tentativa: 'ENVIADO' },
    { atual: 'ENTREGUE', tentativa: 'CANCELADO' },
    { atual: 'CANCELADO', tentativa: 'CANCELADO' },
    { atual: 'CANCELADO', tentativa: 'ENVIADO' },
    { atual: 'FINALIZADO', tentativa: 'ENVIADO' },
    { atual: 'FINALIZADO', tentativa: 'ENTREGUE' },
    { atual: 'FINALIZADO', tentativa: 'CANCELADO' },
  ];

  for (const { atual, tentativa } of invalidas) {
    const transacao = mockarPoolConnect(t, async (sql) => {
      if (sql.startsWith('SELECT id, status FROM pedidos')) {
        return resultadoQuery([{ id: 30, status: atual }]);
      }
      return resultadoQuery([]);
    });

    const resp = await fetch(`${baseUrl}/api/pedidos/30/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ status: tentativa }),
    });
    const body = await resp.json();

    assert.equal(resp.status, 409, `Deveria rejeitar ${atual} -> ${tentativa}`);
    assert.equal(typeof body.erro, 'string');

    const comandos = transacao.consultas.map((c) => c.sql);
    assert.ok(comandos.includes('ROLLBACK'));
    assert.ok(!comandos.includes('COMMIT'));
    assert.ok(!comandos.some((sql) => sql.startsWith('UPDATE ')));
    assert.equal(transacao.liberado(), true);
  }
});

test('PATCH /api/pedidos/:id/status faz ROLLBACK e devolve 409 se a reposição exceder MAX_INT4', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const transacao = mockarPoolConnect(t, async (sql) => {
    if (sql.startsWith('SELECT id, status FROM pedidos')) {
      return resultadoQuery([{ id: 21, status: 'PENDENTE' }]);
    }
    if (sql.startsWith('UPDATE pedidos SET status = $1')) {
      return resultadoQuery([{ id: 21, status: 'CANCELADO' }]);
    }
    if (sql.includes('FROM itens_pedido')) {
      return resultadoQuery([{ produto_id: 2, quantidade: '5' }]);
    }
    if (sql.startsWith('SELECT id, estoque FROM produtos')) {
      return resultadoQuery([{ id: 2, estoque: 2_147_483_647 }]);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/pedidos/21/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ status: 'CANCELADO' }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 409);
  assert.equal(typeof body.erro, 'string');
  assert.ok(transacao.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.ok(!transacao.consultas.some((c) => c.sql === 'COMMIT'));
  assert.ok(!transacao.consultas.some((c) => c.sql.startsWith('UPDATE produtos')));
  assert.equal(transacao.liberado(), true);
});

test('GET /api/usuarios exige admin (401/403) e retorna lista {id,nome,email,role} sem senha_hash', async (t) => {
  let queries = 0;
  let sqlExecutado = '';
  const usuariosMock = [
    { id: 1, nome: 'Admin', email: 'admin@plantbox.com', role: 'admin' },
    { id: 2, nome: 'Maria', email: 'maria@teste.com', role: 'cliente' },
  ];

  mockarPoolQueryComAdmin(t, async (sql) => {
    queries++;
    sqlExecutado = sql;
    return resultadoQuery(usuariosMock);
  });

  const semToken = await fetch(`${baseUrl}/api/usuarios`);
  assert.equal(semToken.status, 401);

  const comoCliente = await fetch(`${baseUrl}/api/usuarios`, {
    headers: { Authorization: `Bearer ${tokenCliente}` },
  });
  assert.equal(comoCliente.status, 403);
  assert.equal(queries, 0);

  const comoAdmin = await fetch(`${baseUrl}/api/usuarios`, {
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  const body = await comoAdmin.json();

  assert.equal(comoAdmin.status, 200);
  assert.deepEqual(body, usuariosMock);
  assert.equal(queries, 1);
  assert.ok(!sqlExecutado.includes('senha_hash'));
});

test('somenteAdmin revoga imediatamente token admin antigo (403) em todas as rotas administrativas', async (t) => {
  let connectChamado = false;
  t.mock.method(pool, 'connect', async () => {
    connectChamado = true;
    throw new Error('Não deveria abrir conexão com o banco para admin revogado');
  });

  const rotasAdmin: Array<{ method: string; path: string; body?: unknown }> = [
    { method: 'POST', path: '/api/produtos', body: { nome: 'Planta', preco: 10, estoque: 1 } },
    { method: 'PUT', path: '/api/produtos/1', body: { nome: 'Planta', preco: 10, estoque: 1 } },
    { method: 'DELETE', path: '/api/produtos/1' },
    { method: 'GET', path: '/api/pedidos' },
    { method: 'PATCH', path: '/api/pedidos/1/status', body: { status: 'ENVIADO' } },
    { method: 'GET', path: '/api/usuarios' },
    { method: 'PATCH', path: '/api/usuarios/2/role', body: { role: 'admin' } },
  ];

  // Testa tanto usuário rebaixado para cliente quanto conta removida no banco.
  for (const perfilAtual of ['cliente', null] as const) {
    let consultasRota = 0;
    let consultasAuth = 0;

    mockarPoolQuery(t, async (sql, params) => {
      if (ehConsultaRoleAdmin(sql)) {
        consultasAuth++;
        assert.deepEqual(params, [1]);
        return resultadoQuery(perfilAtual ? [{ role: perfilAtual }] : []);
      }
      consultasRota++;
      return resultadoQuery([]);
    });

    for (const rota of rotasAdmin) {
      const resp = await fetch(`${baseUrl}${rota.path}`, {
        method: rota.method,
        headers: {
          ...(rota.body ? { 'Content-Type': 'application/json' } : {}),
          Authorization: `Bearer ${tokenAdmin}`,
        },
        ...(rota.body ? { body: JSON.stringify(rota.body) } : {}),
      });
      const body = await resp.json();
      assert.equal(resp.status, 403, `Esperava 403 em ${rota.method} ${rota.path} para perfil=${String(perfilAtual)}`);
      assert.equal(body.erro, 'Acesso permitido só para administradores');
    }

    assert.equal(consultasAuth, rotasAdmin.length);
    assert.equal(consultasRota, 0);
  }

  assert.equal(connectChamado, false);
});

test('somenteAdmin continua exigindo novo login após promoção (token antigo de cliente devolve 403 sem consultar banco)', async (t) => {
  let queries = 0;
  mockarPoolQuery(t, async () => {
    queries++;
    return resultadoQuery([{ role: 'admin' }]);
  });

  const resp = await fetch(`${baseUrl}/api/usuarios`, {
    headers: { Authorization: `Bearer ${tokenCliente}` },
  });
  const body = await resp.json();

  assert.equal(resp.status, 403);
  assert.equal(body.erro, 'Acesso permitido só para administradores');
  assert.equal(queries, 0);
});

test('PATCH /api/usuarios/:id/role exige admin, valida ID/role e bloqueia alterar a própria conta sem abrir transação', async (t) => {
  let connectChamado = false;
  mockarAdminNoBanco(t, 'admin');
  t.mock.method(pool, 'connect', async () => {
    connectChamado = true;
    throw new Error('Não deveria abrir conexão com o banco');
  });

  const semToken = await fetch(`${baseUrl}/api/usuarios/2/role`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(semToken.status, 401);

  const comoCliente = await fetch(`${baseUrl}/api/usuarios/2/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenCliente}`,
    },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(comoCliente.status, 403);

  for (const idInvalido of ['abc', '0', '-1', '999999999999']) {
    const resp = await fetch(`${baseUrl}/api/usuarios/${idInvalido}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.equal(resp.status, 400);
  }

  for (const roleInvalido of ['gerente', 'ADMIN', '', undefined, null, 123]) {
    const resp = await fetch(`${baseUrl}/api/usuarios/2/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ role: roleInvalido }),
    });
    const body = await resp.json();
    assert.equal(resp.status, 400);
    assert.equal(typeof body.erro, 'string');
  }

  // Bloqueia alterar a própria conta (tanto para rebaixar quanto para promover).
  for (const roleProprio of ['cliente', 'admin']) {
    const resp = await fetch(`${baseUrl}/api/usuarios/1/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ role: roleProprio }),
    });
    const body = await resp.json();
    assert.equal(resp.status, 400);
    assert.equal(body.erro, 'Não é permitido alterar o perfil da própria conta');
  }

  assert.equal(connectChamado, false);
});

test('PATCH /api/usuarios/:id/role promove cliente e rebaixa outro admin travando ator e alvo em ordem na transação', async (t) => {
  mockarAdminNoBanco(t, 'admin');

  // 1. Promoção: admin 1 promove cliente 5 -> trava [1, 5] em ordem crescente
  const txPromocao = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 1, role: 'admin' },
        { id: 5, role: 'cliente' },
      ]);
    }
    if (sql.includes('UPDATE usuarios')) {
      return resultadoQuery([{ id: 5, nome: 'João', email: 'joao@teste.com', role: 'admin' }]);
    }
    return resultadoQuery([]);
  });

  const promovido = await fetch(`${baseUrl}/api/usuarios/5/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ role: 'admin' }),
  });
  const bodyPromovido = await promovido.json();

  assert.equal(promovido.status, 200);
  assert.deepEqual(bodyPromovido, { id: 5, nome: 'João', email: 'joao@teste.com', role: 'admin' });

  const lockPromocao = txPromocao.consultas.find((c) => c.sql.includes('FOR UPDATE'));
  assert.ok(lockPromocao, 'Deveria travar ator e alvo com FOR UPDATE');
  assert.match(lockPromocao.sql, /ORDER BY id\s+FOR UPDATE/);
  assert.deepEqual(lockPromocao.params, [[1, 5]]);
  assert.equal(txPromocao.consultas[0].sql, 'BEGIN');
  assert.ok(txPromocao.consultas.some((c) => c.sql === 'COMMIT'));
  assert.ok(!txPromocao.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txPromocao.liberado(), true);

  // 2. Rebaixamento: admin 5 rebaixa admin 2 -> trava [2, 5] (sempre menor ID primeiro)
  const tokenAdmin5 = jwt.sign({ id: 5, isAdmin: true }, process.env.JWT_SECRET!);
  const txRebaixamento = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 2, role: 'admin' },
        { id: 5, role: 'admin' },
      ]);
    }
    if (sql.includes('UPDATE usuarios')) {
      return resultadoQuery([{ id: 2, nome: 'Ana', email: 'ana@teste.com', role: 'cliente' }]);
    }
    return resultadoQuery([]);
  });

  const rebaixado = await fetch(`${baseUrl}/api/usuarios/2/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin5}`,
    },
    body: JSON.stringify({ role: 'cliente' }),
  });
  const bodyRebaixado = await rebaixado.json();

  assert.equal(rebaixado.status, 200);
  assert.deepEqual(bodyRebaixado, { id: 2, nome: 'Ana', email: 'ana@teste.com', role: 'cliente' });

  const lockRebaixamento = txRebaixamento.consultas.find((c) => c.sql.includes('FOR UPDATE'));
  assert.ok(lockRebaixamento, 'Deveria travar ator e alvo com FOR UPDATE');
  assert.deepEqual(lockRebaixamento.params, [[2, 5]]);
  const updateRebaixamento = txRebaixamento.consultas.find((c) => c.sql.includes('UPDATE usuarios'));
  assert.deepEqual(updateRebaixamento?.params, ['cliente', 2, 'admin']);
  assert.ok(txRebaixamento.consultas.some((c) => c.sql === 'COMMIT'));
  assert.ok(!txRebaixamento.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txRebaixamento.liberado(), true);
});

test('PATCH /api/usuarios/:id/role revalida o ator após FOR UPDATE para impedir remoção concorrente do último admin (403)', async (t) => {
  // Simula corrida: no middleware o ator 2 ainda era admin, mas ao travar [1, 2] o admin 1 já havia rebaixado o ator 2.
  mockarAdminNoBanco(t, 'admin');
  const tokenAdmin2 = jwt.sign({ id: 2, isAdmin: true }, process.env.JWT_SECRET!);

  const transacao = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 1, role: 'admin' },
        { id: 2, role: 'cliente' },
      ]);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/usuarios/1/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin2}`,
    },
    body: JSON.stringify({ role: 'cliente' }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 403);
  assert.equal(body.erro, 'Acesso permitido só para administradores');

  const comandos = transacao.consultas.map((c) => c.sql);
  assert.equal(comandos[0], 'BEGIN');
  assert.ok(comandos.includes('ROLLBACK'));
  assert.ok(!comandos.includes('COMMIT'));
  assert.ok(!comandos.some((sql) => sql.includes('UPDATE usuarios')));
  assert.equal(transacao.liberado(), true);
});

test('PATCH /api/usuarios/:id/role trata usuário inexistente (404) e perfil já igual (409) com ROLLBACK', async (t) => {
  mockarAdminNoBanco(t, 'admin');

  // 1. Usuário alvo inexistente -> 404
  const txInexistente = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([{ id: 1, role: 'admin' }]);
    }
    return resultadoQuery([]);
  });

  const inexistente = await fetch(`${baseUrl}/api/usuarios/999/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ role: 'admin' }),
  });
  const bodyInexistente = await inexistente.json();
  assert.equal(inexistente.status, 404);
  assert.equal(bodyInexistente.erro, 'Usuário não encontrado');
  assert.ok(txInexistente.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txInexistente.liberado(), true);

  // 2. Alvo já é admin -> 409
  const txJaAdmin = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 1, role: 'admin' },
        { id: 2, role: 'admin' },
      ]);
    }
    return resultadoQuery([]);
  });

  const jaAdmin = await fetch(`${baseUrl}/api/usuarios/2/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ role: 'admin' }),
  });
  const bodyJaAdmin = await jaAdmin.json();
  assert.equal(jaAdmin.status, 409);
  assert.equal(bodyJaAdmin.erro, 'Este usuário já é administrador');
  assert.ok(txJaAdmin.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txJaAdmin.liberado(), true);

  // 3. Alvo já é cliente -> 409
  const txJaCliente = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 1, role: 'admin' },
        { id: 3, role: 'cliente' },
      ]);
    }
    return resultadoQuery([]);
  });

  const jaCliente = await fetch(`${baseUrl}/api/usuarios/3/role`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAdmin}`,
    },
    body: JSON.stringify({ role: 'cliente' }),
  });
  const bodyJaCliente = await jaCliente.json();
  assert.equal(jaCliente.status, 409);
  assert.equal(bodyJaCliente.erro, 'Este usuário já é cliente');
  assert.ok(txJaCliente.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txJaCliente.liberado(), true);
});

test('DELETE /api/usuarios/:id exige admin, valida ID e bloqueia excluir a própria conta sem abrir transação', async (t) => {
  let connectChamado = false;
  mockarAdminNoBanco(t, 'admin');
  t.mock.method(pool, 'connect', async () => {
    connectChamado = true;
    throw new Error('Não deveria abrir conexão com o banco');
  });

  const semToken = await fetch(`${baseUrl}/api/usuarios/2`, { method: 'DELETE' });
  assert.equal(semToken.status, 401);

  const comoCliente = await fetch(`${baseUrl}/api/usuarios/2`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenCliente}` },
  });
  assert.equal(comoCliente.status, 403);

  for (const idInvalido of ['abc', '0', '-1', '999999999999']) {
    const resp = await fetch(`${baseUrl}/api/usuarios/${idInvalido}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    assert.equal(resp.status, 400);
  }

  const propriaConta = await fetch(`${baseUrl}/api/usuarios/1`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  const bodyPropria = await propriaConta.json();
  assert.equal(propriaConta.status, 400);
  assert.equal(bodyPropria.erro, 'Não é permitido excluir a própria conta');

  assert.equal(connectChamado, false);
});

test('DELETE /api/usuarios/:id exclui conta sem pedidos travando ator e alvo em ordem na transação (204)', async (t) => {
  mockarAdminNoBanco(t, 'admin');
  const tokenAdmin5 = jwt.sign({ id: 5, isAdmin: true }, process.env.JWT_SECRET!);

  const tx = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 2, role: 'cliente' },
        { id: 5, role: 'admin' },
      ]);
    }
    if (sql.includes('DELETE FROM usuarios')) {
      return resultadoQuery([], 1);
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/usuarios/2`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenAdmin5}` },
  });

  assert.equal(resp.status, 204);
  const lock = tx.consultas.find((c) => c.sql.includes('FOR UPDATE'));
  assert.ok(lock, 'Deveria travar ator e alvo com FOR UPDATE');
  assert.deepEqual(lock.params, [[2, 5]]);
  assert.ok(tx.consultas.some((c) => c.sql.includes('DELETE FROM usuarios') && c.params?.[0] === 2));
  assert.equal(tx.consultas[0].sql, 'BEGIN');
  assert.ok(tx.consultas.some((c) => c.sql === 'COMMIT'));
  assert.ok(!tx.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(tx.liberado(), true);
});

test('DELETE /api/usuarios/:id bloqueia usuário com pedidos (23503/23001 -> 409), trata 404 e revalida ator (403)', async (t) => {
  mockarAdminNoBanco(t, 'admin');

  // 1. Usuário com pedidos vinculados (23503 e 23001) -> 409 com ROLLBACK
  for (const codigo of ['23503', '23001']) {
    const tx = mockarPoolConnect(t, async (sql) => {
      if (sql.includes('FOR UPDATE')) {
        return resultadoQuery([
          { id: 1, role: 'admin' },
          { id: 4, role: 'cliente' },
        ]);
      }
      if (sql.includes('DELETE FROM usuarios')) {
        throw erroPostgres(codigo, 'violates foreign key constraint pedidos_usuario_id_fkey');
      }
      return resultadoQuery([]);
    });

    const resp = await fetch(`${baseUrl}/api/usuarios/4`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const body = await resp.json();

    assert.equal(resp.status, 409);
    assert.equal(body.erro, 'Este usuário possui pedidos e não pode ser excluído.');
    assert.ok(tx.consultas.some((c) => c.sql === 'ROLLBACK'));
    assert.ok(!tx.consultas.some((c) => c.sql === 'COMMIT'));
    assert.equal(tx.liberado(), true);
  }

  // 2. Usuário inexistente -> 404
  const txInexistente = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([{ id: 1, role: 'admin' }]);
    }
    return resultadoQuery([]);
  });

  const inexistente = await fetch(`${baseUrl}/api/usuarios/999`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  const bodyInexistente = await inexistente.json();
  assert.equal(inexistente.status, 404);
  assert.equal(bodyInexistente.erro, 'Usuário não encontrado');
  assert.ok(txInexistente.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(txInexistente.liberado(), true);

  // 3. Revalidação do ator após FOR UPDATE -> 403
  const txRevogado = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([
        { id: 1, role: 'cliente' },
        { id: 2, role: 'admin' },
      ]);
    }
    return resultadoQuery([]);
  });

  const revogado = await fetch(`${baseUrl}/api/usuarios/2`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  const bodyRevogado = await revogado.json();
  assert.equal(revogado.status, 403);
  assert.equal(bodyRevogado.erro, 'Acesso permitido só para administradores');
  assert.ok(txRevogado.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.ok(!txRevogado.consultas.some((c) => c.sql.includes('DELETE FROM usuarios')));
  assert.equal(txRevogado.liberado(), true);
});

test('POST /api/pedidos retorna 401 se o usuário do token tiver sido excluído (FK 23503)', async (t) => {
  const tx = mockarPoolConnect(t, async (sql) => {
    if (sql.includes('FOR UPDATE')) {
      return resultadoQuery([{ id: 1, nome: 'Samambaia', preco: '29.90', estoque: 5 }]);
    }
    if (sql.includes('INSERT INTO pedidos')) {
      throw erroPostgres('23503', 'violates foreign key constraint pedidos_usuario_id_fkey');
    }
    return resultadoQuery([]);
  });

  const resp = await fetch(`${baseUrl}/api/pedidos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenCliente}`,
    },
    body: JSON.stringify({ itens: [{ produtoId: 1, quantidade: 1 }] }),
  });
  const body = await resp.json();

  assert.equal(resp.status, 401);
  assert.equal(body.erro, 'Sessão inválida, faça login novamente');
  assert.ok(tx.consultas.some((c) => c.sql === 'ROLLBACK'));
  assert.equal(tx.liberado(), true);
});
