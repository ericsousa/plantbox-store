const estados = ['novo', 'usado', 'esgotado'] as const;

export interface Produto {
    id: number;
    nome: string;
    preco: number;
    descricao: string;
    imageUrl?: string;
    promo?: boolean;
    estado?: 'novo' | 'usado' | 'esgotado';
    estoque: number
} 
export class ProdutoMapper{
    static fromJson(json: any):Produto{
        return {
        id: json.id,
        nome: json.nome,
        preco: json.preco,
        descricao: '',
        imageUrl: json.imagemUrl,
        promo: false,
        estado: json.estoque > 0 ? 'novo' : 'esgotado',
        estoque: json.estoque
        }
    }
    static toJson(produto: Produto): {
        nome: string;
        preco: number;
        imagemUrl: string;
        estoque: number;
    } {
        return {
            nome: produto.nome.trim(),
            preco: produto.preco,
            imagemUrl: produto.imageUrl ?? '',
            estoque: produto.estoque,
        };
    }
}