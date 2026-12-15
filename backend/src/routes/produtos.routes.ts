// Rotas de catálogo em /api/produtos. Leituras são públicas e alterações passam pelos middlewares de administração.

import { Router } from 'express';
import { pool } from '../db';
import { autenticar, somenteAdmin } from '../middlewares/auth';
import { estoqueValido, MAX_INT4, precoValido } from '../valores';

// Grupo de rotas de produtos (o prefixo /api/produtos fica no server.ts)
export const produtosRouter = Router();

// Colunas do banco convertidas para o formato da API (camelCase)
// preco::float -> o PostgreSQL devolve numeric como texto; aqui vira número
const CAMPOS = 'id, nome, preco::float as preco, imagem_url as "imagemUrl", estoque';

/** Converte o ID da URL para um inteiro positivo compatível com a coluna do banco ou retorna null. */
function lerIdPositivo(valor: unknown): number | null {
    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null;
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
}

/** Valida os campos da criação e da edição. Devolve o primeiro erro ou null quando todos são aceitos. */
function validar(body: Record<string, unknown>): string | null {
    if (typeof body?.nome !== 'string' || !body.nome.trim()) return 'Informe o nome';
    if (body.nome.trim().length > 150) return 'O nome deve ter até 150 caracteres';
    if (!precoValido(body.preco)) return 'Preço inválido';
    if (!estoqueValido(body.estoque)) return 'Estoque inválido';
    if (body.imagemUrl !== undefined && body.imagemUrl !== null && typeof body.imagemUrl !== 'string') {
        return 'URL da imagem inválida';
    }
    return null;
}

// GET /api/produtos. Lista todos os produtos, inclusive esgotados. A vitrine aplica o filtro de disponibilidade.
produtosRouter.get('/', async (_req, res) => {
    const { rows } = await pool.query(`select ${CAMPOS} from produtos order by id`);
    res.json(rows);
});

// GET /api/produtos/:id. Consulta um produto publicamente e distingue ID inválido de produto ausente.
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

// POST /api/produtos. Cria um produto e retorna a linha inserida, com ID gerado no banco. Requer admin.
produtosRouter.post('/', autenticar, somenteAdmin, async (req, res) => {
    const erro = validar(req.body);
    if (erro) {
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

// PUT /api/produtos/:id. Salva a edição, com checagem de estoque quando o valor esperado é informado. Requer admin.
produtosRouter.put('/:id', autenticar, somenteAdmin, async (req, res) => {
    const id = lerIdPositivo(req.params.id);
    if (id === null) {
        res.status(400).json({ erro: 'ID inválido' });
        return;
    }

    const erro = validar(req.body);
    if (erro) {
        res.status(400).json({ erro });
        return;
    }

    const nome = req.body.nome.trim();
    const { preco, estoque, estoqueEsperado } = req.body;
    if (estoqueEsperado !== undefined && !estoqueValido(estoqueEsperado)) {
        res.status(400).json({ erro: 'Estoque esperado inválido' });
        return;
    }

    // O formulário envia o estoque que leu ao abrir. Conferir no próprio UPDATE
    // evita sobrescrever uma venda ocorrida entre a leitura e o clique em Salvar.
    // Clientes antigos podem omitir o campo e mantêm o comportamento anterior.
    const imagemUrl = typeof req.body.imagemUrl === 'string' ? req.body.imagemUrl.trim() : '';
    const { rows } = await pool.query(
        `UPDATE produtos SET nome = $1, preco = $2, imagem_url = $3, estoque = $4
         WHERE id = $5 AND ($6::int IS NULL OR estoque = $6)
         RETURNING ${CAMPOS}`,
        [nome, preco, imagemUrl, estoque, id, estoqueEsperado ?? null],
    );

    if (rows[0]) {
        res.json(rows[0]);
        return;
    }

    // Sem atualização, distinguimos produto removido de estoque alterado.
    const atual = await pool.query('SELECT estoque FROM produtos WHERE id = $1', [id]);
    if (!atual.rows[0]) {
        res.status(404).json({ erro: 'Produto não encontrado' });
        return;
    }
    res.status(409).json({
        erro: 'O estoque mudou durante a edição. Atualize a lista e revise o produto.',
        codigo: 'ESTOQUE_ALTERADO',
    });
});

// DELETE /api/produtos/:id. Exclui o produto se as restrições do histórico permitirem. Requer admin.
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
  } catch (erro) {
    // A exclusão de um produto já vendido pode falhar por chave estrangeira
    // (23503) ou pela restrição ON DELETE RESTRICT (23001).
    if (erro instanceof Error && 'code' in erro && (erro.code === '23503' || erro.code === '23001')) {
      res.status(409).json({ erro: 'Este produto já foi vendido e não pode ser excluído. Zere o estoque.' });
      return;
    }
    throw erro; // Outros erros vão para o tratador de erros do server.ts
  }
});
