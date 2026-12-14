/* ==========================================================================
   PlantBox Docs — Módulo 3A: Front-end Arquivo por Arquivo (Core, Catálogo, Auth)
   ========================================================================== */
(function () {
  const DOCS = window.PLANTBOX_DOCS;

  DOCS.pages.push(
    /* ----------------------------------------------------------------------
       PÁGINA: BOOTSTRAP, LAYOUT, CORE, MODELS & SHARED
       ---------------------------------------------------------------------- */
    {
      id: 'fe-bootstrap-core',
      group: 'fe-arquivos',
      shortTitle: 'Bootstrap, Core & Shared',
      title: 'Arquivo por Arquivo: Bootstrap, Layout, Models e Shared',
      readTime: '7 min de leitura',
      keywords: 'index.html main.ts main.server.ts server.ts environment api.ts header footer logger produto.ts item-pedido.ts truncar desconto quantidade-controle',
      lead: 'Como o Angular nasce no navegador, como o Header reage ao login e ao carrinho em tempo real e o papel de cada arquivo em core/, model/ e shared/.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: Ordem de inicialização</p>
          <ul>
            <li>O navegador abre <code>index.html</code> (<code>&lt;app-root&gt;</code>) → <code>main.ts</code> executa <code>bootstrapApplication(App, appConfig)</code>.</li>
            <li><code>App</code> desenha a moldura fixa: <code>Header</code> (em cima) + <code>&lt;router-outlet&gt;</code> (miolo que troca) + <code>Footer</code> (embaixo).</li>
            <li><code>environments/*</code> + <code>core/config/api.ts</code> definem qual URL da API o front vai chamar (<code>localhost:3000</code> ou Vercel).</li>
            <li><code>model/</code> define as interfaces TypeScript (<code>Produto</code>, <code>ItemPedido</code>) e <code>shared/</code> guarda pipes e controles reutilizáveis.</li>
          </ul>
        </div>

        <h2>1. Inicialização: <code>index.html</code>, <code>main.ts</code> e <code>environments/</code></h2>

        <div class="file-banner">
          <span class="file-banner-path">frontend/src/main.ts &amp; frontend/src/index.html</span>
          <span class="file-banner-role">Ponto de partida do Angular</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">main.ts (Browser)</button>
            <button type="button" class="tab-btn">main.server.ts (SSR)</button>
            <button type="button" class="tab-btn">index.html</button>
            <button type="button" class="tab-btn">environments &amp; api.ts</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/main.ts">import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) =&gt; console.error(err));</code></pre>
            <p style="margin:10px 0 0;font-size:13.5px">Monta o componente raiz <code>App</code> dentro da tag <code>&lt;app-root&gt;</code> aplicando os providers de <code>app.config.ts</code> (Router, HttpClient, Interceptor, pt-BR).</p>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="ts" data-file="frontend/src/main.server.ts">import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { config } from './app/app.config.server';

const bootstrap = (context: BootstrapContext) =&gt;
    bootstrapApplication(App, config, context);

export default bootstrap;</code></pre>
            <p style="margin:10px 0 0;font-size:13.5px">Versão de entrada usada pelo servidor Node/Express (<code>frontend/src/server.ts</code>) ao pré-renderizar rotas como <code>/sobre</code>. Mescla <code>appConfig</code> + <code>serverRoutes</code>.</p>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/index.html">&lt;!doctype html&gt;
&lt;html lang="en"&gt;
  &lt;head&gt;
    &lt;meta charset="utf-8" /&gt;
    &lt;title&gt;Plantbox Store&lt;/title&gt;
    &lt;base href="/" /&gt;
    &lt;meta name="viewport" content="width=device-width, initial-scale=1" /&gt;
    &lt;link rel="icon" type="image/x-icon" href="favicon.ico" /&gt;
    &lt;link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500&amp;display=swap" rel="stylesheet" /&gt;
    &lt;link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet" /&gt;
  &lt;/head&gt;
  &lt;body&gt;
    &lt;app-root&gt;&lt;/app-root&gt;
  &lt;/body&gt;
&lt;/html&gt;</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="ts" data-file="frontend/src/environments/environment.ts (Produção)">export const environment = {
  production: true,
  apiUrl: 'https://plantbox-api.vercel.app/api',
};

// Em desenvolvimento (npm start), angular.json substitui por environment.development.ts:
// apiUrl: 'http://localhost:3000/api'</code></pre>
            <pre><code data-lang="ts" data-file="frontend/src/app/core/config/api.ts">import { environment } from '../../../environments/environment';

export const API_URL: string = environment.apiUrl;</code></pre>
          </div>
        </div>

        <h2>2. Cabeçalho Reativo: <code>Header</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/core/header/header.ts &amp; header.html</span>
          <span class="file-banner-role">Layout Global + Menu Dinâmico</span>
        </div>
        <p>O <code>Header</code> é o melhor exemplo de como Signals conectam partes separadas da aplicação sem nenhum evento manual: ele apenas injeta <code>CarrinhoService</code> e <code>AuthService</code> e lê seus signals no template.</p>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">header.ts (completo)</button>
            <button type="button" class="tab-btn">header.html (completo)</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/core/header/header.ts">import { CommonModule } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarrinhoService } from '../../features/carrinho/services/carrinho.service';
import { AuthService } from '../services/auth/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, CommonModule],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  titulo = input.required&lt;string&gt;();
  textoSobre = output&lt;string&gt;();
  private carrinho = inject(CarrinhoService);
  protected readonly auth = inject(AuthService);

  qtdCarrinho = this.carrinho.qtdItens;

  enviarSobre(): void {
    this.textoSobre.emit('Tecnicas de Programação 1.\\n Desenvolvido Por Pedro Paulo');
  }

  exibirMensagem(msg: string): void {
    alert(msg);
  }

  sair(): void {
    this.auth.sair();
  }
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/core/header/header.html">&lt;header class="header"&gt;
    &lt;img src="Imagens/Plantbox-Transparent.png" routerLink="/"/&gt;
    &lt;h1&gt;{{ titulo() }}&lt;/h1&gt;
    &lt;nav&gt;
        &lt;a routerLink="/produtos"&gt;Produtos&lt;/a&gt;
        &lt;a class="cart-wrapper" routerLink="/carrinho"&gt;
            &lt;span class="cart-icon"&gt;Carrinho&lt;/span&gt;
            &lt;span class="badge"&gt;{{qtdCarrinho()}}&lt;/span&gt;
        &lt;/a&gt;

        @if (auth.logado()){
            &lt;a routerLink="/pedidos"&gt;Meus Pedidos&lt;/a&gt;
            @if (auth.ehAdmin()){
                &lt;a routerLink="/admin"&gt;Admin&lt;/a&gt;
            }
            &lt;a href="javascript:void(0)" (click)="sair()"&gt;Sair&lt;/a&gt;
        } @else {
            &lt;a routerLink="/login"&gt;Entrar&lt;/a&gt;
        }
    &lt;/nav&gt;
&lt;/header&gt;</code></pre>
          </div>
        </div>

        <p><strong>Explicação linha a linha:</strong></p>
        <ul>
          <li><span class="line-ref">header.ts:14</span> <code>titulo = input.required&lt;string&gt;()</code> recebe <code>"Plantbox Store"</code> vindo do componente pai <code>App</code> (<code>[titulo]="title()"</code>).</li>
          <li><span class="line-ref">header.ts:19</span> <code>qtdCarrinho = this.carrinho.qtdItens</code> guarda uma referência direta ao <code>computed()</code> do carrinho. Sempre que qualquer produto for adicionado ou removido, o <code>&lt;span class="badge"&gt;</code> no HTML muda sozinho.</li>
          <li><span class="line-ref">header.html:11–18</span> Os dois <code>@if</code> leem <code>auth.logado()</code> e <code>auth.ehAdmin()</code>. Se for visitante, aparece <em>Entrar</em>; se for cliente logado, aparece <em>Meus Pedidos</em> e <em>Sair</em>; se for admin, aparece também o link <em>Admin</em>.</li>
          <li><span class="line-ref">header.html:2</span> <code>routerLink="/"</code> faz a navegação interna SPA (sem recarregar a página inteira no navegador!).</li>
        </ul>

        <div class="deep-only">
          <h2>3. Outros Arquivos de <code>core/</code>: <code>Footer</code>, <code>Banner</code> e <code>LoggerService</code></h2>
          <ul>
            <li><strong><code>core/footer/footer.ts</code> + <code>footer.html</code>:</strong> componente puramente apresentacional que exibe o rodapé <code>© 2026 Plantbox-Store</code>.</li>
            <li><strong><code>core/banner/banner.ts</code> + <code>banner.html</code>:</strong> componente placeholder gerado na fase inicial da disciplina (está comentado em <code>app.html</code>).</li>
            <li><strong><code>core/services/logger/logger.service.ts</code>:</strong> serviço singleton com métodos <code>info()</code>, <code>warn()</code> e <code>error()</code> encapsulando o <code>console</code>, usado pelo <code>ProdutoService</code> para registrar chamadas e falhas.</li>
            <li><strong><code>features/sobre/sobre.ts</code> + <code>sobre.html</code>:</strong> página institucional estática da disciplina, sendo a única rota marcada como <code>RenderMode.Prerender</code> em <code>app.routes.server.ts</code>.</li>
          </ul>

          <h2>4. Modelos de Dados: <code>model/produto.ts</code> e <code>model/item-pedido.ts</code></h2>
          <div class="file-banner">
            <span class="file-banner-path">frontend/src/app/model/produto.ts &amp; item-pedido.ts</span>
            <span class="file-banner-role">Contratos TypeScript + Mapper</span>
          </div>
          <pre><code data-lang="ts" data-file="frontend/src/app/model/produto.ts">export interface Produto {
  id: number;
  nome: string;
  preco: number;
  descricao: string;
  imageUrl?: string;
  promo?: boolean;
  estado?: 'novo' | 'usado' | 'esgotado';
  estoque: number;
}

export class ProdutoMapper {
  // Converte o JSON vindo do Express (imagemUrl) para o formato do catálogo Angular (imageUrl + estado)
  static fromJson(json: any): Produto {
    return {
      id: json.id,
      nome: json.nome,
      preco: json.preco,
      descricao: '',
      imageUrl: json.imagemUrl,
      promo: false,
      estado: json.estoque &gt; 0 ? 'novo' : 'esgotado',
      estoque: json.estoque,
    };
  }

  // Converte do formato do front para o payload esperado pelo backend
  static toJson(produto: Produto) {
    return {
      nome: produto.nome.trim(),
      preco: produto.preco,
      imagemUrl: produto.imageUrl ?? '',
      estoque: produto.estoque,
    };
  }
}</code></pre>
          <pre><code data-lang="ts" data-file="frontend/src/app/model/item-pedido.ts">import { Produto } from "./produto";

export interface ItemPedido {
  produto: Produto;
  quantidade: number;
}</code></pre>

          <h2>5. Pasta <code>shared/</code>: Pipes Customizados e Controle de Quantidade</h2>
          <div class="tabs">
            <div class="tab-list">
              <button type="button" class="tab-btn active">truncar-pipe.ts</button>
              <button type="button" class="tab-btn">desconto-pipe.ts</button>
              <button type="button" class="tab-btn">quantidade-controle.ts</button>
            </div>
            <div class="tab-panel active">
              <pre><code data-lang="ts" data-file="frontend/src/app/shared/pipes/truncar-pipe.ts">import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'truncar', pure: true })
export class Truncar implements PipeTransform {
  transform(valor: string | null | undefined, max = 100, limite = true, etc = '…'): string {
    if (!valor) return '';
    if (valor.length &lt;= max) return valor;

    const parte = valor.slice(0, max);
    if (!limite) return parte + etc;

    // Evita cortar uma palavra no meio buscando o último espaço antes do limite
    const espFinal = parte.lastIndexOf(' ');
    return (espFinal &gt; 0 ? parte.slice(0, espFinal) : parte) + etc;
  }
}</code></pre>
            </div>
            <div class="tab-panel">
              <pre><code data-lang="ts" data-file="frontend/src/app/shared/pipes/desconto-pipe.ts">import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'desconto', pure: true })
export class DescontoPipe implements PipeTransform {
  transform(valor: number | undefined | null, percentual = 0): number {
    if (typeof valor != 'number' || isNaN(valor)) return 0;
    const percfinal = Math.min(Math.max(percentual, 0), 100);
    return Math.round(valor * (1 - percfinal / 100));
  }
}</code></pre>
            </div>
            <div class="tab-panel">
              <pre><code data-lang="ts" data-file="frontend/src/app/shared/quantidade-controle/quantidade-controle.ts">import { Component, model } from '@angular/core';

@Component({
  selector: 'app-quantidade-controle',
  imports: [],
  templateUrl: './quantidade-controle.html',
  styleUrl: './quantidade-controle.css',
})
export class QuantidadeControle {
  // model() cria um signal bidirecional: o pai pode usar [(contador)]="quantidade"
  contador = model&lt;number&gt;(1);

  decrementar() { this.contador.set(Math.max(0, this.contador() - 1)); }
  incrementar() { this.contador.update((v) =&gt; Math.min(99, v + 1)); }
}</code></pre>
            </div>
          </div>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: CATÁLOGO & DETALHE DE PRODUTO
       ---------------------------------------------------------------------- */
    {
      id: 'fe-catalogo',
      group: 'fe-arquivos',
      shortTitle: 'Catálogo & Detalhe',
      title: 'Arquivo por Arquivo: Catálogo, Cards e Detalhe de Produto',
      readTime: '6 min de leitura',
      keywords: 'home lista-produtos card-produto produto-detalhe produto.service toSignal switchMap takeUntilDestroyed',
      lead: 'Da requisição GET /api/produtos até o botão Adicionar ao Carrinho: veja o código inteiro de cada arquivo da vitrine da loja.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: Cadeia de componentes da vitrine</p>
          <ul>
            <li><code>Home</code> (<code>/</code>) apenas renderiza <code>&lt;app-lista-produtos&gt;</code> — assim a página inicial e <code>/produtos</code> compartilham o mesmo catálogo.</li>
            <li><code>ProdutoService</code> busca os dados na API via <code>HttpClient</code> e converte cada item com <code>ProdutoMapper.fromJson()</code>.</li>
            <li><code>ListaProdutos</code> transforma o <code>Observable</code> em Signal com <code>toSignal()</code> e renderiza um <code>CardProduto</code> para cada planta.</li>
            <li><code>CardProduto</code> chama <code>carrinhoService.adicionar(this.produto(), 1)</code> ao clicar em <strong>Adicionar ao Carrinho</strong>.</li>
          </ul>
        </div>

        <h2>1. Serviço do Catálogo: <code>ProdutoService</code></h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/produtos/services/produto.service.ts</span>
          <span class="file-banner-role">Comunicação HTTP (GET público)</span>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/produtos/services/produto.service.ts">import { inject, Injectable } from '@angular/core';
import { LoggerService } from '../../../core/services/logger/logger.service';
import { Produto, ProdutoMapper } from '../../../model/produto';
import { catchError, map, Observable, of, throwError } from 'rxjs';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { API_URL } from '../../../core/config/api';

@Injectable({
  providedIn: 'root',
})
export class ProdutoService {
  private logger = inject(LoggerService);
  private http = inject(HttpClient);
  private apiUrl = \`\${API_URL}/produtos\`;

  listar(): Observable&lt;Produto[]&gt; {
    this.logger.info('[PRODUTO SERVICE] - Retornando lista de produtos');
    return this.http.get&lt;any[]&gt;(this.apiUrl).pipe(
      map((lista) =&gt; lista.map((prod) =&gt; ProdutoMapper.fromJson(prod))),
      catchError((erro) =&gt; {
        this.logger.error('[PRODUTO SERVICE] - Erro ao listar produtos');
        return throwError(() =&gt; erro);
      }),
    );
  }

  getByID(id: number): Observable&lt;Produto | undefined&gt; {
    if (!Number.isInteger(id) || id &lt;= 0) {
      return of(undefined);
    }

    return this.http.get&lt;any&gt;(\`\${this.apiUrl}/\${id}\`).pipe(
      map((prod) =&gt; ProdutoMapper.fromJson(prod)),
      catchError((erro: unknown) =&gt; {
        if (erro instanceof HttpErrorResponse &amp;&amp; (erro.status === 404 || erro.status === 400)) {
          return of(undefined);
        }
        this.logger.error('[PRODUTO SERVICE] - Erro ao buscar produto por ID');
        return throwError(() =&gt; erro);
      }),
    );
  }
}</code></pre>

        <ul>
          <li><span class="line-ref">18–23</span> Em <code>listar()</code>, o erro <strong>não é engolido</strong> (<code>throwError</code>) para que <code>ListaProdutos</code> saiba diferenciar "catálogo vazio" de "API fora do ar" e exibir a mensagem de erro correta.</li>
          <li><span class="line-ref">28–37</span> Em <code>getByID()</code>, se o ID for inválido ou a API devolver <code>404/400</code>, ele transforma em <code>of(undefined)</code> para a tela mostrar <em>"Produto não encontrado!"</em>. Já um erro <code>500</code> ou falta de rede sobe para mostrar mensagem de erro.</li>
        </ul>

        <h2>2. Tela de Listagem: <code>ListaProdutos</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts &amp; .html</span>
          <span class="file-banner-role">Tela /produtos (e Home)</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">lista-produtos.ts</button>
            <button type="button" class="tab-btn">lista-produtos.html</button>
            <button type="button" class="tab-btn">home.ts / home.html</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts">import { Component, computed, inject, signal } from '@angular/core';
import { Produto } from '../../../model/produto';
import { CardProduto } from '../../produto/card-produto/card-produto';
import { ProdutoService } from '../services/produto.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, finalize, of } from 'rxjs';

@Component({
  selector: 'app-lista-produtos',
  imports: [CardProduto],
  templateUrl: './lista-produtos.html',
  styleUrl: './lista-produtos.css',
})
export class ListaProdutos {
  private produtoService = inject(ProdutoService);

  carregando = signal(true);
  erroCarregamento = signal('');

  private produtos = toSignal&lt;Produto[], Produto[]&gt;(
    this.produtoService.listar().pipe(
      catchError(() =&gt; {
        this.erroCarregamento.set('Não foi possível carregar o catálogo. Tente novamente.');
        return of([]);
      }),
      finalize(() =&gt; this.carregando.set(false)),
    ),
    { initialValue: [] },
  );

  apenasPromo = signal(false);

  produtosExibidos = computed(() =&gt; this.produtos());
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/features/produtos/lista-produtos/lista-produtos.html">&lt;section class="catalogo"&gt;
    &lt;header class="barradetarefas"&gt;
        &lt;h2&gt;Catálogo de Plantas&lt;/h2&gt;
        &lt;div class="acoes-header"&gt;&lt;/div&gt;
    &lt;/header&gt;
    @if(carregando()) {
        &lt;p&gt;Carregando Produtos...&lt;/p&gt;
    }
    @else if(erroCarregamento()) {
        &lt;p class="erro"&gt;{{ erroCarregamento() }}&lt;/p&gt;
    }
    @else if(produtosExibidos().length == 0){
        &lt;p class="vazio"&gt;Nenhum produto encontrado para ser exibido.&lt;/p&gt;
    }
    @else {
        &lt;div class="grid"&gt;
            @for(prod of produtosExibidos(); track prod.id){
                &lt;app-card-produto [produto]="prod"&gt;
                &lt;/app-card-produto&gt;
            }
        &lt;/div&gt;
    }
&lt;/section&gt;</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/home/home.ts">import { Component } from '@angular/core';
import { ListaProdutos } from '../produtos/lista-produtos/lista-produtos';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-home',
  imports: [CommonModule, ListaProdutos],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}</code></pre>
            <pre><code data-lang="html" data-file="frontend/src/app/features/home/home.html">&lt;app-lista-produtos&gt;&lt;/app-lista-produtos&gt;</code></pre>
          </div>
        </div>

        <h2>3. Card de Produto: <code>CardProduto</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/produto/card-produto/card-produto.ts &amp; .html</span>
          <span class="file-banner-role">Componente Filho Reutilizável</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">card-produto.ts</button>
            <button type="button" class="tab-btn">card-produto.html</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/produto/card-produto/card-produto.ts">import { Component, inject, input, LOCALE_ID, output, signal } from '@angular/core';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Produto } from '../../../model/produto';
import { Truncar } from '../../../shared/pipes/truncar-pipe';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';

registerLocaleData(localePt);
registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-card-produto',
  imports: [CurrencyPipe, Truncar],
  templateUrl: './card-produto.html',
  styleUrl: './card-produto.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class CardProduto {
  carrinhoService = inject(CarrinhoService);
  produto = input.required&lt;Produto&gt;();
  quantidade = signal&lt;number&gt;(1);
  add = output&lt;{ id: number; qtd: number }&gt;();
  view = output&lt;number&gt;();

  onAdd(): void {
    this.carrinhoService.adicionar(this.produto(), this.quantidade());
  }
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/features/produto/card-produto/card-produto.html">&lt;article class="card" [class.promo]="produto().promo"&gt;
    &lt;img class="thumb" [src]="this.produto().imageUrl"/&gt;
    &lt;div class="conteudo"&gt;
        &lt;header class="cabeçalho"&gt;
            &lt;h3 class="titulo"&gt;{{this.produto().nome | truncar:25:true:'...' }}&lt;/h3&gt;
            @switch (produto().estado){
                @case('novo'){ &lt;span class="selo novo"&gt;Novo&lt;/span&gt; }
                @case('esgotado'){ &lt;span class="selo esgotado"&gt;Esgotado&lt;/span&gt; }
            }
            @if(produto().promo){
                &lt;span class="selo promo"&gt;Aproveite&lt;/span&gt;
            }
        &lt;/header&gt;

        &lt;div class="preco-container"&gt;
            &lt;span class="preco"&gt;
                {{ produto().preco | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}
            &lt;/span&gt;
            &lt;a class="estoque"&gt;Estoque: {{produto().estoque}}&lt;/a&gt;
        &lt;/div&gt;

        &lt;div class="acoes"&gt;
            @if(produto().estado != 'esgotado' &amp;&amp; quantidade() &gt; 0){
                &lt;button type="button" class="btn primary" (click)="onAdd()"&gt;
                    Adicionar ao Carrinho
                &lt;/button&gt;
            }
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/article&gt;</code></pre>
          </div>
        </div>

        <p><strong>Ponto importante:</strong> quando <code>estoque === 0</code>, o <code>ProdutoMapper</code> define <code>estado: 'esgotado'</code>, o selo muda para <strong>Esgotado</strong> (via <code>@switch</code>) e o botão <em>Adicionar ao Carrinho</em> some automaticamente (via <code>@if</code>).</p>

        <div class="deep-only">
          <h2>4. Detalhe por Rota Dinâmica: <code>ProdutoDetalhe</code> (<code>/produtos/:id</code>)</h2>
          <div class="file-banner">
            <span class="file-banner-path">frontend/src/app/features/produtos/produto-detalhe/produto-detalhe.ts</span>
            <span class="file-banner-role">RxJS switchMap + takeUntilDestroyed</span>
          </div>
          <pre><code data-lang="ts" data-file="frontend/src/app/features/produtos/produto-detalhe/produto-detalhe.ts">export class ProdutoDetalhe {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private produtoService = inject(ProdutoService);

  carregando = signal(true);
  erro = signal('');
  produto = signal&lt;Produto | undefined&gt;(undefined);

  constructor() {
    this.route.paramMap
      .pipe(
        // switchMap cancela a chamada anterior se o :id na URL mudar antes da resposta chegar
        switchMap((pm) =&gt; {
          const id = pm.get('id') ? Number(pm.get('id')) : NaN;
          if (!Number.isInteger(id) || id &lt;= 0) {
            this.produto.set(undefined);
            this.erro.set('');
            this.carregando.set(false);
            return of(undefined);
          }

          this.carregando.set(true);
          this.erro.set('');
          return this.produtoService.getByID(id).pipe(
            catchError(() =&gt; {
              this.erro.set('Não foi possível carregar os detalhes do produto.');
              return of(undefined);
            }),
          );
        }),
        takeUntilDestroyed(), // Limpa a assinatura automaticamente quando sair da tela
      )
      .subscribe((p) =&gt; {
        this.produto.set(p);
        this.carregando.set(false);
      });
  }

  voltar(): void { this.router.navigate(['/produtos']); }
}</code></pre>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: LOGIN, CADASTRO & SESSÃO JWT
       ---------------------------------------------------------------------- */
    {
      id: 'fe-auth',
      group: 'fe-arquivos',
      shortTitle: 'Login & Sessão JWT',
      title: 'Arquivo por Arquivo: Login, AuthService, Interceptor e Guards',
      tag: 'Auth',
      readTime: '7 min de leitura',
      keywords: 'auth.service.ts auth.interceptor.ts auth.guard.ts login.ts login.html jwt bearer localStorage tap ngForm',
      lead: 'Todo o sistema de autenticação do front-end explicado arquivo por arquivo — da tela de login ao envio automático do Bearer token.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: Os 4 arquivos de Autenticação</p>
          <ul>
            <li><strong><code>Login</code>:</strong> dois formulários (<code>Entrar</code> e <code>Criar Conta</code>) usando <code>FormsModule</code> / <code>ngForm</code>.</li>
            <li><strong><code>AuthService</code>:</strong> envia as credenciais à API, salva <code>plantbox_token</code> e <code>plantbox_usuario</code> no <code>localStorage</code> e atualiza os Signals <code>token</code>, <code>usuario</code>, <code>logado</code> e <code>ehAdmin</code>.</li>
            <li><strong><code>authInterceptor</code>:</strong> injeta <code>Authorization: Bearer &lt;token&gt;</code> em toda chamada à API e faz logout se receber <code>401</code>.</li>
            <li><strong><code>auth.guard.ts</code>:</strong> protege <code>/pedidos</code> (<code>autenticadoGuard</code>) e <code>/admin</code> (<code>adminGuard</code>).</li>
          </ul>
        </div>

        <h2>1. Serviço de Sessão: <code>AuthService</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/core/services/auth/auth.service.ts</span>
          <span class="file-banner-role">Estado Global de Sessão + localStorage</span>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/core/services/auth/auth.service.ts">import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../../config/api';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  isAdmin: boolean;
}

interface RespostaAuth {
  token: string;
  usuario: Usuario;
}

const CHAVE_TOKEN = 'plantbox_token';
const CHAVE_USUARIO = 'plantbox_usuario';

function usuarioValido(valor: unknown): valor is Usuario {
  if (!valor || typeof valor !== 'object') return false;
  const u = valor as Partial&lt;Usuario&gt;;
  return (
    typeof u.id === 'number' &amp;&amp;
    Number.isInteger(u.id) &amp;&amp;
    u.id &gt; 0 &amp;&amp;
    typeof u.nome === 'string' &amp;&amp;
    typeof u.email === 'string' &amp;&amp;
    typeof u.isAdmin === 'boolean'
  );
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private apiUrl = \`\${API_URL}/auth\`;

  private readonly sessaoInicial = this._lerSessaoInicial();
  private _token = signal&lt;string | null&gt;(this.sessaoInicial.token);
  private _usuario = signal&lt;Usuario | null&gt;(this.sessaoInicial.usuario);

  token = this._token.asReadonly();
  usuario = this._usuario.asReadonly();
  logado = computed(() =&gt; this._token() !== null);
  ehAdmin = computed(() =&gt; this._usuario()?.isAdmin === true);

  login(email: string, senha: string): Observable&lt;RespostaAuth&gt; {
    return this.http
      .post&lt;RespostaAuth&gt;(\`\${this.apiUrl}/login\`, { email, senha })
      .pipe(tap((resp) =&gt; this._salvarSessao(resp)));
  }

  cadastrar(nome: string, email: string, senha: string): Observable&lt;RespostaAuth&gt; {
    return this.http
      .post&lt;RespostaAuth&gt;(\`\${this.apiUrl}/cadastro\`, { nome, email, senha })
      .pipe(tap((resp) =&gt; this._salvarSessao(resp)));
  }

  sair(): void {
    this._token.set(null);
    this._usuario.set(null);
    this._limparArmazenamento();
    this.router.navigate(['/login']);
  }

  private _salvarSessao(resp: RespostaAuth): void {
    this._token.set(resp.token);
    this._usuario.set(resp.usuario);
    if (!this.isBrowser) return;

    try {
      localStorage.setItem(CHAVE_TOKEN, resp.token);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(resp.usuario));
    } catch {
      // Ignora falhas de armazenamento local
    }
  }

  private _lerSessaoInicial(): { token: string | null; usuario: Usuario | null } {
    if (!this.isBrowser) return { token: null, usuario: null };

    try {
      const token = localStorage.getItem(CHAVE_TOKEN);
      const textoUsuario = localStorage.getItem(CHAVE_USUARIO);
      if (!token || !textoUsuario) {
        if (token || textoUsuario) this._limparArmazenamento();
        return { token: null, usuario: null };
      }

      const usuario = JSON.parse(textoUsuario);
      // Descarta sessões antigas ou corrompidas (ex.: objeto sem isAdmin booleano)
      if (!usuarioValido(usuario)) {
        this._limparArmazenamento();
        return { token: null, usuario: null };
      }

      return { token, usuario };
    } catch {
      this._limparArmazenamento();
      return { token: null, usuario: null };
    }
  }

  private _limparArmazenamento(): void {
    if (!this.isBrowser) return;
    try {
      localStorage.removeItem(CHAVE_TOKEN);
      localStorage.removeItem(CHAVE_USUARIO);
    } catch {}
  }
}</code></pre>

        <p><strong>O que reparar neste arquivo:</strong></p>
        <ul>
          <li><span class="line-ref">23–34</span> <code>usuarioValido()</code> é um <em>Type Guard</em> do TypeScript: ao recarregar a página (F5), se alguém tiver mexido manualmente no <code>localStorage</code> ou sobrado um formato antigo, a sessão corrompida é descartada com segurança.</li>
          <li><span class="line-ref">54–64</span> O operador RxJS <code>tap()</code> executa <code>_salvarSessao(resp)</code> "de passagem" quando a API responde <code>200/201</code>, sem modificar a resposta que chega para a tela <code>Login</code>.</li>
          <li><span class="line-ref">45–52</span> Como <code>_lerSessaoInicial()</code> roda na inicialização do serviço, dar F5 na página mantém o usuário logado instantaneamente.</li>
        </ul>

        <h2>2. Tela <code>Login</code> (Código Completo: <code>.ts</code> + <code>.html</code>)</h2>
        <div class="file-banner">
          <span class="file-banner-path">frontend/src/app/features/login/login/login.ts &amp; login.html</span>
          <span class="file-banner-role">Tela /login (Entrar + Criar Conta)</span>
        </div>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">login.ts (completo)</button>
            <button type="button" class="tab-btn">login.html (completo)</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/login/login/login.ts">import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  dadosLogin = { email: '', senha: '' };
  dadosCadastro = { nome: '', email: '', senha: '' };

  erroLogin = signal('');
  erroCadastro = signal('');

  entrar(form: NgForm): void {
    if (form.invalid) return;
    const email = this.dadosLogin.email.trim();
    const senha = this.dadosLogin.senha;
    if (!email || !senha) {
      this.erroLogin.set('Informe e-mail e senha.');
      return;
    }

    this.erroLogin.set('');
    this.auth.login(email, senha).subscribe({
      next: () =&gt; this.router.navigate(['/produtos']),
      error: (e) =&gt; this.erroLogin.set(e.error?.erro ?? 'Não foi possível entrar.'),
    });
  }

  cadastrar(form: NgForm): void {
    if (form.invalid) return;
    const nome = this.dadosCadastro.nome.trim();
    const email = this.dadosCadastro.email.trim();
    const senha = this.dadosCadastro.senha;
    if (!nome || !email || !senha.trim()) {
      this.erroCadastro.set('Preencha nome, e-mail e senha.');
      return;
    }

    this.erroCadastro.set('');
    this.auth.cadastrar(nome, email, senha).subscribe({
      next: () =&gt; this.router.navigate(['/produtos']),
      error: (e) =&gt; this.erroCadastro.set(e.error?.erro ?? 'Não foi possível cadastrar.'),
    });
  }
}</code></pre>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="html" data-file="frontend/src/app/features/login/login/login.html">&lt;section class="login-page"&gt;
  &lt;div class="card"&gt;
    &lt;h2&gt;Entrar&lt;/h2&gt;
    &lt;p class="sub"&gt;Acesse com sua conta&lt;/p&gt;

    &lt;form #formLogin="ngForm" (ngSubmit)="entrar(formLogin)" novalidate&gt;
      &lt;label for="login-email"&gt;E-mail&lt;/label&gt;
      &lt;input id="login-email" type="email" name="email"
             [(ngModel)]="dadosLogin.email" required email /&gt;
      @if (formLogin.submitted &amp;&amp; formLogin.controls['email'].invalid) {
        &lt;small class="erro"&gt;Informe um e-mail válido.&lt;/small&gt;
      }

      &lt;label for="login-senha"&gt;Senha&lt;/label&gt;
      &lt;input id="login-senha" type="password" name="senha"
             [(ngModel)]="dadosLogin.senha" required /&gt;
      @if (formLogin.submitted &amp;&amp; formLogin.controls['senha'].invalid) {
        &lt;small class="erro"&gt;Informe a senha.&lt;/small&gt;
      }

      @if (erroLogin()) {
        &lt;p class="erro"&gt;{{ erroLogin() }}&lt;/p&gt;
      }
      &lt;button type="submit"&gt;Entrar&lt;/button&gt;
    &lt;/form&gt;
  &lt;/div&gt;

  &lt;div class="card"&gt;
    &lt;h2&gt;Criar Conta&lt;/h2&gt;
    &lt;p class="sub"&gt;Cadastre-se para comprar&lt;/p&gt;

    &lt;form #formCadastro="ngForm" (ngSubmit)="cadastrar(formCadastro)" novalidate&gt;
      &lt;label for="cad-nome"&gt;Nome&lt;/label&gt;
      &lt;input id="cad-nome" type="text" name="nome"
             [(ngModel)]="dadosCadastro.nome" required minlength="2" /&gt;
      @if (formCadastro.submitted &amp;&amp; formCadastro.controls['nome'].invalid) {
        &lt;small class="erro"&gt;Informe seu nome.&lt;/small&gt;
      }

      &lt;label for="cad-email"&gt;Email&lt;/label&gt;
      &lt;input id="cad-email" type="email" name="email"
             [(ngModel)]="dadosCadastro.email" required email /&gt;
      @if (formCadastro.submitted &amp;&amp; formCadastro.controls['email'].invalid) {
        &lt;small class="erro"&gt;Informe um e-mail válido.&lt;/small&gt;
      }

      &lt;label for="cad-senha"&gt;Senha&lt;/label&gt;
      &lt;input id="cad-senha" type="password" name="senha"
             [(ngModel)]="dadosCadastro.senha" required minlength="6" /&gt;
      @if (formCadastro.submitted &amp;&amp; formCadastro.controls['senha'].invalid) {
        &lt;small class="erro"&gt;A senha precisa ter pelo menos 6 caracteres.&lt;/small&gt;
      }

      @if (erroCadastro()) {
        &lt;p class="erro"&gt;{{ erroCadastro() }}&lt;/p&gt;
      }
      &lt;button type="submit"&gt;Cadastrar&lt;/button&gt;
    &lt;/form&gt;
  &lt;/div&gt;
&lt;/section&gt;</code></pre>
          </div>
        </div>

        <p><strong>Como funciona o formulário:</strong> <code>#formLogin="ngForm"</code> expõe o estado do formulário no template. O atributo <code>novalidate</code> desliga os balõezinhos padrão do navegador para que nossas próprias mensagens (<code>@if (formLogin.submitted &amp;&amp; ...)</code>) apareçam bonitas embaixo de cada campo.</p>

        <div class="deep-only">
          <h2>3. Interceptor Completo (<code>auth.interceptor.ts</code>) e Guards (<code>auth.guard.ts</code>)</h2>
          <p>Para evitar vazar o JWT para domínios externos (ex.: URLs de imagens ou outras APIs), o interceptor analisa a origem e o prefixo da URL antes de anexar o header:</p>
          <pre><code data-lang="ts" data-file="frontend/src/app/core/interceptors/auth.interceptor.ts">import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../config/api';
import { AuthService } from '../services/auth/auth.service';

function analisarUrlApi(url: string): { daApi: boolean; rotaAuthPublica: boolean } {
  try {
    const api = new URL(API_URL);
    const destino = new URL(url);
    const prefixoApi = api.pathname.replace(/\\/+$/, '');
    const daApi =
      destino.origin === api.origin &amp;&amp;
      (destino.pathname === prefixoApi || destino.pathname.startsWith(\`\${prefixoApi}/\`));

    if (!daApi) return { daApi: false, rotaAuthPublica: false };

    const rotaAuthPublica =
      destino.pathname === \`\${prefixoApi}/auth/login\` ||
      destino.pathname === \`\${prefixoApi}/auth/cadastro\`;

    return { daApi: true, rotaAuthPublica };
  } catch {
    return { daApi: false, rotaAuthPublica: false };
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const { daApi, rotaAuthPublica } = analisarUrlApi(req.url);
  if (!daApi) return next(req);

  const auth = inject(AuthService);
  const token = auth.token();

  const requisicao =
    token &amp;&amp; !rotaAuthPublica
      ? req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } })
      : req;

  return next(requisicao).pipe(
    catchError((erro: unknown) =&gt; {
      if (erro instanceof HttpErrorResponse &amp;&amp; erro.status === 401 &amp;&amp; !rotaAuthPublica &amp;&amp; token) {
        auth.sair();
      }
      return throwError(() =&gt; erro);
    }),
  );
};</code></pre>
        </div>
      `,
    }
  );
})();
