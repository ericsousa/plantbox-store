// Rotas de pedidos: criação e histórico da conta autenticada.
import { Router } from 'express';
import { pool } from '../db';
import { autenticar } from '../middlewares/auth';
import { MAX_CENTAVOS, MAX_INT4, precoValido } from '../valores';

export const pedidosRouter = Router();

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

// Mantém compatibilidade com clientes que enviam inteiros como texto.
function inteiroPositivo(valor: unknown): number | null {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero <= 0 || numero > MAX_INT4) return null;
    return numero;
}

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

        // FOR UPDATE impede outra venda ou edição dessas linhas até o COMMIT ou ROLLBACK.
        // Usamos sempre a ordem dos IDs para evitar travas em ordens diferentes.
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

        // 3. Conferimos o preço visto pelo cliente, mas só o banco define o valor da venda.
        // A soma em centavos evita diferenças de arredondamento entre os itens.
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
        const { rows } = await client.query(
            'INSERT INTO pedidos (usuario_id, total) VALUES ($1, $2) RETURNING id, status, criado_em',
            [usuarioId, total],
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

        // 5. Pedido e baixa de estoque são confirmados juntos.
        await client.query('COMMIT');
        res.status(201).json({ id: pedido.id, total, status: pedido.status, criadoEm: pedido.criado_em });
    } catch (erro) {
        // Mantém o erro original para o tratador do Express, mesmo se a conexão tiver caído.
        await client.query('ROLLBACK').catch(() => {});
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

//GET /api/pedidos/meus -> histórico do usuário logado, mais novo primeiro
pedidosRouter.get('/meus', autenticar, async (req, res)=>{
    const { rows } = await pool.query(SQL_MEUS_PEDIDOS, [res.locals.usuario.id]); // res.locals.usuario.id foi guardado pelo middleware autenticar
    res.json(rows);
});
