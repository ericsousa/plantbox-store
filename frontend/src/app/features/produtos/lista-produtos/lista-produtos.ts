import { Component, computed, inject, signal } from '@angular/core';
import { Produto } from '../../../model/produto';
import { CardProduto } from "../../produto/card-produto/card-produto";
import { ProdutoService } from '../services/produto.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { Router } from '@angular/router';

@Component({
  selector: 'app-lista-produtos',
  imports: [CardProduto],
  templateUrl: './lista-produtos.html',
  styleUrl: './lista-produtos.css',
})
export class ListaProdutos {

  private produtoService = inject(ProdutoService);

  private router = inject(Router);

 carregando = signal(true);

  private produtos = toSignal<Produto[],Produto[]>(this.produtoService.listar().pipe(finalize(() => this.carregando.set(false))), {initialValue: []});

  apenasPromo = signal(false);

 produtosExibidos = computed(() => 
 this.produtos());


  



}
