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
  titulo = input.required<string>();
  abrirCuidados = output<void>();
  abrirSobre = output<void>();

  private readonly carrinho = inject(CarrinhoService);
  protected readonly auth = inject(AuthService);

  qtdCarrinho = this.carrinho.qtdItens;
  protected readonly menuAberto = signal(false);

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

  protected aoAbrirCuidados(): void {
    this.menuAberto.set(false);
    this.abrirCuidados.emit();
  }

  protected aoAbrirSobre(): void {
    this.menuAberto.set(false);
    this.abrirSobre.emit();
  }
}
