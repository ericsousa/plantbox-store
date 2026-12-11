import { CommonModule, CurrencyPipe, registerLocaleData } from '@angular/common';
import { Component, inject, LOCALE_ID, NgModule} from '@angular/core';
import { CarrinhoService } from '../services/carrinho.service';
import { Router } from '@angular/router';

import localePt from '@angular/common/locales/pt';

@Component({
  selector: 'app-carrinho',
  imports: [CommonModule],
  templateUrl: './carrinho.html',
  styleUrl: './carrinho.css',
  providers: [
    {provide: LOCALE_ID, useValue: 'pt' }
  ],
})
export class Carrinho {
  private carrinho = inject(CarrinhoService);
  private router = inject(Router)

  produtos = this.carrinho.itens;
  total = this.carrinho.valorTotal;
  qtdProd = this.carrinho.qtdItens;

  remover(id: number){
    this.carrinho.remover(id);
  }
  atualizar(id: number, event: any){
    const input = event.target as HTMLInputElement;
    const qtd = Number(input.value)

    if (!isNaN(qtd)){
      this.carrinho.atualizarQtd(id, qtd);
    }
  }
  limpar(){
    this.carrinho.limpar
  }
  checkout() {
    alert(`Simulando checkout. Total: R$ ${this.total().toFixed(2)}`);
    this.limpar();
    this.router.navigate(['/produtos'])
  }

  continuarComprando(){
    this.router.navigate(['/produtos']);
  }
}
