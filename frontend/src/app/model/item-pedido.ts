// Representa uma linha do carrinho local, com o produto e a quantidade selecionada. O envio à API usa ItemPedidoEnvio.

import { Produto } from "./produto";

export interface ItemPedido {
    produto: Produto
    quantidade: number
}