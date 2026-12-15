import { computed, effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ItemPedido } from '../../../model/item-pedido';
import { Produto } from '../../../model/produto';

const CHAVE_CARRINHO = 'plantbox_carrinho';
const CHAVE_CARRINHO_ANTIGA = 'lojatp1_carrinho';

@Injectable({
  providedIn: 'root',
})
export class CarrinhoService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private _listaItens = signal<ItemPedido[]>(this._carregarProdutos());

  itens = this._listaItens.asReadonly();
  qtdItens = computed(() => this._listaItens().reduce((s, i) => s + i.quantidade, 0));
  valorTotal = computed(() =>
    this._listaItens().reduce((s, i) => s + i.quantidade * i.produto.preco, 0),
  );

  constructor() {
    effect(() => {
      // Persiste o VALOR do signal (_listaItens()), somente no navegador (compatível com SSR)
      const listaAtual = this._listaItens();
      if (!this.isBrowser) return;

      try {
        localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(listaAtual));
        // Remove a chave anterior depois de persistir os itens na chave nova.
        localStorage.removeItem(CHAVE_CARRINHO_ANTIGA);
      } catch {
        // Ignora falhas de armazenamento (ex.: modo privado ou cota cheia)
      }
    });
  }

  private _carregarProdutos(): ItemPedido[] {
    if (!this.isBrowser) return [];

    try {
      const conteudo = localStorage.getItem(CHAVE_CARRINHO)
        ?? localStorage.getItem(CHAVE_CARRINHO_ANTIGA);
      if (!conteudo) return [];

      const lista = JSON.parse(conteudo);
      if (!Array.isArray(lista)) {
        localStorage.removeItem(CHAVE_CARRINHO);
        return [];
      }

      // Descarta itens corrompidos ou fora do contrato e limita a quantidade ao estoque
      return lista
        .filter((item): item is ItemPedido => this._itemValido(item))
        .map((item) => ({
          produto: item.produto,
          quantidade: Math.min(item.quantidade, item.produto.estoque),
        }));
    } catch {
      try {
        localStorage.removeItem(CHAVE_CARRINHO);
      } catch {
        // Ignora falha ao limpar chave corrompida
      }
      return [];
    }
  }

  private _itemValido(item: unknown): item is ItemPedido {
    if (!item || typeof item !== 'object') return false;
    const { produto, quantidade } = item as Partial<ItemPedido>;
    if (!produto || typeof produto !== 'object') return false;

    const idValido = typeof produto.id === 'number' && Number.isInteger(produto.id) && produto.id > 0;
    const nomeValido = typeof produto.nome === 'string' && produto.nome.trim().length > 0;
    const precoValido = typeof produto.preco === 'number' && Number.isFinite(produto.preco) && produto.preco >= 0;
    const estoqueValido =
      typeof produto.estoque === 'number' && Number.isInteger(produto.estoque) && produto.estoque > 0;
    const qtdValida = typeof quantidade === 'number' && Number.isInteger(quantidade) && quantidade > 0;

    return idValido && nomeValido && precoValido && estoqueValido && qtdValida;
  }

  adicionar(produto: Produto, quantidade = 1): void {
    // Rejeita produto inválido, esgotado ou quantidade que não seja inteiro positivo
    if (!produto || !Number.isInteger(produto.estoque) || produto.estoque <= 0) return;
    if (!Number.isInteger(quantidade) || quantidade <= 0) return;

    const itens = this._listaItens();
    const idx = itens.findIndex((it) => it.produto.id === produto.id);

    if (idx > -1) {
      // Gera um NOVO array para disparar computed() e effect(), respeitando o limite de estoque
      const novaQtd = Math.min(produto.estoque, itens[idx].quantidade + quantidade);
      this._listaItens.set(
        itens.map((item, i) => (i === idx ? { produto, quantidade: novaQtd } : item)),
      );
      return;
    }

    const qtdLimitada = Math.min(produto.estoque, quantidade);
    const novoProd: ItemPedido = { quantidade: qtdLimitada, produto };
    this._listaItens.set([...itens, novoProd]);
  }

  remover(id: number): void {
    this._listaItens.set(this._listaItens().filter((i) => i.produto.id !== id));
  }

  atualizarQtd(id: number, quantidade: number): void {
    if (!Number.isInteger(quantidade)) return;
    if (quantidade <= 0) {
      this.remover(id);
      return;
    }

    const itens = this._listaItens();
    const existente = itens.find((it) => it.produto.id === id);
    if (!existente) return;

    if (existente.produto.estoque <= 0) {
      this.remover(id);
      return;
    }

    // Limita a edição ao estoque disponível e cria novo array para atualizar signals derivados
    const qtdLimitada = Math.min(existente.produto.estoque, quantidade);
    this._listaItens.set(
      itens.map((item) => (item.produto.id === id ? { ...item, quantidade: qtdLimitada } : item)),
    );
  }

  limpar(): void {
    this._listaItens.set([]);
  }
}
