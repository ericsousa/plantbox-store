import { CommonModule, registerLocaleData } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, LOCALE_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth/auth.service';
import { ItemPedidoEnvio, PedidoService } from '../../pedidos/services/pedido.service';
import { CarrinhoService } from '../services/carrinho.service';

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
  private auth = inject(AuthService);
  private pedidoService = inject(PedidoService);
  private router = inject(Router);

  produtos = this.carrinho.itens;
  total = this.carrinho.valorTotal;
  qtdProd = this.carrinho.qtdItens;

  // Estado visual do checkout real
  finalizando = signal(false);
  erroCheckout = signal('');

  remover(id: number): void {
    this.erroCheckout.set('');
    this.carrinho.remover(id);
  }

  atualizar(id: number, event: Event): void {
    this.erroCheckout.set('');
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
    if (this.finalizando()) return;
    this.erroCheckout.set('');
    this.carrinho.limpar();
  }

  checkout(): void {
    // Impede envio se o carrinho estiver vazio ou se já existir uma requisição em andamento
    if (this.produtos().length === 0 || this.finalizando()) return;

    // Visitante não perde os itens do carrinho: é redirecionado para fazer login
    if (!this.auth.logado()) {
      this.router.navigate(['/login']);
      return;
    }

    const itens: ItemPedidoEnvio[] = this.produtos().map((item) => ({
      produtoId: item.produto.id,
      quantidade: item.quantidade,
    }));

    this.finalizando.set(true);
    this.erroCheckout.set('');

    this.pedidoService.criarPedido(itens).subscribe({
      next: (pedidoCriado) => {
        // Só limpa o carrinho depois da confirmação (201) da API
        this.carrinho.limpar();
        this.finalizando.set(false);
        this.router.navigate(['/pedidos'], {
          state: { pedidoCriadoId: pedidoCriado.id },
        });
      },
      error: (err: HttpErrorResponse) => {
        // Em qualquer erro, mantém o carrinho intacto e exibe mensagem clara ao usuário
        this.finalizando.set(false);
        this.erroCheckout.set(this.extrairMensagemErro(err));
      },
    });
  }

  continuarComprando(): void {
    this.router.navigate(['/produtos']);
  }

  private extrairMensagemErro(err: HttpErrorResponse): string {
    const mensagemApi = typeof err.error?.erro === 'string' ? err.error.erro : '';

    if (err.status === 409) {
      const disponivel = err.error?.disponivel;
      if (mensagemApi && typeof disponivel === 'number') {
        return `${mensagemApi}. Estoque disponível: ${disponivel}.`;
      }
      return mensagemApi || 'Estoque insuficiente para um ou mais itens do carrinho.';
    }

    if (mensagemApi) return mensagemApi;

    if (err.status === 401) {
      return 'Sua sessão expirou. Faça login novamente para finalizar a compra.';
    }

    if (err.status === 0) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }

    return 'Não foi possível finalizar o pedido. Tente novamente.';
  }
}
