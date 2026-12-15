/* ==========================================================================
   PlantBox Docs — Módulo 3B: Front-end Arquivo por Arquivo (Carrinho, Pedidos, Admin)
   ========================================================================== */
(function () {
  const DOCS = window.PLANTBOX_DOCS;

  DOCS.pages.push(
    /* ----------------------------------------------------------------------
       PÁGINA: CARRINHO & CHECKOUT
       ---------------------------------------------------------------------- */
    {
      id: 'fe-carrinho',
      group: 'fe-arquivos',
      shortTitle: 'Carrinho & Checkout',
      title: 'Arquivo por Arquivo: CarrinhoService e Tela de Checkout',
      tag: 'Fluxo',
      readTime: '7 min de leitura',
      keywords: 'carrinho.service.ts carrinho.ts carrinho.html localStorage estoque checkout finalizar compra 409',
      lead: 'Veja o código completo de como o carrinho controla estoque no navegador, persiste no localStorage via effect() e finaliza compras reais na API.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: O que este módulo garante</p>
          <ul>
            <li><strong><code>CarrinhoService</code>:</strong> fonte única de verdade (<code>_listaItens</code>), calcula <code>qtdItens</code> e <code>valorTotal</code> via <code>computed()</code> e grava no <code>localStorage</code> automaticamente via <code>effect()</code>.</li>
            <li><strong>Blindagem contra dados ruins:</strong> ao carregar do <code>localStorage</code>, descarta itens corrompidos e nunca deixa a quantidade passar do <code>estoque</code>.</li>
            <li><strong>Checkout seguro:</strong> se o visitante não estiver logado, vai para <code>/login</code> <strong>sem perder o carrinho</strong>. Se a API retornar erro (ex.: <code>409</code> estoque insuficiente), mantém o carrinho intacto e exibe o motivo.</li>
          </ul>
        </div>

        <h2>1. Estado Global do Carrinho: <code>CarrinhoService</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/carrinho/services/carrinho.service.ts</span>
          <span class="file-banner-role">Signals + computed + effect + localStorage</span>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/services/carrinho.service.ts">import { computed, effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ItemPedido } from '../../../model/item-pedido';
import { Produto } from '../../../model/produto';

const CHAVE_CARRINHO = 'plantbox_carrinho';
const CHAVE_CARRINHO_ANTIGA = 'lojatp1_carrinho';

@Injectable({
  providedIn: 'root',
})
export class CarrinhoService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private _listaItens = signal&lt;ItemPedido[]&gt;(this._carregarProdutos());

  itens = this._listaItens.asReadonly();
  qtdItens = computed(() =&gt; this._listaItens().reduce((s, i) =&gt; s + i.quantidade, 0));
  valorTotal = computed(() =&gt;
    this._listaItens().reduce((s, i) =&gt; s + i.quantidade * i.produto.preco, 0),
  );

  constructor() {
    effect(() =&gt; {
      // Persiste o VALOR do signal (_listaItens()), somente no navegador (compatível com SSR)
      const listaAtual = this._listaItens();
      if (!this.isBrowser) return;

      try {
        localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(listaAtual));
        localStorage.removeItem(CHAVE_CARRINHO_ANTIGA);
      } catch {
        // Ignora falhas de armazenamento (ex.: modo privado ou cota cheia)
      }
    });
  }

  private _carregarProdutos(): ItemPedido[] {
    if (!this.isBrowser) return [];

    try {
      const conteudo = localStorage.getItem(CHAVE_CARRINHO)
        ?? localStorage.getItem(CHAVE_CARRINHO_ANTIGA);
      if (!conteudo) return [];

      const lista = JSON.parse(conteudo);
      if (!Array.isArray(lista)) {
        localStorage.removeItem(CHAVE_CARRINHO);
        return [];
      }

      // Descarta itens corrompidos ou fora do contrato e limita a quantidade ao estoque
      return lista
        .filter((item): item is ItemPedido =&gt; this._itemValido(item))
        .map((item) =&gt; ({
          produto: item.produto,
          quantidade: Math.min(item.quantidade, item.produto.estoque),
        }));
    } catch {
      try { localStorage.removeItem(CHAVE_CARRINHO); } catch {}
      return [];
    }
  }

  private _itemValido(item: unknown): item is ItemPedido {
    if (!item || typeof item !== 'object') return false;
    const { produto, quantidade } = item as Partial&lt;ItemPedido&gt;;
    if (!produto || typeof produto !== 'object') return false;

    const idValido = typeof produto.id === 'number' &amp;&amp; Number.isInteger(produto.id) &amp;&amp; produto.id &gt; 0;
    const nomeValido = typeof produto.nome === 'string' &amp;&amp; produto.nome.trim().length &gt; 0;
    const precoValido = typeof produto.preco === 'number' &amp;&amp; Number.isFinite(produto.preco) &amp;&amp; produto.preco &gt;= 0;
    const estoqueValido =
      typeof produto.estoque === 'number' &amp;&amp; Number.isInteger(produto.estoque) &amp;&amp; produto.estoque &gt; 0;
    const qtdValida = typeof quantidade === 'number' &amp;&amp; Number.isInteger(quantidade) &amp;&amp; quantidade &gt; 0;

    return idValido &amp;&amp; nomeValido &amp;&amp; precoValido &amp;&amp; estoqueValido &amp;&amp; qtdValida;
  }

  adicionar(produto: Produto, quantidade = 1): void {
    if (!produto || !Number.isInteger(produto.estoque) || produto.estoque &lt;= 0) return;
    if (!Number.isInteger(quantidade) || quantidade &lt;= 0) return;

    const itens = this._listaItens();
    const idx = itens.findIndex((it) =&gt; it.produto.id === produto.id);

    if (idx &gt; -1) {
      // Gera um NOVO array para disparar computed() e effect(), respeitando o limite de estoque
      const novaQtd = Math.min(produto.estoque, itens[idx].quantidade + quantidade);
      this._listaItens.set(
        itens.map((item, i) =&gt; (i === idx ? { produto, quantidade: novaQtd } : item)),
      );
      return;
    }

    const qtdLimitada = Math.min(produto.estoque, quantidade);
    this._listaItens.set([...itens, { quantidade: qtdLimitada, produto }]);
  }

  remover(id: number): void {
    this._listaItens.set(this._listaItens().filter((i) =&gt; i.produto.id !== id));
  }

  atualizarQtd(id: number, quantidade: number): void {
    if (!Number.isInteger(quantidade)) return;
    if (quantidade &lt;= 0) {
      this.remover(id);
      return;
    }

    const itens = this._listaItens();
    const existente = itens.find((it) =&gt; it.produto.id === id);
    if (!existente) return;

    if (existente.produto.estoque &lt;= 0) {
      this.remover(id);
      return;
    }

    const qtdLimitada = Math.min(existente.produto.estoque, quantidade);
    this._listaItens.set(
      itens.map((item) =&gt; (item.produto.id === id ? { ...item, quantidade: qtdLimitada } : item)),
    );
  }

  limpar(): void {
    this._listaItens.set([]);
  }
}</code></pre>

        <h2>2. Tela <code>Carrinho</code> (Código Completo: <code>.ts</code> + <code>.html</code>)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/carrinho/carrinho/carrinho.ts &amp; carrinho.html</span>
          <span class="file-banner-role">Tela /carrinho + Checkout Real</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">carrinho.ts (completo)</button>
            <button type="button" class="tab-btn">carrinho.html (completo)</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/carrinho/carrinho.ts">import { CommonModule, registerLocaleData } from '@angular/common';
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
      const atual = this.produtos().find((i) =&gt; i.produto.id === id);
      if (atual) input.value = String(atual.quantidade);
      return;
    }

    this.carrinho.atualizarQtd(id, qtd);

    // Sincroniza o input caso a quantidade tenha sido limitada ao estoque disponível
    const atualizado = this.produtos().find((i) =&gt; i.produto.id === id);
    if (atualizado &amp;&amp; String(atualizado.quantidade) !== input.value) {
      input.value = String(atualizado.quantidade);
    }
  }

  restaurarInputSeVazio(id: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value.trim() !== '') return;

    const atual = this.produtos().find((i) =&gt; i.produto.id === id);
    if (atual) input.value = String(atual.quantidade);
  }

  limpar(): void {
    if (this.finalizando()) return;
    this.erroCheckout.set('');
    this.carrinho.limpar();
  }

  checkout(): void {
    if (this.produtos().length === 0 || this.finalizando()) return;

    // Visitante não perde os itens do carrinho: é redirecionado para fazer login
    if (!this.auth.logado()) {
      this.router.navigate(['/login']);
      return;
    }

    const itens: ItemPedidoEnvio[] = this.produtos().map((item) =&gt; ({
      produtoId: item.produto.id,
      quantidade: item.quantidade,
    }));

    this.finalizando.set(true);
    this.erroCheckout.set('');

    this.pedidoService.criarPedido(itens).subscribe({
      next: (pedidoCriado) =&gt; {
        // Só limpa o carrinho depois da confirmação (201) da API
        this.carrinho.limpar();
        this.finalizando.set(false);
        this.router.navigate(['/pedidos'], {
          state: { pedidoCriadoId: pedidoCriado.id },
        });
      },
      error: (err: HttpErrorResponse) =&gt; {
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
      if (mensagemApi &amp;&amp; typeof disponivel === 'number') {
        return \`\${mensagemApi}. Estoque disponível: \${disponivel}.\`;
      }
      return mensagemApi || 'Estoque insuficiente para um ou mais itens do carrinho.';
    }
    if (mensagemApi) return mensagemApi;
    if (err.status === 401) return 'Sua sessão expirou. Faça login novamente para finalizar a compra.';
    if (err.status === 0) return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    return 'Não foi possível finalizar o pedido. Tente novamente.';
  }
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/features/carrinho/carrinho/carrinho.html">&lt;section class="carrinho"&gt;
  &lt;h2&gt;Meu Carrinho&lt;/h2&gt;

  @if (erroCheckout()) {
    &lt;p class="alerta erro" role="alert"&gt;{{ erroCheckout() }}&lt;/p&gt;
  }

  @if (produtos().length === 0) {
    &lt;p&gt;Seu carrinho está vazio.&lt;/p&gt;
    &lt;a class="btn primary" (click)="continuarComprando()"&gt;Continuar comprando&lt;/a&gt;
  } @else {
    &lt;div class="lista"&gt;
      @for (item of produtos(); track item.produto.id) {
        &lt;div class="item"&gt;
          &lt;img class="thumb" [src]="item.produto.imageUrl" [alt]="item.produto.nome"/&gt;
          &lt;div class="info"&gt;
            &lt;h3&gt;{{ item.produto.nome }}&lt;/h3&gt;
            &lt;p class="preco"&gt;{{ item.produto.preco | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}&lt;/p&gt;
            &lt;div class="qtd"&gt;
              &lt;label&gt;Qtd&lt;/label&gt;
              &lt;input type="number" min="1" step="1"
                     [max]="item.produto.estoque"
                     [value]="item.quantidade"
                     [disabled]="finalizando()"
                     (input)="atualizar(item.produto.id, $event)"
                     (blur)="restaurarInputSeVazio(item.produto.id, $event)" /&gt;
            &lt;/div&gt;
            &lt;div class="acoes"&gt;
              &lt;button class="btn ghost" [disabled]="finalizando()"
                      (click)="remover(item.produto.id)"&gt;Remover&lt;/button&gt;
            &lt;/div&gt;
          &lt;/div&gt;
        &lt;/div&gt;
      }
    &lt;/div&gt;
    &lt;div class="resumo"&gt;
      &lt;p&gt;Total: &lt;strong&gt;{{ total() | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}&lt;/strong&gt;&lt;/p&gt;
      &lt;div class="botoes"&gt;
        &lt;button class="btn ghost" [disabled]="finalizando()" (click)="limpar()"&gt;Limpar Carrinho&lt;/button&gt;
        &lt;button class="btn primary" [disabled]="finalizando()" (click)="checkout()"&gt;
          {{ finalizando() ? 'Finalizando...' : 'Finalizar Compra' }}
        &lt;/button&gt;
      &lt;/div&gt;
    &lt;/div&gt;
  }
&lt;/section&gt;</code></pre>
          </div>
        </div>

        <p><strong>Detalhes sutis que evitam bugs reais:</strong></p>
        <ul>
          <li><span class="line-ref">carrinho.ts:43</span> Enquanto o usuário apaga o número no <code>&lt;input&gt;</code> para digitar outro valor (campo fica temporariamente <code>""</code>), <code>atualizar()</code> retorna sem excluir o item; se ele sair do campo ainda vazio, o evento <code>(blur)</code> chama <code>restaurarInputSeVazio()</code>.</li>
          <li><span class="line-ref">carrinho.ts:76</span> <code>[disabled]="finalizando()"</code> e a trava <code>if (this.finalizando()) return;</code> impedem que dois cliques rápidos criem dois pedidos duplicados no banco.</li>
          <li><span class="line-ref">carrinho.ts:97</span> <code>state: { pedidoCriadoId: pedidoCriado.id }</code> passa o ID do pedido recém-criado para a rota <code>/pedidos</code> sem sujar a URL!</li>
        </ul>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: MEUS PEDIDOS (HISTÓRICO)
       ---------------------------------------------------------------------- */
    {
      id: 'fe-pedidos',
      group: 'fe-arquivos',
      shortTitle: 'Meus Pedidos',
      title: 'Arquivo por Arquivo: PedidoService e Tela Meus Pedidos',
      readTime: '6 min de leitura',
      keywords: 'pedido.service.ts pedidos.ts pedidos.html historico compras navigation state effect ngOnDestroy',
      lead: 'Como o histórico de compras é buscado na API, como o banner de "Pedido realizado!" funciona e como o componente evita vazar dados entre contas diferentes.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li><strong><code>PedidoService</code>:</strong> define as interfaces TypeScript (DTOs) e chama <code>POST /api/pedidos</code> e <code>GET /api/pedidos/meus</code> (o JWT vai pelo <code>authInterceptor</code>).</li>
            <li><strong><code>Pedidos</code> (<code>/pedidos</code>):</strong> rota protegida por <code>autenticadoGuard</code>. Exibe 4 estados claros: <em>Carregando</em>, <em>Erro com botão Tentar novamente</em>, <em>Vazio</em> e <em>Lista de Cards</em>.</li>
            <li><strong><code>lerEstadoCheckout()</code>:</strong> lê o <code>pedidoCriadoId</code> vindo do <code>Carrinho</code> para mostrar o banner verde de confirmação.</li>
            <li><strong><code>effect()</code> + <code>ngOnDestroy()</code>:</strong> se o usuário trocar de conta ou sair da tela com requisição em andamento, cancela a chamada anterior (<code>unsubscribe()</code>) para nunca mostrar pedidos da conta errada.</li>
          </ul>
        </div>

        <h2>1. Serviço HTTP e Contratos: <code>PedidoService</code></h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/pedidos/services/pedido.service.ts</span>
          <span class="file-banner-role">DTOs + HTTP de Pedidos</span>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/pedidos/services/pedido.service.ts">import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../../core/config/api';

export interface ItemPedidoEnvio {
  produtoId: number;
  quantidade: number;
}

export interface PedidoCriado {
  id: number;
  total: number;
  status: string;
  criadoEm: string;
}

export interface ItemPedidoHistorico {
  produtoId: number;
  nome: string;
  imagemUrl: string;
  quantidade: number;
  precoUnitario: number;
}

export interface PedidoHistorico {
  id: number;
  total: number;
  status: string;
  criadoEm: string;
  itens: ItemPedidoHistorico[];
}

@Injectable({ providedIn: 'root' })
export class PedidoService {
  private http = inject(HttpClient);
  private apiUrl = \`\${API_URL}/pedidos\`;

  criarPedido(itens: ItemPedidoEnvio[]): Observable&lt;PedidoCriado&gt; {
    return this.http.post&lt;PedidoCriado&gt;(this.apiUrl, { itens });
  }

  listarMeusPedidos(): Observable&lt;PedidoHistorico[]&gt; {
    return this.http.get&lt;PedidoHistorico[]&gt;(\`\${this.apiUrl}/meus\`);
  }
}</code></pre>

        <h2>2. Tela <code>Pedidos</code> (Código Completo: <code>.ts</code> + <code>.html</code>)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/pedidos/pedidos.ts &amp; pedidos.html</span>
          <span class="file-banner-role">Tela /pedidos (Histórico Autenticado)</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">pedidos.ts (completo)</button>
            <button type="button" class="tab-btn">pedidos.html (completo)</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/pedidos/pedidos.ts">import { CurrencyPipe, DatePipe, isPlatformBrowser, registerLocaleData } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { Component, effect, inject, LOCALE_ID, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth/auth.service';
import { PedidoHistorico, PedidoService } from './services/pedido.service';

registerLocaleData(localePt);
registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-pedidos',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class Pedidos implements OnInit, OnDestroy {
  private pedidoService = inject(PedidoService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  pedidos = signal&lt;PedidoHistorico[]&gt;([]);
  carregando = signal(false);
  erro = signal('');
  pedidoCriadoId = signal&lt;number | null&gt;(null);

  // Inicializado com o usuário atual para o effect() reagir só a trocas reais de conta/logout
  private ultimoUsuarioId: number | null = this.auth.usuario()?.id ?? null;
  private requisicaoAtual?: Subscription;

  constructor() {
    this.lerEstadoCheckout();

    // Garante que trocar de conta ou deslogar nunca mostre pedidos do usuário anterior
    effect(() =&gt; {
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

  ngOnInit(): void {
    if (this.ultimoUsuarioId !== null &amp;&amp; !this.requisicaoAtual) {
      this.carregarPedidos();
    }
  }

  ngOnDestroy(): void {
    this.requisicaoAtual?.unsubscribe();
  }

  carregarPedidos(): void {
    this.requisicaoAtual?.unsubscribe();
    this.carregando.set(true);
    this.erro.set('');

    this.requisicaoAtual = this.pedidoService.listarMeusPedidos().subscribe({
      next: (lista) =&gt; {
        this.pedidos.set(lista);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) =&gt; {
        this.erro.set(this.extrairMensagemErro(err));
        this.carregando.set(false);
      },
    });
  }

  private lerEstadoCheckout(): void {
    const navState = this.router.currentNavigation()?.extras.state as { pedidoCriadoId?: unknown } | undefined;
    const browserState = this.isBrowser
      ? (window.history.state as { pedidoCriadoId?: unknown } | undefined)
      : undefined;
    const id = navState?.pedidoCriadoId ?? browserState?.pedidoCriadoId;

    if (typeof id === 'number' &amp;&amp; Number.isInteger(id) &amp;&amp; id &gt; 0) {
      this.pedidoCriadoId.set(id);
    }
  }

  private extrairMensagemErro(err: HttpErrorResponse): string {
    if (typeof err.error?.erro === 'string' &amp;&amp; err.error.erro.trim()) return err.error.erro;
    if (err.status === 401) return 'Sua sessão expirou. Faça login novamente para ver seus pedidos.';
    if (err.status === 0) return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    return 'Não foi possível carregar seus pedidos. Tente novamente.';
  }
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/features/pedidos/pedidos.html">&lt;section class="pedidos-page"&gt;
  &lt;header class="pedidos-header"&gt;
    &lt;h2&gt;Meus Pedidos&lt;/h2&gt;
    &lt;p class="sub"&gt;Acompanhe o histórico das compras realizadas na sua conta.&lt;/p&gt;
  &lt;/header&gt;

  @if (pedidoCriadoId()) {
    &lt;p class="alerta sucesso" role="status"&gt;
      Pedido #{{ pedidoCriadoId() }} realizado com sucesso!
    &lt;/p&gt;
  }

  @if (carregando()) {
    &lt;div class="estado-card"&gt;&lt;p&gt;Carregando seus pedidos...&lt;/p&gt;&lt;/div&gt;
  } @else if (erro()) {
    &lt;div class="estado-card estado-erro" role="alert"&gt;
      &lt;p&gt;{{ erro() }}&lt;/p&gt;
      &lt;button type="button" class="btn btn-primario" (click)="carregarPedidos()"&gt;Tentar novamente&lt;/button&gt;
    &lt;/div&gt;
  } @else if (pedidos().length === 0) {
    &lt;div class="estado-card"&gt;
      &lt;p&gt;Você ainda não fez nenhum pedido.&lt;/p&gt;
      &lt;a class="btn btn-primario" routerLink="/produtos"&gt;Ver produtos&lt;/a&gt;
    &lt;/div&gt;
  } @else {
    &lt;div class="lista-pedidos"&gt;
      @for (pedido of pedidos(); track pedido.id) {
        &lt;article class="pedido-card"&gt;
          &lt;div class="pedido-topo"&gt;
            &lt;div class="pedido-meta"&gt;
              &lt;h3&gt;Pedido #{{ pedido.id }}&lt;/h3&gt;
              &lt;span class="pedido-data"&gt;
                {{ pedido.criadoEm | date:'dd/MM/yyyy HH:mm':'':'pt-BR' }}
              &lt;/span&gt;
            &lt;/div&gt;
            &lt;span class="badge-status"&gt;{{ pedido.status }}&lt;/span&gt;
          &lt;/div&gt;

          &lt;ul class="pedido-itens"&gt;
            @for (item of pedido.itens; track item.produtoId) {
              &lt;li class="pedido-item"&gt;
                @if (item.imagemUrl) {
                  &lt;img class="item-thumb" [src]="item.imagemUrl" [alt]="item.nome" /&gt;
                } @else {
                  &lt;div class="item-thumb item-sem-imagem"&gt;Sem foto&lt;/div&gt;
                }
                &lt;div class="item-info"&gt;
                  &lt;strong class="item-nome"&gt;{{ item.nome }}&lt;/strong&gt;
                  &lt;span class="item-detalhe"&gt;
                    {{ item.quantidade }}x {{ item.precoUnitario | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}
                  &lt;/span&gt;
                &lt;/div&gt;
                &lt;div class="item-subtotal"&gt;
                  {{ (item.quantidade * item.precoUnitario) | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}
                &lt;/div&gt;
              &lt;/li&gt;
            }
          &lt;/ul&gt;

          &lt;div class="pedido-rodape"&gt;
            &lt;span&gt;Total do pedido&lt;/span&gt;
            &lt;strong class="pedido-total"&gt;{{ pedido.total | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}&lt;/strong&gt;
          &lt;/div&gt;
        &lt;/article&gt;
      }
    &lt;/div&gt;
  }
&lt;/section&gt;</code></pre>
          </div>
        </div>

        <p><strong>Por que <code>ultimoUsuarioId</code> é inicializado na linha 32?</strong> Quando a tela abre pela primeira vez após o checkout, <code>lerEstadoCheckout()</code> seta <code>pedidoCriadoId</code>. Se o <code>effect()</code> rodasse resetando <code>pedidoCriadoId.set(null)</code> na primeira execução, o banner verde sumiria instantaneamente! Comparando com <code>ultimoUsuarioId</code>, o <code>effect()</code> só limpa tudo quando há de fato uma troca de conta.</p>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: PAINEL ADMIN (CRUD)
       ---------------------------------------------------------------------- */
    {
      id: 'fe-admin',
      group: 'fe-arquivos',
      shortTitle: 'Painel Admin (CRUD)',
      title: 'Arquivo por Arquivo: AdminProdutoService e Painel /admin',
      tag: 'Admin',
      readTime: '7 min de leitura',
      keywords: 'admin-produto.service.ts admin.ts admin.html crud criar editar excluir estoque 409 confirmacao inline',
      lead: 'Dissecando o painel administrativo completo: um único formulário para Criar e Editar, atualização imediata da tabela via Signals e confirmação inline de exclusão.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: Como o painel <code>/admin</code> é estruturado</p>
          <ul>
            <li>Acesso protegido no front pelo <code>adminGuard</code> e no back por <code>autenticar</code> + <code>somenteAdmin</code>.</li>
            <li><strong>Formulário único inteligente:</strong> o signal <code>editandoId()</code> decide tudo — se for <code>null</code>, envia <code>POST</code> (criar); se tiver um ID, envia <code>PUT /api/produtos/:id</code> (editar).</li>
            <li><strong>Sem <code>window.confirm()</code> feio:</strong> clicar em <em>Excluir</em> seta <code>confirmandoExclusaoId</code> para mostrar os botões inline <em>Confirmar / Cancelar</em> naquela linha.</li>
            <li><strong>Erro <code>409 Conflict</code>:</strong> se o produto já tiver vendas no banco, a linha não é removida e o painel orienta a zerar o estoque.</li>
          </ul>
        </div>

        <h2>1. Serviço CRUD: <code>AdminProdutoService</code></h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/admin/admin-produto.service.ts</span>
          <span class="file-banner-role">CRUD Completo (GET, POST, PUT, DELETE)</span>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/admin/admin-produto.service.ts">import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../core/config/api';

export interface ProdutoAdmin {
  id: number;
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

export interface ProdutoAdminPayload {
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

@Injectable({ providedIn: 'root' })
export class AdminProdutoService {
  private http = inject(HttpClient);
  private apiUrl = \`\${API_URL}/produtos\`;

  listar(): Observable&lt;ProdutoAdmin[]&gt; {
    return this.http.get&lt;ProdutoAdmin[]&gt;(this.apiUrl);
  }
  criar(dados: ProdutoAdminPayload): Observable&lt;ProdutoAdmin&gt; {
    return this.http.post&lt;ProdutoAdmin&gt;(this.apiUrl, dados);
  }
  atualizar(id: number, dados: ProdutoAdminPayload): Observable&lt;ProdutoAdmin&gt; {
    return this.http.put&lt;ProdutoAdmin&gt;(\`\${this.apiUrl}/\${id}\`, dados);
  }
  excluir(id: number): Observable&lt;void&gt; {
    return this.http.delete&lt;void&gt;(\`\${this.apiUrl}/\${id}\`); // API responde 204 No Content
  }
}</code></pre>

        <h2>2. Componente Completo: <code>Admin</code> (<code>admin.ts</code>)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/admin/admin.ts</span>
          <span class="file-banner-role">Tela /admin — Máquina de Estados com Signals</span>
        </div>

        <p>Repare como todos os estados da interface são separados em Signals bem nomeados (listagem, formulário e exclusão), facilitando ler e testar cada ação:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/admin/admin.ts">import { CurrencyPipe, registerLocaleData } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { Component, inject, LOCALE_ID, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminProdutoService, ProdutoAdmin, ProdutoAdminPayload } from './admin-produto.service';

registerLocaleData(localePt);

@Component({
  selector: 'app-admin',
  imports: [FormsModule, CurrencyPipe],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class Admin implements OnInit {
  private adminService = inject(AdminProdutoService);

  // 1. Estado da listagem
  produtos = signal&lt;ProdutoAdmin[]&gt;([]);
  carregando = signal(false);
  erroLista = signal('');

  // 2. Estado do formulário único (null = criar, number = editar)
  editandoId = signal&lt;number | null&gt;(null);
  salvando = signal(false);
  erroFormulario = signal('');
  mensagemSucesso = signal('');

  // 3. Estado da confirmação inline de exclusão
  confirmandoExclusaoId = signal&lt;number | null&gt;(null);
  excluindoId = signal&lt;number | null&gt;(null);
  erroAcao = signal('');

  form = {
    nome: '',
    preco: null as number | null,
    imagemUrl: '',
    estoque: null as number | null,
  };

  ngOnInit(): void {
    this.carregarProdutos();
  }

  carregarProdutos(): void {
    this.carregando.set(true);
    this.erroLista.set('');
    this.adminService.listar().subscribe({
      next: (lista) =&gt; {
        this.produtos.set(lista);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) =&gt; {
        this.erroLista.set(this.extrairMensagemErro(err, 'Não foi possível carregar os produtos.'));
        this.carregando.set(false);
      },
    });
  }

  iniciarEdicao(produto: ProdutoAdmin): void {
    this.editandoId.set(produto.id);
    this.form = {
      nome: produto.nome,
      preco: produto.preco,
      imagemUrl: produto.imagemUrl ?? '',
      estoque: produto.estoque,
    };
    this.erroFormulario.set('');
    this.erroAcao.set('');
    this.mensagemSucesso.set('');
    this.confirmandoExclusaoId.set(null);
  }

  cancelarEdicao(): void {
    this.editandoId.set(null);
    this.limparFormulario();
    this.erroFormulario.set('');
  }

  salvar(): void {
    if (this.salvando()) return;
    this.erroFormulario.set('');
    this.erroAcao.set('');
    this.mensagemSucesso.set('');

    const payload = this.montarPayloadValidado();
    if (!payload) return;

    this.salvando.set(true);
    const idAtual = this.editandoId();

    if (idAtual === null) {
      // MODO CRIAÇÃO (POST)
      this.adminService.criar(payload).subscribe({
        next: (criado) =&gt; {
          this.produtos.update((lista) =&gt; [...lista, criado]);
          this.limparFormulario();
          this.mensagemSucesso.set('Produto cadastrado com sucesso.');
          this.salvando.set(false);
        },
        error: (err: HttpErrorResponse) =&gt; {
          this.erroFormulario.set(this.extrairMensagemErro(err, 'Não foi possível cadastrar o produto.'));
          this.salvando.set(false);
        },
      });
    } else {
      // MODO EDIÇÃO (PUT)
      this.adminService.atualizar(idAtual, payload).subscribe({
        next: (atualizado) =&gt; {
          this.produtos.update((lista) =&gt;
            lista.map((item) =&gt; (item.id === atualizado.id ? atualizado : item))
          );
          this.editandoId.set(null);
          this.limparFormulario();
          this.mensagemSucesso.set('Produto atualizado com sucesso.');
          this.salvando.set(false);
        },
        error: (err: HttpErrorResponse) =&gt; {
          this.erroFormulario.set(this.extrairMensagemErro(err, 'Não foi possível atualizar o produto.'));
          this.salvando.set(false);
        },
      });
    }
  }

  pedirConfirmacaoExclusao(id: number): void {
    this.erroAcao.set('');
    this.mensagemSucesso.set('');
    this.confirmandoExclusaoId.set(id);
  }

  cancelarExclusao(): void {
    this.confirmandoExclusaoId.set(null);
  }

  confirmarExclusao(produto: ProdutoAdmin): void {
    if (this.excluindoId() !== null) return;
    this.excluindoId.set(produto.id);
    this.erroAcao.set('');
    this.mensagemSucesso.set('');

    this.adminService.excluir(produto.id).subscribe({
      next: () =&gt; {
        this.produtos.update((lista) =&gt; lista.filter((item) =&gt; item.id !== produto.id));
        if (this.editandoId() === produto.id) this.cancelarEdicao();
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
        this.mensagemSucesso.set('Produto excluído com sucesso.');
      },
      error: (err: HttpErrorResponse) =&gt; {
        if (err.status === 409) {
          this.erroAcao.set(
            err.error?.erro ?? 'Este produto já foi vendido e não pode ser excluído. Edite o produto e zere o estoque.'
          );
        } else {
          this.erroAcao.set(this.extrairMensagemErro(err, 'Não foi possível excluir o produto.'));
        }
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
      },
    });
  }

  private montarPayloadValidado(): ProdutoAdminPayload | null {
    const nome = this.form.nome.trim();
    if (!nome) { this.erroFormulario.set('Informe o nome do produto.'); return null; }

    const preco = Number(this.form.preco);
    if (this.form.preco === null || !Number.isFinite(preco) || preco &lt; 0) {
      this.erroFormulario.set('O preço deve ser um número maior ou igual a zero.');
      return null;
    }

    const estoque = Number(this.form.estoque);
    if (this.form.estoque === null || !Number.isInteger(estoque) || estoque &lt; 0) {
      this.erroFormulario.set('O estoque deve ser um número inteiro maior ou igual a zero.');
      return null;
    }

    return { nome, preco, imagemUrl: this.form.imagemUrl.trim(), estoque };
  }

  private limparFormulario(): void {
    this.form = { nome: '', preco: null, imagemUrl: '', estoque: null };
  }

  private extrairMensagemErro(err: HttpErrorResponse, padrao: string): string {
    if (err.error?.erro) return err.error.erro;
    if (err.status === 401) return 'Sessão expirada. Faça login novamente.';
    if (err.status === 403) return 'Acesso permitido apenas para administradores.';
    return padrao;
  }
}</code></pre>

        <p><strong>Repare como a lista se atualiza sem precisar recarregar da API:</strong></p>
        <ul>
          <li><strong>Criar (linha 98):</strong> <code>this.produtos.update((lista) =&gt; [...lista, criado])</code> adiciona o novo produto retornado pelo <code>INSERT ... RETURNING</code>.</li>
          <li><strong>Editar (linha 112):</strong> <code>lista.map((item) =&gt; item.id === atualizado.id ? atualizado : item)</code> troca apenas a linha alterada.</li>
          <li><strong>Excluir (linha 146):</strong> <code>lista.filter((item) =&gt; item.id !== produto.id)</code> remove a linha da tabela e, se o admin estava editando justamente aquele produto, chama <code>cancelarEdicao()</code>.</li>
        </ul>
      `,
    }
  );
})();
