import { Component, inject, LOCALE_ID, signal } from '@angular/core';
import { ProdutoService } from '../services/produto.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Produto } from '../../../model/produto';
import { DescontoPipe } from '../../../shared/pipes/desconto-pipe';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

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
    this.route.paramMap.subscribe((pm) => {
      const id = pm.get('id') ? Number(pm.get('id')) : NaN;
      if (!Number.isInteger(id) || id <= 0) {
        this.produto.set(undefined);
        this.erro.set('');
        this.carregando.set(false);
        return;
      }

      this.carregando.set(true);
      this.erro.set('');
      this.produtoService.getByID(id).subscribe({
        next: (p) => {
          this.produto.set(p);
          this.carregando.set(false);
        },
        error: () => {
          this.produto.set(undefined);
          this.erro.set('Não foi possível carregar os detalhes do produto.');
          this.carregando.set(false);
        },
      });
    });
  }

  voltar(): void {
    this.router.navigate(['/produtos']);
  }
}
