// Página do histórico da conta ativa. Carrega os pedidos da API e mostra a confirmação da compra ao chegar do checkout.

import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  effect,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth/auth.service';
import { ImagemProduto } from '../../shared/imagem-produto/imagem-produto';
import {
  formatarStatusPedido,
  normalizarStatusPedido,
  PedidoHistorico,
  PedidoService,
} from './services/pedido.service';

@Component({
  selector: 'app-pedidos',
  imports: [CurrencyPipe, DatePipe, RouterLink, ImagemProduto],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class Pedidos implements OnInit, OnDestroy {
  private pedidoService = inject(PedidoService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  // Estados claros da tela: carregando, erro, lista (ou vazio quando lista.length === 0)
  pedidos = signal<PedidoHistorico[]>([]);
  carregando = signal(false);
  erro = signal('');
  pedidoCriadoId = signal<number | null>(null);

  // Inicializado com o usuário atual para o effect() reagir só a trocas reais de conta/logout
  private ultimoUsuarioId: number | null = this.auth.usuario()?.id ?? null;
  private requisicaoAtual?: Subscription;

  constructor() {
    this.lerEstadoCheckout();

    // Garante que trocar de conta ou deslogar nunca mostre pedidos do usuário anterior
    effect(() => {
      const usuarioId = this.auth.usuario()?.id ?? null;
      if (this.ultimoUsuarioId === usuarioId) return;
      this.ultimoUsuarioId = usuarioId;

      this.requisicaoAtual?.unsubscribe();
      this.pedidos.set([]);
      this.erro.set('');
      this.pedidoCriadoId.set(null);

      if (usuarioId !== null) {
        this.carregarPedidos();
      } else {
        this.carregando.set(false);
      }
    });
  }

  /** Carrega o primeiro histórico quando há uma sessão e nenhuma consulta já foi iniciada. */
  ngOnInit(): void {
    if (this.ultimoUsuarioId !== null && !this.requisicaoAtual) {
      this.carregarPedidos();
    }
  }

  /** Cancela a assinatura da consulta quando a tela sai da árvore do Angular. */
  ngOnDestroy(): void {
    this.requisicaoAtual?.unsubscribe();
  }

  /** Substitui a consulta em andamento e atualiza os estados de carregamento, lista e erro. */
  carregarPedidos(): void {
    this.requisicaoAtual?.unsubscribe();
    this.carregando.set(true);
    this.erro.set('');

    this.requisicaoAtual = this.pedidoService.listarMeusPedidos().subscribe({
      next: (lista) => {
        this.pedidos.set(lista);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.erro.set(this.extrairMensagemErro(err));
        this.carregando.set(false);
      },
    });
  }

  // Converte o status vindo da API para exibição amigável na interface
  statusFormatado(status: string): string {
    return formatarStatusPedido(status);
  }

  statusNormalizado(status: string): string {
    return normalizarStatusPedido(status);
  }

  /** Lê o ID do checkout no estado do Router ou no histórico do navegador para exibir a confirmação. */
  private lerEstadoCheckout(): void {
    const navState = this.router.currentNavigation()?.extras.state as
      | { pedidoCriadoId?: unknown }
      | undefined;
    const browserState = this.isBrowser
      ? (window.history.state as { pedidoCriadoId?: unknown } | undefined)
      : undefined;
    const id = navState?.pedidoCriadoId ?? browserState?.pedidoCriadoId;

    if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
      this.pedidoCriadoId.set(id);
    }
  }

  /** Exibe o erro da API quando houver ou oferece mensagens específicas para sessão expirada e falha de rede. */
  private extrairMensagemErro(err: HttpErrorResponse): string {
    if (typeof err.error?.erro === 'string' && err.error.erro.trim()) {
      return err.error.erro;
    }
    if (err.status === 401) {
      return 'Sua sessão expirou. Faça login novamente para ver seus pedidos.';
    }
    if (err.status === 0) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
    return 'Não foi possível carregar seus pedidos. Tente novamente.';
  }
}
