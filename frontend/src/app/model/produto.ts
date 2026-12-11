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
    static toJson(produto: Produto): any{
        return{
            id: produto.id,
            title: produto.nome,
            price: produto.preco,
            description: produto.descricao,
            image: produto.imageUrl,
            category: 'general', 
            estoque: produto.estoque
        }
    }
}