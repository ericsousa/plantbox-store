// Tela do carrinho. Confere os produtos locais com o catálogo e transforma a seleção do cliente em um pedido na API.

import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth/auth.service';
import { ItemPedido } from '../../../model/item-pedido';
import { ImagemProduto } from '../../../shared/imagem-produto/imagem-produto';
import { ItemPedidoEnvio, PedidoService } from '../../pedidos/services/pedido.service';
import { ProdutoService } from '../../produtos/services/produto.service';
import { CarrinhoService } from '../services/carrinho.service';

@Component({
  selector: 'app-carrinho',
  imports: [CurrencyPipe, RouterLink, ImagemProduto],
  templateUrl: './carrinho.html',
  styleUrl: './carrinho.css',
})
export class Carrinho implements OnInit {
  private readonly carrinho = inject(CarrinhoService);
  private readonly auth = inject(AuthService);
  private readonly pedidoService = inject(PedidoService);
  private readonly produtoService = inject(ProdutoService);
  private readonly router = inject(Router);
  private readonly pagina = inject(DestroyRef);

  readonly produtos = this.carrinho.itens;
  readonly total = this.carrinho.valorTotal;
  readonly qtdProd = this.carrinho.qtdItens;

  readonly verificando = signal(false);
  readonly falhaConsulta = signal(false);
  readonly finalizando = signal(false);
  readonly ocupado = computed(() => this.verificando() || this.finalizando());
  readonly avisos = signal<string[]>([]);
  readonly erroCheckout = signal('');

  /** Confere preço e estoque assim que a página é inicializada. */
  ngOnInit(): void {
    this.conferirProdutos();
  }

  /** Reconcilia o carrinho local com preços e estoques atuais, que podem ter mudado desde a última visita. */
  conferirProdutos(): void {
    if (this.ocupado() || this.produtos().length === 0) return;
    this.verificando.set(true);
    this.falhaConsulta.set(false);

    // Ao sair da página, cancela a leitura para evitar atualizar um carrinho mais novo.
    this.produtoService.listar().pipe(takeUntilDestroyed(this.pagina)).subscribe({
      next: (catalogo) => {
        this.avisos.set(this.carrinho.sincronizar(catalogo));
        this.verificando.set(false);
      },
      error: () => {
        // Uma falha de rede não significa que os itens deixaram de existir.
        this.verificando.set(false);
        this.falhaConsulta.set(true);
      },
    });
  }

  /** Aplica a quantidade digitada e devolve ao campo o valor aceito pelo carrinho. */
  atualizar(item: ItemPedido, campo: HTMLInputElement): void {
    // Deixa o cliente apagar o valor enquanto digita. O blur restaura o campo vazio.
    if (campo.value === '') return;
    const quantidade = campo.valueAsNumber;
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      campo.value = String(item.quantidade);
      return;
    }

    this.erroCheckout.set('');
    const limitada = Math.min(quantidade, item.produto.estoque);
    campo.value = String(limitada);
    this.carrinho.atualizarQtd(item.produto.id, limitada);
  }

  remover(id: number): void {
    this.erroCheckout.set('');
    this.carrinho.remover(id);
  }

  /** Esvazia o carrinho e limpa os avisos associados à seleção descartada. */
  limpar(): void {
    if (this.ocupado()) return;
    this.erroCheckout.set('');
    this.avisos.set([]);
    this.carrinho.limpar();
  }

  /**
   * Envia as quantidades e os preços exibidos à API, que valida os dados e calcula o total.
   * Com a confirmação, limpa o carrinho e abre o histórico com o ID do novo pedido.
   */
  checkout(): void {
    if (this.ocupado() || this.falhaConsulta() || !this.produtos().length) return;

    if (!this.auth.logado()) {
      this.router.navigate(['/login'], { queryParams: { retorno: 'carrinho' } });
      return;
    }

    // O servidor compara o preço exibido com o atual e calcula o total pelo banco.
    const itens: ItemPedidoEnvio[] = this.produtos().map(item => ({
      produtoId: item.produto.id,
      quantidade: item.quantidade,
      precoEsperado: item.produto.preco,
    }));

    this.finalizando.set(true);
    this.erroCheckout.set('');
    this.avisos.set([]);
    this.pedidoService.criarPedido(itens).subscribe({
      next: (pedido) => {
        // Só o sucesso do POST confirma que a venda foi registrada.
        this.carrinho.limpar();
        this.finalizando.set(false);
        this.router.navigate(['/pedidos'], { state: { pedidoCriadoId: pedido.id } });
      },
      error: (erro: HttpErrorResponse) => {
        this.finalizando.set(false);
        this.erroCheckout.set(this.mensagemErro(erro));
        // O catálogo pode mudar entre a consulta inicial e o clique em Finalizar.
        // Atualiza os valores sem reenviar a compra em nome do usuário.
        if (erro.status === 404 || erro.status === 409) this.conferirProdutos();
      },
    });
  }

  /** Prefere a mensagem da API e usa mensagens da tela para falhas de conexão ou respostas sem detalhe. */
  private mensagemErro(erro: HttpErrorResponse): string {
    if (erro.status === 0) return 'Não foi possível conectar ao servidor. Tente novamente.';
    if (erro.error?.codigo === 'PRECO_ALTERADO') {
      return 'O preço mudou e o pedido não foi registrado. Revise o carrinho.';
    }

    const mensagem = erro.error?.erro;
    if (erro.status === 409 && typeof erro.error?.disponivel === 'number') {
      return `${mensagem || 'Estoque insuficiente'}. Estoque disponível: ${erro.error.disponivel}.`;
    }
    return mensagem || 'Não foi possível finalizar o pedido. Tente novamente.';
  }
}
