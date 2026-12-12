import { Component, inject, input, output, signal, LOCALE_ID, NgModule  } from '@angular/core';
import { Produto } from '../../../model/produto';
import { QuantidadeControle } from "../../../shared/quantidade-controle/quantidade-controle";
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import { DescontoPipe } from '../../../shared/pipes/desconto-pipe';
import { Truncar } from '../../../shared/pipes/truncar-pipe';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';
import { Carrinho } from '../../carrinho/carrinho/carrinho';
import localePt from '@angular/common/locales/pt';

registerLocaleData(localePt);

@Component({
  selector: 'app-card-produto',
  imports: [QuantidadeControle, CurrencyPipe, DescontoPipe, Truncar],
  templateUrl: './card-produto.html',
  styleUrl: './card-produto.css',
  providers: [
    {provide: LOCALE_ID, useValue: 'pt' }
  ],
})
export class CardProduto {
  carrinhoService = inject(CarrinhoService)
  produto = input.required<Produto>()
  quantidade = signal<number>(1);
  add = output<{id: number, qtd: number}>()
  view = output<number>();

  onAdd(){
    this.carrinhoService.adicionar(this.produto(), this.quantidade())
  }

}
