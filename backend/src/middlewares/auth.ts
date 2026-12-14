// Middlewares de segurança: conferem o login e a permissão antes de a rota rodar.
// Middleware = "porteiro": se chamar next(), a requisição segue; se responder, ela para ali.

import { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken';

// Dados guardados dentro do token
export interface UsuarioToken {
    id: number;
    isAdmin: boolean;
}

// Confere o token enviado no header "Authorization: Bearer <token>"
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

// Só deixa passar administradores (usar sempre depois do autenticar)
// 403 = sabemos quem é o usuário, mas ele não tem permissão
export function somenteAdmin(_req: Request, res: Response, next: NextFunction) {
    if (!res.locals.usuario?.isAdmin) {
        res.status(403).json({ erro: 'Acesso permitido só para administradores' });
        return;
    }
    next();
}
