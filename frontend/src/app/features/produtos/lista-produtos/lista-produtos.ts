import { Component, computed, inject, signal } from '@angular/core';
import { Produto } from '../../../model/produto';
import { CardProduto } from '../../produto/card-produto/card-produto';
import { ProdutoService } from '../services/produto.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, finalize, of } from 'rxjs';

@Component({
  selector: 'app-lista-produtos',
  imports: [CardProduto],
  templateUrl: './lista-produtos.html',
  styleUrl: './lista-produtos.css',
})
export class ListaProdutos {
  private produtoService = inject(ProdutoService);

  carregando = signal(true);
  erroCarregamento = signal('');

  private produtos = toSignal<Produto[], Produto[]>(
    this.produtoService.listar().pipe(
      catchError(() => {
        this.erroCarregamento.set('Não foi possível carregar o catálogo. Tente novamente.');
        return of([]);
      }),
      finalize(() => this.carregando.set(false)),
    ),
    { initialValue: [] },
  );

  apenasPromo = signal(false);

  produtosExibidos = computed(() => this.produtos());
}
