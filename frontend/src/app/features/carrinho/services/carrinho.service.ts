// Guarda o carrinho compartilhado entre catálogo, cabeçalho e checkout. Restaura a seleção do navegador e calcula quantidade e total.

import { isPlatformBrowser } from '@angular/common';
import { computed, effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { ItemPedido } from '../../../model/item-pedido';
import { Produto } from '../../../model/produto';

const CHAVE_CARRINHO = 'plantbox_carrinho';
const CHAVE_ANTIGA = 'lojatp1_carrinho';

/** O catálogo, o cabeçalho e a página do carrinho compartilham a mesma lista. */
@Injectable({ providedIn: 'root' })
export class CarrinhoService {
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly lista = signal<ItemPedido[]>(this.lerItens());

  // Os componentes leem o signal e usam os métodos do serviço para alterar a lista.
  readonly itens = this.lista.asReadonly();

  // Cada computed é recalculado quando a lista muda, sem atualizar o cabeçalho à mão.
  readonly qtdItens = computed(() => {
    let quantidade = 0;
    for (const item of this.lista()) {
      quantidade += item.quantidade;
    }
    return quantidade;
  });

  readonly valorTotal = computed(() => {
    // Somar em centavos evita acumular erros de arredondamento de valores decimais.
    let centavos = 0;
    for (const item of this.lista()) {
      centavos += Math.round(item.produto.preco * 100) * item.quantidade;
    }
    return centavos / 100;
  });

  constructor() {
    if (!this.navegador) return;

    // O effect acompanha a lista e sincroniza o armazenamento do navegador quando ela muda.
    effect(() => {
      const itens = this.lista();
      try {
        localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(itens));
        localStorage.removeItem(CHAVE_ANTIGA);
      } catch {
        // Sem espaço ou sem permissão, o carrinho ainda funciona em memória.
      }
    });
  }

  /** Lê o armazenamento atual ou o legado, adapta o campo de imagem e normaliza os itens válidos para o modelo atual. */
  private lerItens(): ItemPedido[] {
    if (!this.navegador) return [];

    try {
      const texto = localStorage.getItem(CHAVE_CARRINHO) ?? localStorage.getItem(CHAVE_ANTIGA);
      if (!texto) return [];

      const lista: unknown = JSON.parse(texto);
      if (!Array.isArray(lista)) return [];

      const itens: ItemPedido[] = [];
      for (const item of lista) {
        if (!this.itemValido(item)) continue;
        const produto = item.produto;
        if (itens.some(outro => outro.produto.id === produto.id)) continue;

        // A versão anterior do catálogo salvava o endereço da imagem como imageUrl.
        const antiga = 'imageUrl' in produto ? produto.imageUrl : '';
        const imagemUrl = produto.imagemUrl ?? antiga;
        itens.push({
          produto: {
            id: produto.id,
            nome: produto.nome,
            preco: produto.preco,
            estoque: produto.estoque,
            imagemUrl: typeof imagemUrl === 'string' ? imagemUrl : '',
          },
          quantidade: Math.min(item.quantidade, produto.estoque),
        });
      }
      return itens;
    } catch {
      // O navegador pode bloquear o acesso ou guardar um JSON incompleto.
      return [];
    }
  }

  /** Valida a estrutura e os limites dos itens lidos do armazenamento antes de usá-los. */
  private itemValido(valor: unknown): valor is ItemPedido {
    if (!valor || typeof valor !== 'object') return false;
    const { produto, quantidade } = valor as Partial<ItemPedido>;
    if (!produto || typeof quantidade !== 'number') return false;

    return Number.isInteger(produto.id) && produto.id > 0
      && typeof produto.nome === 'string' && produto.nome.trim().length > 0
      && Number.isFinite(produto.preco) && produto.preco >= 0
      && Number.isInteger(produto.estoque) && produto.estoque > 0
      && Number.isInteger(quantidade) && quantidade > 0;
  }

  /** Adiciona ou soma unidades à linha existente e limita a quantidade ao estoque informado. */
  adicionar(produto: Produto, quantidade = 1): void {
    if (!Number.isInteger(produto.estoque) || produto.estoque <= 0) return;
    if (!Number.isInteger(quantidade) || quantidade <= 0) return;

    // Uma nova lista sinaliza a alteração ao Angular, mesmo ao repetir o produto.
    const itens = [...this.lista()];
    const indice = itens.findIndex(item => item.produto.id === produto.id);
    if (indice === -1) {
      itens.push({ produto, quantidade: Math.min(quantidade, produto.estoque) });
    } else {
      const soma = itens[indice].quantidade + quantidade;
      itens[indice] = { produto, quantidade: Math.min(soma, produto.estoque) };
    }
    this.lista.set(itens);
  }

  /** Troca a quantidade de uma linha existente. Zero ou valor negativo remove a linha. */
  atualizarQtd(id: number, quantidade: number): void {
    if (!Number.isInteger(quantidade)) return;
    if (quantidade <= 0) {
      this.remover(id);
      return;
    }

    const itens = [...this.lista()];
    const indice = itens.findIndex(item => item.produto.id === id);
    if (indice < 0) return;

    const produto = itens[indice].produto;
    itens[indice] = { produto, quantidade: Math.min(quantidade, produto.estoque) };
    this.lista.set(itens);
  }

  remover(id: number): void {
    this.lista.set(this.lista().filter(item => item.produto.id !== id));
  }

  limpar(): void {
    this.lista.set([]);
  }

  /** Reconcilia a seleção local com o catálogo atual e devolve avisos de preço, quantidade ou indisponibilidade. */
  sincronizar(catalogo: Produto[]): string[] {
    const itens: ItemPedido[] = [];
    const avisos: string[] = [];

    for (const item of this.lista()) {
      const produto = catalogo.find(p => p.id === item.produto.id);
      if (!produto || produto.estoque === 0) {
        avisos.push(`${item.produto.nome} ficou indisponível e saiu do carrinho.`);
        continue;
      }

      if (produto.preco !== item.produto.preco) {
        avisos.push(`O preço de ${produto.nome} mudou. Confira o novo total antes de finalizar.`);
      }
      const quantidade = Math.min(item.quantidade, produto.estoque);
      if (quantidade !== item.quantidade) {
        avisos.push(`${produto.nome}: quantidade ajustada para ${quantidade} por falta de estoque.`);
      }
      itens.push({ produto, quantidade });
    }
    this.lista.set(itens);
    return avisos;
  }
}
