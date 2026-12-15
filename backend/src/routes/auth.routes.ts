// Cadastro e login públicos em /api/auth. Retornam o usuário e o JWT que o Angular usa para iniciar a sessão.

import jwt from 'jsonwebtoken';
import { pool } from '../db';
import bcrypt from 'bcryptjs';
import { Router } from 'express';

// Grupo de rotas de autenticação (o prefixo /api/auth fica no server.ts)
export const authRouter = Router();

interface UsuarioDoBanco {
    id: number;
    nome: string;
    email: string;
    role: 'cliente' | 'admin';
    senha_hash: string;
}

/** Assina o JWT com a identidade e o perfil do login. Alterar o conteúdo invalida a assinatura. */
function gerarToken(usuario: UsuarioDoBanco) {
    return jwt.sign(
        { id: usuario.id, isAdmin: usuario.role === 'admin' },
        process.env.JWT_SECRET!,
        { expiresIn: '1d' },
    );
}

/** Seleciona os dados públicos da conta e converte o perfil do banco em isAdmin. */
function paraJson(usuario: UsuarioDoBanco) {
    return { id: usuario.id, nome: usuario.nome, email: usuario.email, isAdmin: usuario.role === 'admin' };
}

// POST /api/auth/cadastro. Cria uma conta de cliente e devolve os dados para iniciar a sessão.
authRouter.post('/cadastro', async (req, res) => {
    // "?? {}" evita erro se a requisição chegar sem corpo
    const { nome, email, senha } = req.body ?? {};

    const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';
    const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const senhaTexto = typeof senha === 'string' ? senha : '';

    if (!nomeLimpo || !emailNormalizado || !senhaTexto.trim()) {
        res.status(400).json({ erro: 'Preencha nome, e-mail e senha' });
        return;
    }

    // Os limites acompanham as colunas VARCHAR da tabela usuarios.
    if (nomeLimpo.length > 120 || emailNormalizado.length > 180) {
        res.status(400).json({ erro: 'Use até 120 caracteres no nome e 180 no e-mail' });
        return;
    }

    // Não permite duas contas com o mesmo e-mail (409 = conflito)
    const existente = await pool.query('select id from usuarios where email = $1', [emailNormalizado]);
    if (existente.rowCount) {
        res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
        return;
    }

    const senhaHash = await bcrypt.hash(senhaTexto, 10); // Guarda só o hash, nunca a senha

    // Todo usuário novo é criado sempre como "cliente", ignorando qualquer role enviado no corpo
    try {
        const { rows } = await pool.query<UsuarioDoBanco>(
            "insert into usuarios (nome, email, senha_hash, role) values ($1, $2, $3, 'cliente') returning *",
            [nomeLimpo, emailNormalizado, senhaHash],
        );

        res.status(201).json({ token: gerarToken(rows[0]), usuario: paraJson(rows[0]) });
    } catch (erro) {
        // Trata condição de corrida caso dois cadastros com o mesmo e-mail cheguem juntos
        if (erro instanceof Error && 'code' in erro && erro.code === '23505') {
            res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
            return;
        }
        throw erro;
    }
});

// POST /api/auth/login. Valida as credenciais e emite um token usando o perfil atual da conta.
authRouter.post('/login', async (req, res) => {
    const { email, senha } = req.body ?? {};

    const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const senhaTexto = typeof senha === 'string' ? senha : '';

    if (!emailNormalizado || !senhaTexto) {
        res.status(400).json({ erro: 'Informe e-mail e senha' });
        return;
    }

    const { rows } = await pool.query<UsuarioDoBanco>('select * from usuarios where email = $1', [
        emailNormalizado,
    ]);
    const usuario = rows[0];

    // bcrypt.compare verifica a senha informada usando o hash armazenado.
    // Mesma mensagem para e-mail ou senha errados: não revela qual dos dois falhou
    if (!usuario || !(await bcrypt.compare(senhaTexto, usuario.senha_hash))) {
        res.status(401).json({ erro: 'E-mail ou senha incorretos' });
        return;
    }

    res.json({ token: gerarToken(usuario), usuario: paraJson(usuario) });
});
