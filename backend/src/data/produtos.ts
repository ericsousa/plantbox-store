// Formato de um produto (mesmos campos do contrato com o frontend)
export interface Produto {
    id: number;
    nome: string;
    preco: number;
    imagemUrl: string;
    estoque: number;
}

// Lista provisória (em memória). Depois vem do banco.
export const produtos: Produto[] = [
    { id: 1, nome: 'Samambaia', preco: 29.90, imagemUrl: 'https://placehold.co/300x200?text=Samambaia', estoque: 12 },
    { id: 2, nome: 'Suculenta', preco: 14.90, imagemUrl: 'https://placehold.co/300x200?text=Suculenta', estoque: 30 },
    { id: 3, nome: 'Jiboia', preco: 24.90, imagemUrl: 'https://placehold.co/300x200?text=Jiboia', estoque: 8 },
    { id: 4, nome: 'Orquídea', preco: 69.90, imagemUrl: 'https://placehold.co/300x200?text=Orquidea', estoque: 5 },
    { id: 5, nome: 'Cacto', preco: 19.90, imagemUrl: 'https://placehold.co/300x200?text=Cacto', estoque: 20 },
    { id: 6, nome: 'Espada-de-São-Jorge', preco: 39.90, imagemUrl: 'https://placehold.co/300x200?text=Espada', estoque: 15 },
];
