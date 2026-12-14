import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import type { Express } from 'express';
import type { Pool } from 'pg';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-teste-plantbox';

let app: Express;
let pool: Pool;
let server: http.Server;
let baseUrl = '';

const tokenCliente = jwt.sign({ id: 10, isAdmin: false }, process.env.JWT_SECRET!);
const tokenAdmin = jwt.sign({ id: 1, isAdmin: true }, process.env.JWT_SECRET!);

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
  t.mock.method(pool, 'query', async () => {
    queries++;
    return { rows: [], rowCount: 0 } as any;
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
  t.mock.method(pool, 'query', async () => {
    queries++;
    return { rows: [], rowCount: 0 } as any;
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
  t.mock.method(pool, 'query', async () => {
    chamada++;
    if (chamada === 1) return { rows: [], rowCount: 0 } as any;
    const erroUnique = Object.assign(new Error('duplicate key'), { code: '23505' });
    throw erroUnique;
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
