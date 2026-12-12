// Ponto de entrada da API: cria o servidor, liga os middlewares e as rotas.

import 'dotenv/config'; // carrega o .env (precisa ser o primeiro import)
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { pool } from './db';
import { authRouter } from './routes/auth.routes';
import { produtosRouter } from './routes/produtos.routes';
import { pedidosRouter } from './routes/pedidos.routes'; 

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
    const result = await pool.query('SELECT NOW() AS agora');
    res.json({ ok: true, banco: 'conectado', agora: result.rows[0].agora });
});

app.use('/api/auth', authRouter);
app.use('/api/produtos', produtosRouter);
app.use('/api/pedidos', pedidosRouter); 

// Erros não tratados nas rotas caem aqui (ex.: banco fora do ar)
app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const codigo = erro instanceof Error && 'code' in erro ? erro.code : undefined;
    console.error('[API] Falha ao processar requisição.', codigo ?? 'sem código');
    res.status(500).json({ erro: 'Erro interno no servidor' });
});

// Exporta o app do Express para rodar como Serverless Function na Vercel
export default app;

// Só abre a porta HTTP quando estiver rodando fora da Vercel (ex.: npm run dev local)
if (!process.env.VERCEL) {
    const PORT = Number(process.env.PORT) || 3000;

    app.listen(PORT, () => {
        console.log(`API rodando em http://localhost:${PORT}`);
    });
}