import { Component, inject, LOCALE_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProdutoService } from '../services/produto.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Produto } from '../../../model/produto';
import { DescontoPipe } from '../../../shared/pipes/desconto-pipe';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { catchError, of, switchMap } from 'rxjs';

registerLocaleData(localePt);
registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-produto-detalhe',
  imports: [DescontoPipe, CurrencyPipe],
  templateUrl: './produto-detalhe.html',
  styleUrl: './produto-detalhe.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class ProdutoDetalhe {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private produtoService = inject(ProdutoService);

  carregando = signal(true);
  erro = signal('');
  produto = signal<Produto | undefined>(undefined);

  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((pm) => {
          const id = pm.get('id') ? Number(pm.get('id')) : NaN;
          if (!Number.isInteger(id) || id <= 0) {
            this.produto.set(undefined);
            this.erro.set('');
            this.carregando.set(false);
            return of(undefined);
          }

          this.carregando.set(true);
          this.erro.set('');
          return this.produtoService.getByID(id).pipe(
            catchError(() => {
              this.erro.set('Não foi possível carregar os detalhes do produto.');
              return of(undefined);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((p) => {
        this.produto.set(p);
        this.carregando.set(false);
      });
  }

  voltar(): void {
    this.router.navigate(['/produtos']);
  }
}
