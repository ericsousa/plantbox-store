// Cartão da vitrine. Combina o estoque do produto recebido com a quantidade já adicionada ao carrinho.

import { CurrencyPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Produto } from '../../../model/produto';
import { ImagemProduto } from '../../../shared/imagem-produto/imagem-produto';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';

// Cores de fundo pastel associadas a cada planta da vitrine.
const CORES_POR_PLANTA: Record<string, string> = {
  samambaia: '#e7eddf',
  suculenta: '#f1e6d6',
  jiboia: '#e6ece5',
  'orquídea': '#f2e5df',
  orquidea: '#f2e5df',
  cacto: '#efe9d8',
  'espada-de-são-jorge': '#e6ebdf',
  'espada-de-sao-jorge': '#e6ebdf',
  juniperu: '#eee9df',
};

const COR_PADRAO = '#e8eee2';

/** Card individual exibido na grade do catálogo de plantas. */
@Component({
  selector: 'app-card-produto',
  imports: [CurrencyPipe, RouterLink, ImagemProduto],
  templateUrl: './card-produto.html',
  styleUrl: './card-produto.css',
})
export class CardProduto {
  private carrinhoService = inject(CarrinhoService);
  private destroyRef = inject(DestroyRef);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  produto = input.required<Produto>();
  adicionado = signal(false);

  /** Define a cor pastel do fundo da ilustração conforme o nome da planta. */
  corDeFundo = computed(() => {
    const chave = this.produto().nome.trim().toLowerCase();
    return Object.hasOwn(CORES_POR_PLANTA, chave) ? CORES_POR_PLANTA[chave] : COR_PADRAO;
  });

  /** Soma quantas unidades deste produto já estão no carrinho para respeitar o estoque. */
  qtdNoCarrinho = computed(() => {
    const idAtual = this.produto().id;
    const item = this.carrinhoService.itens().find((i) => i.produto.id === idAtual);
    return item ? item.quantidade : 0;
  });

  // Estoque zero e limite atingido produzem mensagens diferentes no botão de compra.
  esgotado = computed(() => this.produto().estoque <= 0);
  limiteAtingido = computed(() => this.qtdNoCarrinho() >= this.produto().estoque);

  constructor() {
    // Limpa o temporizador de feedback caso o componente seja destruído antes dos 750ms.
    this.destroyRef.onDestroy(() => {
      if (this.temporizador) {
        clearTimeout(this.temporizador);
      }
    });
  }

  /** Adiciona uma unidade ao carrinho e exibe o feedback temporário no botão. */
  adicionar(): void {
    if (this.esgotado() || this.limiteAtingido() || this.adicionado()) return;

    this.carrinhoService.adicionar(this.produto(), 1);
    this.adicionado.set(true);

    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.adicionado.set(false);
      this.temporizador = null;
    }, 750);
  }
}
