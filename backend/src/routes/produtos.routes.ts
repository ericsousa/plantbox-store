import { Router } from "express";
import { produtos } from "../data/produtos";

// Grupo de rotas de produtos (o prefixo /api/produtos fica no server.ts)
export const produtosRouter = Router();

// GET /api/produtos -> lista todos
produtosRouter.get('/', (_req, res) => {
    res.json(produtos);
});

// GET /api/produtos/:id -> um produto
produtosRouter.get('/:id', (req, res) => {
    const id = Number(req.params.id); // Parâmetros da URL chegam como texto
    const produto = produtos.find((p) => p.id === id);

    if (!produto) {
        res.status(404).json({ erro: 'Produto não encontrado' });
        return; // Sem o return, tentaria responder duas vezes
    }

    res.json(produto);
});
