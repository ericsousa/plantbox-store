import { Router } from 'express';
import { pool } from '../db';
import { Produto } from '../data/produtos';

// Grupo de rotas de produtos (o prefixo /api/produtos fica no server.ts)
export const produtosRouter = Router();

// Converte uma linha vinda do PostgreSQL para o formato do contrato com o frontend
function mapearProduto(row: any): Produto {
    return {
        id: row.id,
        nome: row.nome,
        // No PostgreSQL, NUMERIC volta como string no driver pg; convertemos para number
        preco: Number(row.preco),
        imagemUrl: row.imagem_url,
        estoque: row.estoque,
    };
}

// GET /api/produtos -> lista todos os produtos do banco
produtosRouter.get('/', async (_req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, nome, preco, imagem_url, estoque FROM produtos ORDER BY id ASC'
        );

        res.json(result.rows.map(mapearProduto));
    } catch (erro) {
        console.error('[GET /api/produtos] Erro ao consultar banco:', erro);
        res.status(500).json({ erro: 'Erro ao listar produtos' });
    }
});

// GET /api/produtos/:id -> busca um produto pelo ID
produtosRouter.get('/:id', async (req, res) => {
    const id = Number(req.params.id); // Parâmetros da URL chegam como texto

    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ erro: 'ID de produto inválido' });
        return;
    }

    try {
        // $1 é parâmetro preparado (evita SQL Injection)
        const result = await pool.query(
            'SELECT id, nome, preco, imagem_url, estoque FROM produtos WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            res.status(404).json({ erro: 'Produto não encontrado' });
            return;
        }

        res.json(mapearProduto(result.rows[0]));
    } catch (erro) {
        console.error('[GET /api/produtos/:id] Erro ao consultar banco:', erro);
        res.status(500).json({ erro: 'Erro ao buscar produto' });
    }
});
