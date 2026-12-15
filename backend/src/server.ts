// Ponto de entrada da API REST. Configura o Express e monta os módulos por prefixo.
// A Vercel e os testes reutilizam o app exportado. Na execução local, o próprio módulo abre a porta.

import 'dotenv/config'; // carrega o .env (precisa ser o primeiro import)
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { pool } from './db';
import { authRouter } from './routes/auth.routes';
import { produtosRouter } from './routes/produtos.routes';
import { pedidosRouter } from './routes/pedidos.routes';
import { usuariosRouter } from './routes/usuarios.routes';

const app = express();

// CORS permite chamadas do frontend. O parser de JSON preenche req.body antes de executar as rotas.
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

// Cada Router define os caminhos a partir do prefixo registrado aqui.
app.use('/api/auth', authRouter);
app.use('/api/produtos', produtosRouter);
app.use('/api/pedidos', pedidosRouter);
app.use('/api/usuarios', usuariosRouter);

// O Express 5 encaminha falhas de handlers assíncronos para este middleware de quatro argumentos.
app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
    // Corpo JSON inválido enviado pelo cliente (capturado pelo express.json())
    if (
        erro instanceof SyntaxError &&
        'status' in erro &&
        (erro as { status?: number; type?: string }).status === 400 &&
        (erro as { type?: string }).type === 'entity.parse.failed'
    ) {
        res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
        return;
    }

    const codigo = erro instanceof Error && 'code' in erro ? erro.code : undefined;
    console.error('[API] Falha ao processar requisição.', codigo ?? 'sem código');
    res.status(500).json({ erro: 'Erro interno no servidor' });
});

// Exporta o app do Express para rodar como Serverless Function na Vercel
export default app;

// Só abre a porta HTTP quando estiver rodando fora da Vercel e fora de testes
if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
    const PORT = Number(process.env.PORT) || 3000;

    app.listen(PORT, () => {
        console.log(`API rodando em http://localhost:${PORT}`);
    });
}