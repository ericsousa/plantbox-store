// Ponto de entrada da API: cria o servidor, liga os middlewares e as rotas.

import 'dotenv/config'; // carrega o .env (precisa ser o primeiro import)
import express from 'express';
import cors from 'cors';
import { pool } from './db';
import { produtosRouter } from './routes/produtos.routes';

const app = express();

// Middlewares: rodam em toda requisição, antes das rotas
app.use(cors()); // Libera o Angular (outro endereço) a chamar a API
app.use(express.json()); // Permite ler JSON no corpo das requisições (POST/PUT)

// Rota para verificar se a API está no ar
app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

// Rota para verificar se a API consegue consultar o PostgreSQL (Neon)
app.get('/api/health/db', async (_req, res) => {
    try {
        const result = await pool.query('SELECT NOW() AS agora');
        res.json({ ok: true, banco: 'conectado', agora: result.rows[0].agora });
    } catch (erro) {
        console.error('[GET /api/health/db] Falha ao conectar no banco:', erro);
        res.status(500).json({ ok: false, erro: 'Não foi possível conectar ao banco de dados' });
    }
});

// Tudo que começar com /api/produtos vai para o produtosRouter
app.use('/api/produtos', produtosRouter);

// Exporta o app do Express para rodar como Serverless Function na Vercel
export default app;

// Só abre a porta HTTP quando estiver rodando fora da Vercel (ex.: npm run dev local)
if (!process.env.VERCEL) {
    const PORT = Number(process.env.PORT) || 3000;

    app.listen(PORT, () => {
        console.log(`API rodando em http://localhost:${PORT}`);
    });
}
