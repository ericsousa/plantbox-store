// Middlewares de autenticação e autorização da API. A rota só executa se o middleware chamar next().

import { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken';
import { pool } from '../db';
import { MAX_INT4 } from '../valores';

// Dados guardados dentro do token
export interface UsuarioToken {
    id: number;
    isAdmin: boolean;
}

/**
 * Valida o JWT enviado em Authorization. Em caso de sucesso, coloca os dados da sessão em res.locals
 * para os handlers desta requisição. Se o token estiver ausente ou for recusado, responde com 401.
 */
export function autenticar(req: Request, res: Response, next: NextFunction){
    const header = req.headers.authorization;

    // Se o header não começar com "Bearer" (401 = não sabemos quem é o usuário)
    if (!header?.startsWith('Bearer ')) {
        res.status(401).json({ erro: 'Faça login para continuar' });
        return;
    }

    if (!process.env.JWT_SECRET) {
        console.error('[AUTH] JWT_SECRET não está definido.');
        res.status(500).json({ erro: 'Erro interno no servidor' });
        return;
    }

    try {
        const token = header.slice(7); // Tira o "Bearer " do começo

        // verify confere a assinatura e a validade; token falso ou vencido cai no catch
        const usuario = jwt.verify(token, process.env.JWT_SECRET) as UsuarioToken;
        res.locals.usuario = usuario; // Guarda quem é o usuário para a rota usar
        next(); // Segue para a rota
    } catch {
        res.status(401).json({ erro: 'Sessão expirada, faça login de novo' })
    }
}

/**
 * Executa depois de autenticar. Exige permissão no token e confirma o perfil atual no banco.
 * Após promoção, um novo login atualiza o token. Após rebaixamento, o perfil no banco bloqueia o acesso com 403.
 */
export async function somenteAdmin(_req: Request, res: Response, next: NextFunction) {
    const usuario = res.locals.usuario as UsuarioToken | undefined;

    if (!usuario?.isAdmin || !Number.isSafeInteger(usuario.id) || usuario.id <= 0 || usuario.id > MAX_INT4) {
        res.status(403).json({ erro: 'Acesso permitido só para administradores' });
        return;
    }

    // O token informa a permissão no momento do login. Esta consulta verifica se ela ainda está em vigor.
    const { rows } = await pool.query<{ role: string }>(
        'SELECT role FROM usuarios WHERE id = $1',
        [usuario.id],
    );

    if (rows[0]?.role !== 'admin') {
        res.status(403).json({ erro: 'Acesso permitido só para administradores' });
        return;
    }

    next();
}
