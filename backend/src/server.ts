// Ponto de entrada da API: cria o servidor, liga os middlewares e as rotas.

import 'dotenv/config'; // carrega o .env (precisa ser o primeiro import)
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { pool } from './db';
import { authRouter } from './routes/auth.routes';
import { produtosRouter } from './routes/produtos.routes';

const app = express();

// Middlewares: rodam em toda requisição, antes das rotas
app.use(cors()); // Libera o Angular (outro endereço) a chamar a API
app.use(express.json()); // Permite ler JSON no corpo das rquisições (POST/PUT)

// Rota para verificar se a API está no ar (usada pelo Render)
app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

// Testa se a API consegue falar com o banco
app.get('/api/health/db', async (_req, res) => {
  await pool.query('select 1');
  res.json({ banco: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/produtos', produtosRouter);

// Erros não tratados nas rotas caem aqui (ex.: banco fora do ar)
app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno no servidor' });
});

// No Render a porta vem do ambiente; no PC usa 3000
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
