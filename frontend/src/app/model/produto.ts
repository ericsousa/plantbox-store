// Contrato de produto compartilhado pela vitrine e pelo painel. Os campos seguem os nomes retornados pela API.
export interface Produto {
  id: number;
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

// O banco gera o id. No formulário enviamos apenas os demais campos.
export type DadosProduto = Omit<Produto, 'id'>;
