// Os campos têm os mesmos nomes no catálogo, no Admin e na resposta da API.
export interface Produto {
  id: number;
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

// O banco gera o id. No formulário enviamos apenas os demais campos.
export type DadosProduto = Omit<Produto, 'id'>;
