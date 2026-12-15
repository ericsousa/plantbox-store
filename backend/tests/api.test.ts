import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import type { Express } from 'express';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-teste-plantbox';

let app: Express;
let pool: Pool;
let server: http.Server;
let baseUrl = '';

const tokenCliente = jwt.sign({ id: 10, isAdmin: false }, process.env.JWT_SECRET!);
const tokenAdmin = jwt.sign({ id: 1, isAdmin: true }, process.env.JWT_SECRET!);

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
  mockarPoolQuery(t, async () => {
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
  mockarPoolQuery(t, async () => {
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
      return resultadoQuery([{ id: 42, status: 'confirmado', criado_em: criadoEm }]);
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
    status: 'confirmado',
    criadoEm,
  });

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

  mockarPoolQuery(t, async (_sql, params) => {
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

  mockarPoolQuery(t, async () => {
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
    mockarPoolQuery(t, async () => {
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
  mockarPoolQuery(t, async () => {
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
