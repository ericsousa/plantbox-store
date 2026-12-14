import { CommonModule, registerLocaleData } from '@angular/common';
import { Component, inject, LOCALE_ID } from '@angular/core';
import { CarrinhoService } from '../services/carrinho.service';
import { Router } from '@angular/router';

import localePt from '@angular/common/locales/pt';

registerLocaleData(localePt);
registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-carrinho',
  imports: [CommonModule],
  templateUrl: './carrinho.html',
  styleUrl: './carrinho.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class Carrinho {
  private carrinho = inject(CarrinhoService);
  private router = inject(Router);

  produtos = this.carrinho.itens;
  total = this.carrinho.valorTotal;
  qtdProd = this.carrinho.qtdItens;

  remover(id: number): void {
    this.carrinho.remover(id);
  }

  atualizar(id: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    // Enquanto o usuário apaga o campo para digitar outra quantidade, não remove o item
    if (input.value.trim() === '') return;

    const qtd = Number(input.value);

    if (!Number.isInteger(qtd)) {
      const atual = this.produtos().find((i) => i.produto.id === id);
      if (atual) input.value = String(atual.quantidade);
      return;
    }

    this.carrinho.atualizarQtd(id, qtd);

    // Sincroniza o input caso a quantidade tenha sido limitada ao estoque disponível
    const atualizado = this.produtos().find((i) => i.produto.id === id);
    if (atualizado && String(atualizado.quantidade) !== input.value) {
      input.value = String(atualizado.quantidade);
    }
  }

  restaurarInputSeVazio(id: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.trim() !== '') return;

    const atual = this.produtos().find((i) => i.produto.id === id);
    if (atual) input.value = String(atual.quantidade);
  }

  limpar(): void {
    this.carrinho.limpar();
  }

  checkout(): void {
    alert(`Simulando checkout. Total: R$ ${this.total().toFixed(2)}`);
    this.limpar();
    this.router.navigate(['/produtos']);
  }

  continuarComprando(): void {
    this.router.navigate(['/produtos']);
  }
}
