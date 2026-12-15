// Cabeçalho da loja. Reúne navegação, estado da sessão, contador do carrinho e eventos dos modais.

import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CarrinhoService } from '../../features/carrinho/services/carrinho.service';
import { AuthService } from '../services/auth/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  // O componente pai fornece o título por input e recebe os pedidos de abertura dos modais por output.
  titulo = input.required<string>();
  abrirCuidados = output<void>();
  abrirSobre = output<void>();

  private readonly carrinho = inject(CarrinhoService);
  protected readonly auth = inject(AuthService);

  // A quantidade vem do signal calculado pelo serviço, então o cabeçalho acompanha mudanças feitas em outras telas.
  qtdCarrinho = this.carrinho.qtdItens;
  protected readonly menuAberto = signal(false);

  /** Fecha o menu móvel e delega o encerramento da sessão ao AuthService. */
  sair(): void {
    this.menuAberto.set(false);
    this.auth.sair();
  }

  protected alternarMenu(): void {
    this.menuAberto.update((aberto) => !aberto);
  }

  protected fecharMenu(): void {
    this.menuAberto.set(false);
  }

  /** Fecha o menu móvel antes de solicitar ao componente raiz a abertura do guia de cuidados. */
  protected aoAbrirCuidados(): void {
    this.menuAberto.set(false);
    this.abrirCuidados.emit();
  }

  /** Fecha o menu móvel antes de solicitar ao componente raiz a abertura das informações sobre a loja. */
  protected aoAbrirSobre(): void {
    this.menuAberto.set(false);
    this.abrirSobre.emit();
  }
}
