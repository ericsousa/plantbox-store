import { CommonModule } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CarrinhoService } from '../../features/carrinho/services/carrinho.service';
import { AuthService } from '../services/auth/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  titulo = input.required<string>()
  textoSobre = output<string>();
  private carrinho = inject(CarrinhoService)
  protected readonly auth = inject(AuthService);

  qtdCarrinho = this.carrinho.qtdItens;

  enviarSobre():void{
    this.textoSobre.emit('Tecnicas de Programação 1.\n Desenvolvido Por Pedro Paulo')
  }

  exibirMensagem(msg: string): void {
    alert(msg);
  }

  sair(): void{
    this.auth.sair();
  }
  
}

