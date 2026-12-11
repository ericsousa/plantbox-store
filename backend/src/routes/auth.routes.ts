// Rotas de autenticação: cadastro e login de usuários.

import jwt from 'jsonwebtoken';
import { pool } from '../db';
import bcrypt from 'bcryptjs';
import { Router } from 'express';

// Grupo de rotas de autenticação (o prefixo /api/auth fica no server.ts)
export const authRouter = Router();

// Cria o token (crachá) que o Angular vai enviar nas próximas requisições
// O token é assinado com o JWT_SECRET: se alguém alterar o conteúdo, a assinatura deixa de valer
function gerarToken(usuario: any) {
    return jwt.sign(
        { id: usuario.id, isAdmin: usuario.role === 'admin' },
        process.env.JWT_SECRET!,
        { expiresIn: '1d' }, // Valido por um dia
    )
}

// Formato do usuário devolvido pela API (nunca devolver a senha)
function paraJson(usuario: any) {
    return { id: usuario.id, nome: usuario.nome, email: usuario.email, isAdmin: usuario.role === 'admin' };
}

// POST /api/auth/cadastro -> cria a conta e já devolve o token (usuário entra logado)
authRouter.post('/cadastro', async (req, res) => {
    // "?? {}" evita erro se a requisição chegar sem corpo
    const { nome, email, senha } = req.body ?? {};

    if (!nome || !email || !senha) {
        res.status(400).json({ erro: 'Preencha nome, e-mail e senha' });
        return;
    }

    // Padroniza o e-mail para "Ana@Email.com " e "ana@email.com" serem a mesma conta
    const emailNormalizado = String(email).trim().toLowerCase();

    // Não permite duas contas com o mesmo e-mail (409 = conflito)
    const existente = await pool.query('select id from usuarios where email = $1', [emailNormalizado]);
    if (existente.rowCount) {
        res.status(409).json ({ erro: 'Este e-mail já está cadastrado' });
        return;
    }

    const senhaHash = await bcrypt.hash(senha, 10); // Guarda só o hash, nunca a senha

    // Todo usuário novo é criado como "cliente" (valor padrão da coluna role)
    const { rows } = await pool.query(
        'insert into usuarios (nome, email, senha_hash) values ($1, $2, $3) returning *',
        [nome, emailNormalizado, senhaHash],
    );

    res.status(201).json({ token: gerarToken(rows[0]), usuario: paraJson(rows[0]) });
});

// POST /api/auth/login -> confere e-mail e senha e devolve o token
authRouter.post('/login', async (req, res) => {
    const { email, senha } = req.body ?? {};

    if (!email || !senha) {
        res.status(400).json({ erro: 'Informe e-mail e senha' });
        return;
    }

    const { rows } = await pool.query('select * from usuarios where email = $1', [
        String(email).trim().toLocaleLowerCase(),
    ]);
    const usuario = rows[0];

    // bcrypt.compare gera o hash da senha digitada e compara com o hash salvo no banco
    // Mesma mensagem para e-mail ou senha errados: não revela qual dos dois falhou
    if(!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
        res.status(401).json({ erro: 'E-mail ou senha incorretos' });
        return;
    }

    res.json({ token: gerarToken(usuario), usuario: paraJson(usuario) });
});
