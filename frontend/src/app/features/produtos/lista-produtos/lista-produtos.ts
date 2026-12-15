import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Produto } from '../../../model/produto';
import { CardProduto } from '../card-produto/card-produto';
import { ProdutoService } from '../services/produto.service';

/** Vitrine principal da loja: exibe o banner inicial e a grade de plantas vindas da API. */
@Component({
  selector: 'app-lista-produtos',
  imports: [CardProduto],
  templateUrl: './lista-produtos.html',
  styleUrl: './lista-produtos.css',
})
export class ListaProdutos implements OnInit {
  private produtoService = inject(ProdutoService);
  private documento = inject(DOCUMENT);

  produtos = signal<Produto[]>([]);
  // Vitrine pública (Home e /produtos) oculta plantas com estoque zerado; o Admin continua vendo todas.
  produtosDisponiveis = computed(() => this.produtos().filter((produto) => produto.estoque > 0));
  carregando = signal(true);
  erroCarregamento = signal('');

  ngOnInit(): void {
    this.carregarProdutos();
  }

  /** Busca a lista atualizada de produtos no backend e controla os estados de tela. */
  carregarProdutos(): void {
    this.carregando.set(true);
    this.erroCarregamento.set('');

    this.produtoService.listar().subscribe({
      next: (lista) => {
        this.produtos.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erroCarregamento.set('Não foi possível carregar o catálogo. Tente novamente.');
        this.carregando.set(false);
      },
    });
  }

  /** Rola suavemente até a seção de plantas ao clicar no botão do banner principal. */
  rolarParaCatalogo(): void {
    const secao = this.documento.getElementById('catalogo');
    secao?.scrollIntoView({ behavior: 'smooth' });
  }
}
