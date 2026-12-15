// Página de uma planta. Usa o ID da URL para buscar o produto e cruza o estoque com a seleção atual do carrinho.

import { CurrencyPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Produto } from '../../../model/produto';
import { ImagemProduto } from '../../../shared/imagem-produto/imagem-produto';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';
import { ProdutoService } from '../services/produto.service';

// Cores de fundo pastel associadas a cada planta, mantendo consistência com o catálogo.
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

/** Página de detalhes de uma planta individual, carregada pelo parâmetro :id da rota. */
@Component({
  selector: 'app-produto-detalhe',
  imports: [CurrencyPipe, RouterLink, ImagemProduto],
  templateUrl: './produto-detalhe.html',
  styleUrl: './produto-detalhe.css',
})
export class ProdutoDetalhe {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private produtoService = inject(ProdutoService);
  private carrinhoService = inject(CarrinhoService);
  private destroyRef = inject(DestroyRef);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  carregando = signal(true);
  erro = signal('');
  produto = signal<Produto | undefined>(undefined);
  adicionado = signal(false);

  corDeFundo = computed(() => {
    const atual = this.produto();
    if (!atual) return COR_PADRAO;
    const chave = atual.nome.trim().toLowerCase();
    return Object.hasOwn(CORES_POR_PLANTA, chave) ? CORES_POR_PLANTA[chave] : COR_PADRAO;
  });

  qtdNoCarrinho = computed(() => {
    const atual = this.produto();
    if (!atual) return 0;
    const item = this.carrinhoService.itens().find((i) => i.produto.id === atual.id);
    return item ? item.quantidade : 0;
  });

  esgotado = computed(() => {
    const atual = this.produto();
    return !atual || atual.estoque <= 0;
  });

  limiteAtingido = computed(() => {
    const atual = this.produto();
    return !!atual && this.qtdNoCarrinho() >= atual.estoque;
  });

  constructor() {
    // Observa o parâmetro :id da URL para reagir quando o usuário navega entre produtos.
    // O switchMap cancela a requisição anterior se o :id mudar antes de a API responder.
    this.route.paramMap
      .pipe(
        switchMap((parametros) => {
          const id = Number(parametros.get('id'));

          if (!Number.isInteger(id) || id <= 0) {
            this.produto.set(undefined);
            this.erro.set('');
            this.carregando.set(false);
            return of(undefined);
          }

          this.carregando.set(true);
          this.erro.set('');
          this.adicionado.set(false);

          return this.produtoService.buscarPorId(id).pipe(
            // A falha pertence à consulta atual. Tratar aqui mantém a escuta ativa para o próximo ID.
            catchError(() => {
              this.erro.set('Não foi possível carregar os detalhes deste produto.');
              return of(undefined);
            }),
          );
        }),
        // Encerra a escuta dos parâmetros quando a tela é destruída.
        takeUntilDestroyed(),
      )
      .subscribe((produtoEncontrado) => {
        this.produto.set(produtoEncontrado);
        this.carregando.set(false);
      });

    // Evita executar o timeout caso o usuário saia da página antes do feedback terminar.
    this.destroyRef.onDestroy(() => {
      if (this.temporizador) {
        clearTimeout(this.temporizador);
      }
    });
  }

  /** Adiciona uma unidade do produto atual ao carrinho, respeitando o estoque. */
  adicionarAoCarrinho(): void {
    const atual = this.produto();
    if (!atual || this.esgotado() || this.limiteAtingido() || this.adicionado()) return;

    this.carrinhoService.adicionar(atual, 1);
    this.adicionado.set(true);

    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.adicionado.set(false);
      this.temporizador = null;
    }, 750);
  }

  /** Retorna à rota do catálogo. */
  voltar(): void {
    this.router.navigate(['/produtos']);
  }
}
