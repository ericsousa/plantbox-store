import { Component, inject, input } from '@angular/core';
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
  private carrinho = inject(CarrinhoService);
  protected readonly auth = inject(AuthService);

  qtdCarrinho = this.carrinho.qtdItens;

  sair(): void {
    this.auth.sair();
  }
}

