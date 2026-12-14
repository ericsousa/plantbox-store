// Rotas de pedidos: criar pedido e histórico do usuário logado

import { Router } from "express";
import{ pool } from "../db"
import { autenticar } from "../middlewares/auth";

//Grupo de rotas de pedidos (o prefixo /api/pedidos fica no server.ts)
export const pedidosRouter = Router();

//Formato de uma linha de produtos lida no banco (NUMERIC chega como string)
type ProdutoDoBanco = {
    id: number;
    nome: string;
    preco: string;
    estoque: number;
}

// POST /api/pedidos -> Cria o pedido do usuário logado
pedidosRouter.post('/', autenticar, async (req, res) =>{
    const usuarioId: number = res.locals.usuario.id; //quem guardou foi o autenticar
    const itens = req.body?.itens; 

    //1- Validar o corpo ANTES de abrir a transação (não gasta conexão à toa)
    if(!Array.isArray(itens) || itens.length === 0){
        res.status(400).json({erro: 'Envie ao menos um item no pedido'});
        return;
    }

    // Junta itens repetidos: produtoId -> quantidade
    const MAX_INT4 = 2_147_483_647;
    const qtdPorProduto = new Map<number, number>();
    for (const item of itens) {
        const produtoId = typeof item?.produtoId === 'boolean' ? NaN : Number(item?.produtoId);
        const quantidade = typeof item?.quantidade === 'boolean' ? NaN : Number(item?.quantidade);
        if (
            !Number.isInteger(produtoId) ||
            produtoId <= 0 ||
            produtoId > MAX_INT4 ||
            !Number.isInteger(quantidade) ||
            quantidade <= 0 ||
            quantidade > MAX_INT4
        ) {
            res.status(400).json({
                erro: 'Item inválido: produtoId e quantidade devem ser inteiros positivos',
            });
            return;
        }
        const totalItem = (qtdPorProduto.get(produtoId) ?? 0) + quantidade;
        if (totalItem > MAX_INT4) {
            res.status(400).json({
                erro: 'Quantidade total do item excede o limite permitido',
            });
            return;
        }
        qtdPorProduto.set(produtoId, totalItem); // soma a quantidade se já tiver
    }
    const ids = [...qtdPorProduto.keys()]; // array de ids de produtos sem repetição

    //2- Pegar UMA conexão só para a transação inteira (não pode misturar com outras queries)
    const client = await pool.connect();
    try{
        await client.query('BEGIN'); // abre a transação

        //3- Ler preço e estoque do BANCO e travar as linhas (FOR UPDATE) 
        const { rows: produtos } = await client.query<ProdutoDoBanco>(
            'SELECT id, nome, preco, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
            [ids]
        );

        //4- Algum produto não existe? (ids do pedido que não vieram do banco)
        if (produtos.length !== ids.length){
            const encontrados = produtos.map((p) => p.id);
            const faltando = ids.find((id) => !encontrados.includes(id)); // pega o primeiro que não veio
            await client.query('ROLLBACK'); // desfaz a transação
            res.status(404).json({ erro: 'Produto não encontrado', produtoId: faltando });
            return;
        }

        //5- Validar estoque e calcular o total em CENTAVOS (evita erro de arredondamento)
        let totalCentavos = 0;
        for(const p of produtos){
            const qtd = qtdPorProduto.get(p.id)!; // ! porque já validamos que existe
            if(p.estoque < qtd){
                await client.query('ROLLBACK'); // desfaz a transação
                res.status(409).json({ erro: `Estoque insuficiente de ${p.nome}`, produtoId: p.id, disponivel: p.estoque });
                return;
            }
            totalCentavos += Math.round(parseFloat(p.preco) * 100) * qtd; // converte para centavos e soma
        }
        const total = totalCentavos / 100; // volta para reais
        
        //6- Gravar o pedido (Status fica 'FINALIZADO', o padrão da coluna)
        const { rows: [pedido] } = await client.query<{ id: number; status: string; criado_em: Date}>(
            'INSERT INTO pedidos (usuario_id, total) VALUES ($1, $2) RETURNING id, status, criado_em',
            [usuarioId, total],
        );

        //7- Gravar cada item com o preço do momento e baixar o estoque
        for (const p of produtos) {
            const qtd = qtdPorProduto.get(p.id)!;
            await client.query(
                'INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario) VALUES ($1, $2, $3, $4)', // $1 = pedido.id, $2 = p.id, $3 = qtd, $4 = p.preco
                [pedido.id, p.id, qtd, p.preco],
            );
            await client.query('UPDATE produtos SET estoque = estoque - $1 WHERE id = $2', [qtd, p.id]); // baixa o estoque
        }

        // 8- Confirmar: só aqui tudo passa a valer de fato no banco (commit)
        await client.query('COMMIT');
        res.status(201).json({ id: pedido.id, total, status: pedido.status, criadoEm: pedido.criado_em });

    } catch (erro) {
        await client.query('ROLLBACK').catch(() => {}); // qualquer erro volta tudo atrás
        throw erro; // cai no catch do express e retorna 500
    } finally {
        client.release(); // devolve a conexão para o pool SEMPRE, inclusive depois do return;
    }
});

// Histórico do usuário com os itens agrupados em cada pedido
//::float -> o PostgreSQL devolve numeric como texto(String); aqui vira número 
const SQL_MEUS_PEDIDOS = `
    SELECT p.id, p.total::float AS total, p.status, p.criado_em AS "criadoEm",
           json_agg(json_build_object(
               'produtoId', i.produto_id, 'nome', pr.nome, 'imagemUrl', pr.imagem_url,
               'quantidade', i.quantidade, 'precoUnitario', i.preco_unitario::float
           ) ORDER BY i.id) AS itens
    FROM pedidos p
    JOIN itens_pedido i ON i.pedido_id = p.id
    JOIN produtos pr ON pr.id = i.produto_id
    WHERE p.usuario_id = $1
    GROUP BY p.id
    ORDER BY p.criado_em DESC, p.id DESC
`;

//GET /api/pedidos/meus -> histórico do usuário logado, mais novo primeiro
pedidosRouter.get('/meus', autenticar, async (req, res)=>{
    const { rows } = await pool.query(SQL_MEUS_PEDIDOS, [res.locals.usuario.id]); // res.locals.usuario.id foi guardado pelo middleware autenticar
    res.json(rows);
});