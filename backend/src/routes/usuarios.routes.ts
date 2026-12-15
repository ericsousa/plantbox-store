// Rotas de usuários: listagem e alteração de perfil de terceiros (somente admin).

import { Router } from 'express';
import { pool } from '../db';
import { autenticar, somenteAdmin } from '../middlewares/auth';
import { lerIdPositivo } from '../valores';

export const usuariosRouter = Router();

type RoleUsuario = 'cliente' | 'admin';

interface UsuarioPublico {
    id: number;
    nome: string;
    email: string;
    role: RoleUsuario;
}

interface UsuarioRoleBanco {
    id: number;
    role: RoleUsuario;
}

function roleValido(valor: unknown): valor is RoleUsuario {
    return valor === 'admin' || valor === 'cliente';
}

// GET /api/usuarios -> lista usuários cadastrados sem expor senha_hash (somente admin)
usuariosRouter.get('/', autenticar, somenteAdmin, async (_req, res) => {
    const { rows } = await pool.query<UsuarioPublico>(
        'SELECT id, nome, email, role FROM usuarios ORDER BY id',
    );
    res.json(rows);
});

// PATCH /api/usuarios/:id/role -> promove ou rebaixa outra conta (somente admin)
usuariosRouter.patch('/:id/role', autenticar, somenteAdmin, async (req, res) => {
    const alvoId = lerIdPositivo(req.params.id);
    if (alvoId === null) {
        res.status(400).json({ erro: 'ID inválido' });
        return;
    }

    const novoRole = req.body?.role;
    if (!roleValido(novoRole)) {
        res.status(400).json({ erro: 'Papel inválido. Use "admin" ou "cliente"' });
        return;
    }

    const atorId: number = res.locals.usuario.id;
    if (alvoId === atorId) {
        res.status(400).json({ erro: 'Não é permitido alterar o perfil da própria conta' });
        return;
    }

    // Transação com bloqueio em ordem fixa de IDs (ator e alvo) para evitar deadlocks
    // e impedir que dois administradores concorrentes rebaixem um ao outro ao mesmo tempo,
    // o que deixaria o sistema sem nenhum administrador.
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Travar ator e alvo em ordem crescente de ID garante serialização sem deadlock.
        const idsOrdenados = atorId < alvoId ? [atorId, alvoId] : [alvoId, atorId];
        const { rows: usuariosTravados } = await client.query<UsuarioRoleBanco>(
            `SELECT id, role
             FROM usuarios
             WHERE id = ANY($1::int[])
             ORDER BY id
             FOR UPDATE`,
            [idsOrdenados],
        );

        // Revalida o ator após adquirir o bloqueio: se outro admin o rebaixou antes, bloqueia.
        const ator = usuariosTravados.find((usuario) => usuario.id === atorId);
        if (!ator || ator.role !== 'admin') {
            await client.query('ROLLBACK');
            res.status(403).json({ erro: 'Acesso permitido só para administradores' });
            return;
        }

        const alvo = usuariosTravados.find((usuario) => usuario.id === alvoId);
        if (!alvo) {
            await client.query('ROLLBACK');
            res.status(404).json({ erro: 'Usuário não encontrado' });
            return;
        }

        if (alvo.role === novoRole) {
            await client.query('ROLLBACK');
            const mensagem =
                novoRole === 'admin'
                    ? 'Este usuário já é administrador'
                    : 'Este usuário já é cliente';
            res.status(409).json({ erro: mensagem });
            return;
        }

        const { rows: atualizados } = await client.query<UsuarioPublico>(
            `UPDATE usuarios
             SET role = $1
             WHERE id = $2 AND role = $3
             RETURNING id, nome, email, role`,
            [novoRole, alvoId, alvo.role],
        );
        const atualizado = atualizados[0];
        if (!atualizado) {
            await client.query('ROLLBACK');
            res.status(409).json({ erro: 'O perfil do usuário foi alterado por outra operação' });
            return;
        }

        await client.query('COMMIT');
        res.json(atualizado);
    } catch (erro) {
        await client.query('ROLLBACK').catch(() => {});
        throw erro;
    } finally {
        client.release();
    }
});
