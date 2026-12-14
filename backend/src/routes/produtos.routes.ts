// Rotas de produtos: listagem pública e cadastro/edição/exclusão restritos ao admin.

import { Router } from "express";
import { pool } from '../db';
import { autenticar, somenteAdmin } from '../middlewares/auth';

// Grupo de rotas de produtos (o prefixo /api/produtos fica no server.ts)
export const produtosRouter = Router();

// Colunas do banco convertidas para o formato da API (camelCase)
// preco::float -> o PostgreSQL devolve numeric como texto; aqui vira número
const CAMPOS = 'id, nome, preco::float as preco, imagem_url as "imagemUrl", estoque';

const MAX_INT4 = 2_147_483_647;

// Converte o parâmetro :id para inteiro positivo (32-bit); devolve null se for inválido (ex.: "abc", "0", "-1")
function lerIdPositivo(valor: unknown): number | null {
    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null;
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
}

// Confere os dados enviados pelo admin. Devolve a mensagem de erro, ou null se estiver tudo certo
function validar(body: any): string | null {
    if (typeof body?.nome !== 'string' || !body.nome.trim()) return 'Informe o nome';
    if (typeof body.preco !== 'number' || !Number.isFinite(body.preco) || body.preco < 0) return 'Preço inválido';
    if (typeof body.estoque !== 'number' || !Number.isInteger(body.estoque) || body.estoque < 0 || body.estoque > MAX_INT4) {
        return 'Estoque inválido';
    }
    if (body.imagemUrl !== undefined && body.imagemUrl !== null && typeof body.imagemUrl !== 'string') {
        return 'URL da imagem inválida';
    }
    return null;
}

// GET /api/produtos -> lista todos (público)
produtosRouter.get('/', async (_req, res) => {
    const { rows } = await pool.query(`select ${CAMPOS} from produtos order by id`);
    res.json(rows);
});

// GET /api/produtos/:id -> um produto (público)
produtosRouter.get('/:id', async (req, res) => {
    const id = lerIdPositivo(req.params.id);
    if (id === null) {
        res.status(400).json({ erro: 'ID inválido' });
        return;
    }

    // $1 é um parâmetro: o valor vai separado do SQL, o que evita SQL Injection
    const { rows } = await pool.query(`select ${CAMPOS} from produtos where id = $1`, [id]);

    if (!rows[0]) {
        res.status(404).json({ erro: 'Produto não encontrado' });
        return;
    }
    res.json(rows[0]);
});

// POST /api/produtos -> cria (só admin)
// autenticar e somenteAdmin rodam antes da rota: sem login de admin, a requisição para ali
produtosRouter.post('/', autenticar, somenteAdmin, async (req, res) => {
    const erro = validar(req.body);
    if(erro) {
        res.status(400).json({ erro }); // 400 = dados inválidos
        return;
    }

    const nome = req.body.nome.trim();
    const { preco, estoque } = req.body;
    const imagemUrl = typeof req.body.imagemUrl === 'string' ? req.body.imagemUrl.trim() : '';

    // returning devolve o produto recém-criado, já com o id gerado pelo banco
    const { rows } = await pool.query(
        `insert into produtos (nome, preco, imagem_url, estoque) values ($1, $2, $3, $4) returning ${CAMPOS}`,
        [nome, preco, imagemUrl, estoque], // sem imagem, grava texto vazio (a coluna não aceita null)
    );
    res.status(201).json(rows[0]); // 201 = criado
});

// PUT /api/produtos/:id -> edita (só admin)
produtosRouter.put('/:id', autenticar, somenteAdmin, async (req, res) => {
    const id = lerIdPositivo(req.params.id);
    if (id === null) {
        res.status(400).json({ erro: 'ID inválido' });
        return;
    }

    const erro = validar(req.body);
    if(erro) {
        res.status(400).json({ erro });
        return;
    }

    const nome = req.body.nome.trim();
    const { preco, estoque } = req.body;
    const imagemUrl = typeof req.body.imagemUrl === 'string' ? req.body.imagemUrl.trim() : '';
    const { rows } = await pool.query(
        `update produtos set nome = $1, preco = $2, imagem_url = $3, estoque = $4 where id = $5 returning ${CAMPOS}`,
        [nome, preco, imagemUrl, estoque, id],
    );

    // Se nenhuma linha voltou, não existe produto com esse id
    if(!rows[0]) {
        res.status(404).json({ erro: 'Produto não encontrado' });
        return;
    }
    res.json(rows[0]);
});

// DELETE /api/produtos/:id -> exclui (só admin)
produtosRouter.delete('/:id', autenticar, somenteAdmin, async (req, res) => {
  const id = lerIdPositivo(req.params.id);
  if (id === null) {
    res.status(400).json({ erro: 'ID inválido' });
    return;
  }

  try {
    const resultado = await pool.query('delete from produtos where id = $1', [id]);

    // rowCount = quantas linhas foram apagadas; 0 significa que o id não existe
    if (!resultado.rowCount) {
      res.status(404).json({ erro: 'Produto não encontrado' });
      return;
    }
    res.status(204).send(); // 204 = deu certo, sem conteúdo para devolver
  } catch (erro: any) {
    // Se o codigo de erro for 23503, o produto aparece em algum pedido (chave estrangeira)
    if (erro.code === '23503') {
      res.status(409).json({ erro: 'Este produto já foi vendido e não pode ser excluído. Zere o estoque.' });
      return;
    }
    throw erro; // Outros erros vão para o tratador de erros do server.ts
  }
});
