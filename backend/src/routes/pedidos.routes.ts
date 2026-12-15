// Rotas de /api/pedidos. Registram compras, consultam históricos e controlam status e estoque em transações.
import { Router } from 'express';
import { pool } from '../db';
import { autenticar, somenteAdmin } from '../middlewares/auth';
import { lerIdPositivo, MAX_CENTAVOS, MAX_INT4, precoValido } from '../valores';

export const pedidosRouter = Router();

const STATUS_DESTINO = ['ENVIADO', 'ENTREGUE', 'CANCELADO'] as const;
type StatusDestino = (typeof STATUS_DESTINO)[number];

// Regras de transição permitidas para pedidos.
// ENTREGUE, CANCELADO e o legado FINALIZADO são estados terminais.
const TRANSICOES_PERMITIDAS: Record<string, readonly StatusDestino[]> = {
    PENDENTE: ['ENVIADO', 'CANCELADO'],
    ENVIADO: ['ENTREGUE'],
    ENTREGUE: [],
    CANCELADO: [],
    FINALIZADO: [],
};

/** Confere se o valor é um destino aceito pela rota. A mudança será validada depois com base no status atual. */
function statusDestinoValido(valor: unknown): valor is StatusDestino {
    return typeof valor === 'string' && (STATUS_DESTINO as readonly string[]).includes(valor);
}

interface PedidoStatusBanco {
    id: number;
    status: string;
}

interface ItemReposicao {
    produto_id: number;
    quantidade: number | string;
}

interface EstoqueProdutoBanco {
    id: number;
    estoque: number;
}

interface ProdutoDoBanco {
    id: number;
    nome: string;
    preco: string; // PostgreSQL entrega NUMERIC como texto.
    estoque: number;
}

interface ItemCompra {
    quantidade: number;
    precoEsperado?: number;
}

/** Converte um número ou texto em inteiro positivo dentro da faixa da coluna do banco. */
function inteiroPositivo(valor: unknown): number | null {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero <= 0 || numero > MAX_INT4) return null;
    return numero;
}

// POST /api/pedidos. Registra a compra da conta autenticada e baixa o estoque na mesma transação.
pedidosRouter.post('/', autenticar, async (req, res) => {
    const usuarioId: number = res.locals.usuario.id;
    const itens = req.body?.itens;

    // 1. Validamos o pedido antes de reservar uma conexão do banco.
    if (!Array.isArray(itens) || itens.length === 0) {
        res.status(400).json({ erro: 'Envie ao menos um item no pedido' });
        return;
    }

    // Cada produto deve ter uma única quantidade total, inclusive se vier repetido.
    const compra = new Map<number, ItemCompra>();
    for (const item of itens) {
        const id = inteiroPositivo(item?.produtoId);
        const quantidade = inteiroPositivo(item?.quantidade);
        if (id === null || quantidade === null) {
            res.status(400).json({ erro: 'Item inválido: produtoId e quantidade devem ser inteiros positivos' });
            return;
        }

        const anterior = compra.get(id);
        const soma = quantidade + (anterior?.quantidade ?? 0);
        if (soma > MAX_INT4) {
            res.status(400).json({ erro: 'Quantidade total do item excede o limite permitido' });
            return;
        }

        const precoEsperado = item.precoEsperado;
        if (precoEsperado !== undefined && !precoValido(precoEsperado)) {
            res.status(400).json({ erro: 'Preço esperado inválido' });
            return;
        }
        if (anterior?.precoEsperado !== undefined && precoEsperado !== undefined && anterior.precoEsperado !== precoEsperado) {
            res.status(400).json({ erro: 'O mesmo produto foi enviado com preços diferentes' });
            return;
        }
        compra.set(id, { quantidade: soma, precoEsperado: precoEsperado ?? anterior?.precoEsperado });
    }

    // 2. A mesma conexão executa todas as consultas da transação.
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const ids = Array.from(compra.keys());

        // FOR UPDATE bloqueia a escrita concorrente nos produtos até o fim da transação.
        // A ordem crescente dos IDs reduz o risco de impasse entre transações que disputam os mesmos produtos.
        const { rows: produtos } = await client.query<ProdutoDoBanco>(
            'SELECT id, nome, preco, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
            [ids],
        );

        if (produtos.length !== ids.length) {
            const encontrados = produtos.map(produto => produto.id);
            const faltando = ids.find(id => !encontrados.includes(id));
            await client.query('ROLLBACK');
            res.status(404).json({ erro: 'Produto não encontrado', produtoId: faltando });
            return;
        }

        // 3. Comparamos o preço esperado com o preço do banco. O preço do banco determina o total da venda.
        // Somar valores inteiros em centavos evita acumular imprecisões de ponto flutuante.
        let totalCentavos = 0;
        for (const produto of produtos) {
            const item = compra.get(produto.id)!; // A consulta só retorna IDs do mapa.
            if (produto.estoque < item.quantidade) {
                await client.query('ROLLBACK');
                res.status(409).json({
                    erro: `Estoque insuficiente de ${produto.nome}`,
                    produtoId: produto.id,
                    disponivel: produto.estoque,
                });
                return;
            }

            const precoAtual = Number(produto.preco);
            const centavos = Math.round(precoAtual * 100);
            if (item.precoEsperado !== undefined && Math.round(item.precoEsperado * 100) !== centavos) {
                await client.query('ROLLBACK');
                res.status(409).json({
                    erro: `O preço de ${produto.nome} mudou. Confira o carrinho e confirme novamente.`,
                    codigo: 'PRECO_ALTERADO',
                    produtoId: produto.id,
                    precoAtual,
                });
                return;
            }

            totalCentavos += centavos * item.quantidade;
            if (totalCentavos > MAX_CENTAVOS) {
                await client.query('ROLLBACK');
                res.status(400).json({ erro: 'O total do pedido excede o limite permitido' });
                return;
            }
        }
        const total = totalCentavos / 100;

        // 4. O preço unitário fica registrado mesmo que o catálogo mude depois.
        // Todo pedido novo nasce com status PENDENTE.
        const { rows } = await client.query(
            'INSERT INTO pedidos (usuario_id, total, status) VALUES ($1, $2, $3) RETURNING id, status, criado_em',
            [usuarioId, total, 'PENDENTE'],
        );
        const pedido = rows[0];
        for (const produto of produtos) {
            const quantidade = compra.get(produto.id)!.quantidade;
            await client.query(
                'INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario) VALUES ($1, $2, $3, $4)',
                [pedido.id, produto.id, quantidade, produto.preco],
            );
            await client.query('UPDATE produtos SET estoque = estoque - $1 WHERE id = $2', [quantidade, produto.id]);
        }

        // 5. COMMIT confirma o pedido, os itens e a baixa de estoque juntos. ROLLBACK desfaz as alterações.
        await client.query('COMMIT');
        res.status(201).json({ id: pedido.id, total, status: pedido.status, criadoEm: pedido.criado_em });
    } catch (erro) {
        // Mantém o erro original para o tratador do Express, mesmo se a conexão tiver caído.
        await client.query('ROLLBACK').catch(() => {});

        // Se a conta autenticada tiver sido excluída com um token antigo ainda válido,
        // o INSERT em pedidos falha na FK usuario_id (SQLSTATE 23503).
        if (erro instanceof Error && 'code' in erro && erro.code === '23503') {
            res.status(401).json({ erro: 'Sessão inválida, faça login novamente' });
            return;
        }
        throw erro;
    } finally {
        client.release();
    }
});

// O histórico mostra nome e imagem atuais, mas preço e total da data da compra.
const SQL_MEUS_PEDIDOS = `
    SELECT p.id, p.total::float AS total, p.status, p.criado_em AS "criadoEm",
           json_agg(json_build_object(
               'produtoId', i.produto_id, 'nome', pr.nome, 'imagemUrl', pr.imagem_url,
               'quantidade', i.quantidade, 'precoUnitario', i.preco_unitario::float
           ) ORDER BY i.id) AS itens
    FROM pedidos p
    JOIN itens_pedido i ON i.pedido_id = p.id
    JOIN produtos pr ON pr.id = i.produto_id
    WHERE p.usuario_id = $1
    GROUP BY p.id
    ORDER BY p.criado_em DESC, p.id DESC
`;

// Listagem administrativa: mesmo formato de /meus acrescido dos dados básicos do cliente.
const SQL_TODOS_PEDIDOS = `
    SELECT p.id, p.total::float AS total, p.status, p.criado_em AS "criadoEm",
           json_build_object(
               'id', u.id, 'nome', u.nome, 'email', u.email
           ) AS cliente,
           json_agg(json_build_object(
               'produtoId', i.produto_id, 'nome', pr.nome, 'imagemUrl', pr.imagem_url,
               'quantidade', i.quantidade, 'precoUnitario', i.preco_unitario::float
           ) ORDER BY i.id) AS itens
    FROM pedidos p
    JOIN usuarios u ON u.id = p.usuario_id
    JOIN itens_pedido i ON i.pedido_id = p.id
    JOIN produtos pr ON pr.id = i.produto_id
    GROUP BY p.id, u.id, u.nome, u.email
    ORDER BY p.criado_em DESC, p.id DESC
`;

// GET /api/pedidos. Lista os pedidos da loja com itens e identificação do cliente. Requer admin.
pedidosRouter.get('/', autenticar, somenteAdmin, async (_req, res) => {
    const { rows } = await pool.query(SQL_TODOS_PEDIDOS);
    res.json(rows);
});

// GET /api/pedidos/meus. Filtra pelo usuário do token e retorna os pedidos mais recentes primeiro.
pedidosRouter.get('/meus', autenticar, async (_req, res) => {
    const { rows } = await pool.query(SQL_MEUS_PEDIDOS, [res.locals.usuario.id]); // res.locals.usuario.id foi guardado pelo middleware autenticar
    res.json(rows);
});

// PATCH /api/pedidos/:id/status. Aplica uma transição válida e repõe estoque se o pedido pendente for cancelado. Requer admin.
pedidosRouter.patch('/:id/status', autenticar, somenteAdmin, async (req, res) => {
    const id = lerIdPositivo(req.params.id);
    if (id === null) {
        res.status(400).json({ erro: 'ID inválido' });
        return;
    }

    const novoStatus = req.body?.status;
    if (!statusDestinoValido(novoStatus)) {
        res.status(400).json({ erro: 'Status inválido. Use ENVIADO, ENTREGUE ou CANCELADO' });
        return;
    }

    // Transação com bloqueio de linha (FOR UPDATE) impede duas alterações simultâneas
    // e garante que o estoque só seja devolvido uma vez em caso de cancelamento.
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const { rows: pedidos } = await client.query<PedidoStatusBanco>(
            'SELECT id, status FROM pedidos WHERE id = $1 FOR UPDATE',
            [id],
        );
        const pedido = pedidos[0];
        if (!pedido) {
            await client.query('ROLLBACK');
            res.status(404).json({ erro: 'Pedido não encontrado' });
            return;
        }

        const permitidos = TRANSICOES_PERMITIDAS[pedido.status] ?? [];
        if (!permitidos.includes(novoStatus)) {
            await client.query('ROLLBACK');
            const mensagem =
                permitidos.length === 0
                    ? `Pedidos com status ${pedido.status} não podem ser alterados`
                    : `Não é possível alterar o status de ${pedido.status} para ${novoStatus}`;
            res.status(409).json({ erro: mensagem });
            return;
        }

        // O filtro por status atual no UPDATE funciona como proteção extra contra corrida.
        const { rows: atualizados } = await client.query<PedidoStatusBanco>(
            'UPDATE pedidos SET status = $1 WHERE id = $2 AND status = $3 RETURNING id, status',
            [novoStatus, id, pedido.status],
        );
        const atualizado = atualizados[0];
        if (!atualizado) {
            await client.query('ROLLBACK');
            res.status(409).json({ erro: 'O status do pedido foi alterado por outra operação' });
            return;
        }

        // Apenas PENDENTE -> CANCELADO devolve os itens ao estoque de forma atômica.
        if (novoStatus === 'CANCELADO') {
            const { rows: itens } = await client.query<ItemReposicao>(
                `SELECT produto_id, SUM(quantidade) AS quantidade
                 FROM itens_pedido
                 WHERE pedido_id = $1
                 GROUP BY produto_id
                 ORDER BY produto_id`,
                [id],
            );

            if (itens.length > 0) {
                const produtoIds = itens.map((item) => item.produto_id);
                // Segue a ordem de bloqueio do checkout para reduzir o risco de impasse entre compra e cancelamento.
                const { rows: produtos } = await client.query<EstoqueProdutoBanco>(
                    'SELECT id, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
                    [produtoIds],
                );
                const estoquePorId = new Map(produtos.map((produto) => [produto.id, produto.estoque]));

                for (const item of itens) {
                    const estoqueAtual = estoquePorId.get(item.produto_id);
                    const quantidade = Number(item.quantidade);
                    if (estoqueAtual === undefined || !Number.isSafeInteger(quantidade) || quantidade <= 0) {
                        await client.query('ROLLBACK');
                        res.status(409).json({ erro: 'Não foi possível repor o estoque dos itens do pedido' });
                        return;
                    }
                    if (estoqueAtual + quantidade > MAX_INT4) {
                        await client.query('ROLLBACK');
                        res.status(409).json({ erro: 'A reposição de estoque excede o limite permitido' });
                        return;
                    }
                }

                for (const item of itens) {
                    const quantidade = Number(item.quantidade);
                    await client.query('UPDATE produtos SET estoque = estoque + $1 WHERE id = $2', [
                        quantidade,
                        item.produto_id,
                    ]);
                }
            }
        }

        await client.query('COMMIT');
        res.json({ id: atualizado.id, status: atualizado.status });
    } catch (erro) {
        await client.query('ROLLBACK').catch(() => {});
        throw erro;
    } finally {
        client.release();
    }
});
