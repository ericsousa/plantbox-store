import { Component, inject, input, LOCALE_ID, output, signal } from '@angular/core';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Produto } from '../../../model/produto';
import { Truncar } from '../../../shared/pipes/truncar-pipe';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';

registerLocaleData(localePt);
registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-card-produto',
  imports: [CurrencyPipe, Truncar],
  templateUrl: './card-produto.html',
  styleUrl: './card-produto.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class CardProduto {
  carrinhoService = inject(CarrinhoService);
  produto = input.required<Produto>();
  quantidade = signal<number>(1);
  add = output<{ id: number; qtd: number }>();
  view = output<number>();

  onAdd(): void {
    this.carrinhoService.adicionar(this.produto(), this.quantidade());
  }
}
