// Ponto de entrada da API: cria o servidor, liga os middlewares e as rotas.

import 'dotenv/config'; // carrega o .env (precisa ser o primeiro import)
import express from 'express';
import cors from 'cors';
import { produtosRouter } from './routes/produtos.routes';

const app = express();

// Middlewares: rodam em toda requisição, antes das rotas
app.use(cors()); // Libera o Angular (outro endereço) a chamar a API
app.use(express.json()); // Permite ler JSON no corpo das rquisições (POST/PUT)

// Rota para verificar se a API está no ar (usada pelo Render)
app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

// Tudo que começar com /api/produtos vai para o produtosRouter
app.use('/api/produtos', produtosRouter);

// No Render a porta vem do ambiente; no PC usa 3000
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
    console.log(`API rodando em http://localhost:${PORT}`);
});
