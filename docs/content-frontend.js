/* ==========================================================================
   PlantBox Docs — Módulo 2: Front-end Angular 21 (Fundamentos, Signals, Rotas, Fluxo)
   ========================================================================== */
(function () {
  const DOCS = window.PLANTBOX_DOCS;

  DOCS.pages.push(
    /* ----------------------------------------------------------------------
       PÁGINA 3: ANGULAR 21 NO PROJETO
       ---------------------------------------------------------------------- */
    {
      id: 'angular-fundamentos',
      group: 'frontend',
      shortTitle: 'Angular 21 no Projeto',
      title: 'Angular 21 no Projeto: Standalone, Templates e Pipes',
      readTime: '5 min de leitura',
      keywords: 'angular 21 standalone component inject template @if @for @switch pipe currency truncar desconto ngModel',
      lead: 'A PlantBox usa Angular 21 moderno — bem mais enxuto que versões antigas. Entenda os blocos básicos presentes em todas as telas do projeto.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li><strong>Sem <code>NgModule</code>:</strong> todo componente é <em>Standalone</em> e declara no próprio <code>@Component({ imports: [...] })</code> o que usa.</li>
            <li><strong>Injeção com <code>inject()</code>:</strong> em vez de encher o <code>constructor()</code> de parâmetros, services e <code>Router</code> são puxados como propriedades com <code>private router = inject(Router)</code>.</li>
            <li><strong>Templates modernos:</strong> usamos <code>@if</code>, <code>@for (...; track ...)</code> e <code>@switch</code> em vez dos antigos <code>*ngIf</code> e <code>*ngFor</code>.</li>
            <li><strong>Locale brasileiro global:</strong> <code>LOCALE_ID: 'pt-BR'</code> em <code>app.config.ts</code> garante preços no padrão <code>R$ 29,90</code>.</li>
          </ul>
        </div>

        <h2>1. Anatomia de um Componente Standalone</h2>
        <p>No Angular 21, um componente é uma classe TypeScript decorada com <code>@Component</code> que liga um seletor HTML, um template e um CSS. Como ele é <em>standalone</em> (padrão desde o Angular 19+), basta listar no array <code>imports</code> os outros componentes, pipes ou diretivas que o HTML usa.</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/app.ts">import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './core/header/header';
import { Footer } from './core/footer/footer';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer], // Tudo que app.html usa entra aqui
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('Plantbox Store');
}</code></pre>

        <pre><code data-lang="html" data-file="frontend/src/app/app.html">&lt;app-header [titulo]="title()" (textoSobre)="receberSobre($event)"&gt;&lt;/app-header&gt;
&lt;main class="container"&gt;
  &lt;router-outlet&gt;&lt;/router-outlet&gt; &lt;!-- Aqui o Angular encaixa a tela da rota atual --&gt;
&lt;/main&gt;
&lt;app-footer&gt;&lt;/app-footer&gt;</code></pre>

        <h2>2. Injeção de Dependência com <code>inject()</code></h2>
        <p>Serviços marcados com <code>@Injectable({ providedIn: 'root' })</code> funcionam como <strong>singletons globais</strong>: existe uma única instância compartilhada entre todas as telas (é por isso que adicionar no <code>CardProduto</code> atualiza automaticamente o número do carrinho no <code>Header</code>!).</p>
        <p>Para acessar um serviço dentro de qualquer componente, guard ou interceptor, usamos a função <code>inject()</code>:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/carrinho/carrinho.ts">export class Carrinho {
  private carrinho = inject(CarrinhoService);
  private auth = inject(AuthService);
  private pedidoService = inject(PedidoService);
  private router = inject(Router);
  // ...
}</code></pre>

        <h2>3. Nova Sintaxe de Controle de Fluxo no HTML</h2>
        <p>Os templates da PlantBox usam a sintaxe nativa <code>@if</code>, <code>@else if</code>, <code>@for</code> e <code>@switch</code>. Veja um exemplo real no catálogo:</p>

        <pre><code data-lang="html" data-file="frontend/src/app/features/produtos/lista-produtos/lista-produtos.html">@if (carregando()) {
  &lt;p&gt;Carregando Produtos...&lt;/p&gt;
} @else if (erroCarregamento()) {
  &lt;p class="erro"&gt;{{ erroCarregamento() }}&lt;/p&gt;
} @else if (produtosExibidos().length == 0) {
  &lt;p class="vazio"&gt;Nenhum produto encontrado para ser exibido.&lt;/p&gt;
} @else {
  &lt;div class="grid"&gt;
    @for (prod of produtosExibidos(); track prod.id) {
      &lt;app-card-produto [produto]="prod"&gt;&lt;/app-card-produto&gt;
    }
  &lt;/div&gt;
}</code></pre>

        <div class="callout tip">
          <p class="callout-title">✅ Por que o <code>track prod.id</code> é obrigatório no <code>@for</code>?</p>
          <p>O <code>track</code> diz ao Angular como identificar cada item da lista de forma única. Se um produto mudar ou for removido, o Angular atualiza <strong>só aquele card no DOM</strong> em vez de destruir e recriar toda a grade.</p>
        </div>

        <div class="deep-only">
          <h2>4. Data Binding: os 4 símbolos do template Angular</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sintaxe</th>
                  <th>Direção</th>
                  <th>O que faz</th>
                  <th>Exemplo real no projeto</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>{{ valor }}</code></td>
                  <td>TS → HTML</td>
                  <td>Interpolação: imprime texto na tela</td>
                  <td><code>{{ qtdCarrinho() }}</code> no <code>Header</code></td>
                </tr>
                <tr>
                  <td><code>[prop]="expr"</code></td>
                  <td>TS → HTML</td>
                  <td>Property binding: passa dado para atributo ou <code>input()</code> filho</td>
                  <td><code>[produto]="prod"</code> no <code>ListaProdutos</code></td>
                </tr>
                <tr>
                  <td><code>(evento)="fn()"</code></td>
                  <td>HTML → TS</td>
                  <td>Event binding: reage a cliques, submit ou <code>output()</code> filho</td>
                  <td><code>(click)="onAdd()"</code> no <code>CardProduto</code></td>
                </tr>
                <tr>
                  <td><code>[(ngModel)]="x"</code></td>
                  <td>TS ↔ HTML</td>
                  <td>Two-way binding ("banana in a box"): lê e grava campo de formulário</td>
                  <td>Formulários de <code>Login</code> e <code>Admin</code> (via <code>FormsModule</code>)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2>5. Pipes (Formatadores de Template)</h2>
          <p>Pipes transformam um valor visualmente direto no HTML usando o operador <code>|</code>, sem alterar o dado original:</p>
          <ul>
            <li><strong><code>CurrencyPipe</code> (nativo):</strong> <code>{{ produto().preco | currency:'BRL':'symbol':'1.2-2':'pt-BR' }}</code> transforma <code>29.9</code> em <code>R$ 29,90</code>.</li>
            <li><strong><code>DatePipe</code> (nativo):</strong> <code>{{ pedido.criadoEm | date:'dd/MM/yyyy HH:mm':'':'pt-BR' }}</code> formata a data vinda do PostgreSQL em <code>Pedidos</code>.</li>
            <li><strong><code>Truncar</code> (custom em <code>shared/pipes/truncar-pipe.ts</code>):</strong> corta textos longos sem quebrar a última palavra e adiciona <code>...</code> (usado no título do <code>CardProduto</code>).</li>
            <li><strong><code>DescontoPipe</code> (custom em <code>shared/pipes/desconto-pipe.ts</code>):</strong> calcula preço com desconto percentual (usado em <code>ProdutoDetalhe</code>).</li>
          </ul>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA 4: SIGNALS NA PRÁTICA (FOCO PRINCIPAL DO USUÁRIO)
       ---------------------------------------------------------------------- */
    {
      id: 'angular-signals',
      group: 'frontend',
      shortTitle: 'Signals na Prática',
      title: 'Signals no Angular: Guia Prático com Código Real',
      tag: 'Core',
      readTime: '6 min de leitura',
      keywords: 'signal computed effect input output model toSignal asReadonly reatividade estado imutabilidade',
      lead: 'O que é um Signal, por que você vê parênteses () no HTML da PlantBox e como os 6 primitivos de Signals controlam o estado inteiro do front-end.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos: O que é um Signal?</p>
          <ul>
            <li>Um <strong>Signal</strong> é uma <strong>variável inteligente ("caixinha reativa")</strong> que sabe exatamente quais partes da tela e quais cálculos dependem dela.</li>
            <li>Para <strong>ler</strong> o valor, você chama como função: <code>qtdCarrinho()</code>. Para <strong>mudar</strong>, usa <code>.set(novoValor)</code> ou <code>.update(atual =&gt; ...)</code>.</li>
            <li>Quando o valor muda, o Angular avisa automaticamente todo <code>computed()</code>, <code>effect()</code> e template que leu aquele signal — sem precisar de gambiarra nem detecção pesada na árvore inteira.</li>
          </ul>
        </div>

        <h2>Os 6 Primitivos de Signals Usados na PlantBox</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Primitivo</th>
                <th>Para que serve</th>
                <th>Onde usamos no projeto</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>signal(valorInicial)</code></td>
                <td>Cria estado que pode ser alterado (<code>.set</code> / <code>.update</code>).</td>
                <td><code>_listaItens</code>, <code>_token</code>, <code>carregando</code>, <code>produtos</code></td>
              </tr>
              <tr>
                <td><code>.asReadonly()</code></td>
                <td>Expõe o signal só para leitura fora do Service (ninguém bagunça o estado).</td>
                <td><code>AuthService.token</code>, <code>CarrinhoService.itens</code></td>
              </tr>
              <tr>
                <td><code>computed(() =&gt; ...)</code></td>
                <td>Valor derivado que recalcula sozinho quando os signals lidos mudam.</td>
                <td><code>logado</code>, <code>ehAdmin</code>, <code>qtdItens</code>, <code>valorTotal</code></td>
              </tr>
              <tr>
                <td><code>effect(() =&gt; ...)</code></td>
                <td>Executa uma ação externa (side-effect) toda vez que um signal muda.</td>
                <td>Salvar carrinho no <code>localStorage</code>; recarregar <code>Pedidos</code> ao trocar usuário</td>
              </tr>
              <tr>
                <td><code>input()</code> / <code>output()</code> / <code>model()</code></td>
                <td>Comunicação entre componente Pai e componente Filho com Signals.</td>
                <td><code>Header</code> (<code>titulo</code>), <code>CardProduto</code> (<code>produto</code>), <code>QuantidadeControle</code></td>
              </tr>
              <tr>
                <td><code>toSignal(obs$)</code></td>
                <td>Transforma um <code>Observable</code> (RxJS/HTTP) em um Signal.</td>
                <td><code>ListaProdutos</code> lendo <code>produtoService.listar()</code></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. <code>signal()</code> + <code>.asReadonly()</code> + <code>computed()</code></h2>
        <p>O melhor exemplo da arquitetura de estado do projeto está no <code>AuthService</code> e no <code>CarrinhoService</code>. O padrão usado é sempre o mesmo: <strong>estado privado gravável + leitura pública + valores derivados com <code>computed()</code></strong>.</p>

        <div class="tabs">
          <div class="tab-list">
            <button type="button" class="tab-btn active">AuthService (Login/Admin)</button>
            <button type="button" class="tab-btn">CarrinhoService (Itens/Total)</button>
          </div>
          <div class="tab-panel active">
            <pre><code data-lang="ts" data-file="frontend/src/app/core/services/auth/auth.service.ts">// 1. Estado privado (só o AuthService pode alterar com .set())
private _token = signal&lt;string | null&gt;(this.sessaoInicial.token);
private _usuario = signal&lt;Usuario | null&gt;(this.sessaoInicial.usuario);

// 2. Exposição somente leitura para componentes, guards e interceptor
token = this._token.asReadonly();
usuario = this._usuario.asReadonly();

// 3. Estado derivado automático: se _token ou _usuario mudar, estes atualizam sozinhos!
logado = computed(() =&gt; this._token() !== null);
ehAdmin = computed(() =&gt; this._usuario()?.isAdmin === true);</code></pre>
            <p style="margin:10px 0 0;font-size:13.5px"><strong>Resultado no <code>Header</code>:</strong> quando o usuário faz login, <code>_token.set(resp.token)</code> dispara <code>logado()</code> → <code>true</code>, e o menu muda instantaneamente de <em>Entrar</em> para <em>Meus Pedidos / Admin / Sair</em>.</p>
          </div>
          <div class="tab-panel">
            <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/services/carrinho.service.ts">// 1. Fonte única de verdade do carrinho
private _listaItens = signal&lt;ItemPedido[]&gt;(this._carregarProdutos());

// 2. Leitura pública para Header e tela Carrinho
itens = this._listaItens.asReadonly();

// 3. Totais sempre sincronizados — impossível ficarem desatualizados!
qtdItens = computed(() =&gt;
  this._listaItens().reduce((soma, item) =&gt; soma + item.quantidade, 0)
);
valorTotal = computed(() =&gt;
  this._listaItens().reduce((soma, item) =&gt; soma + item.quantidade * item.produto.preco, 0)
);</code></pre>
            <p style="margin:10px 0 0;font-size:13.5px"><strong>Por que isso é poderoso?</strong> Ninguém precisa lembrar de recalcular <code>qtdItens</code> ou <code>valorTotal</code> ao adicionar, remover ou limpar o carrinho. Basta atualizar <code>_listaItens</code>.</p>
          </div>
        </div>

        <h2>2. <code>effect()</code>: Reagindo a Mudanças para o Mundo Externo</h2>
        <p>Enquanto <code>computed()</code> serve para <em>calcular valores</em>, <code>effect()</code> serve para <strong>efeitos colaterais</strong> — como gravar no <code>localStorage</code> ou disparar uma ação quando o usuário muda.</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/services/carrinho.service.ts">constructor() {
  effect(() =&gt; {
    // Como lemos this._listaItens() aqui dentro, o Angular "assina" esse signal.
    // Toda vez que _listaItens mudar, este bloco roda automaticamente!
    const listaAtual = this._listaItens();
    if (!this.isBrowser) return;

    try {
      localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(listaAtual));
    } catch {
      // Ignora falhas de armazenamento (ex.: modo privado ou cota cheia)
    }
  });
}</code></pre>

        <div class="deep-only">
          <p>Também usamos <code>effect()</code> em <code>Pedidos</code> (<code>features/pedidos/pedidos.ts</code>) observando <code>this.auth.usuario()?.id</code>: se o usuário fizer logout e logar com outra conta, o efeito limpa a lista antiga e recarrega os pedidos da nova conta automaticamente.</p>
        </div>

        <h2>3. Regra de Ouro: Imutabilidade em Arrays e Objetos</h2>
        <div class="callout warn">
          <p class="callout-title">⚠️ Erro clássico de iniciante em Signals</p>
          <p>Fazer <code>this._listaItens().push(novoItem)</code> <strong>NÃO dispara atualização</strong> porque a referência do array na memória continuou a mesma! Sempre passe um <strong>novo array</strong> com spread (<code>[...itens, novo]</code>), <code>.map()</code> ou <code>.filter()</code>.</p>
        </div>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/services/carrinho.service.ts">// ✅ Jeito certo: cria um NOVO array para disparar computed() e effect()
this._listaItens.set([...itens, novoProd]);

// ✅ Removendo item: filter() sempre retorna um novo array
this._listaItens.set(this._listaItens().filter((i) =&gt; i.produto.id !== id));

// ✅ Atualizando no Admin com .update(): recebe a lista anterior e devolve uma nova
this.produtos.update((lista) =&gt; lista.filter((item) =&gt; item.id !== produto.id));</code></pre>

        <h2>4. Comunicação Pai ↔ Filho: <code>input()</code>, <code>output()</code> e <code>model()</code></h2>
        <p>Em vez dos decorators antigos <code>@Input()</code> e <code>@Output()</code>, o projeto usa Signal Inputs e Outputs:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/produto/card-produto/card-produto.ts">export class CardProduto {
  carrinhoService = inject(CarrinhoService);

  // Recebe o produto do componente pai (ListaProdutos) como um Signal obrigatório
  produto = input.required&lt;Produto&gt;();

  // Estado interno do card
  quantidade = signal&lt;number&gt;(1);

  onAdd(): void {
    // Lê os dois signals com () e envia para o CarrinhoService
    this.carrinhoService.adicionar(this.produto(), this.quantidade());
  }
}</code></pre>

        <div class="deep-only">
          <p>No componente <code>Header</code>, o pai <code>App</code> passa o título via <code>[titulo]="title()"</code> e escuta o evento via <code>(textoSobre)="receberSobre($event)"</code>, que no filho são declarados como <code>titulo = input.required&lt;string&gt;()</code> e <code>textoSobre = output&lt;string&gt;()</code>. Já no componente compartilhado <code>QuantidadeControle</code>, <code>contador = model&lt;number&gt;(1)</code> cria um signal bidirecional (two-way binding <code>[(contador)]</code>).</p>
        </div>

        <h2>5. <code>toSignal()</code>: Conectando HTTP (RxJS) a Signals</h2>
        <p>O <code>HttpClient</code> do Angular retorna um <code>Observable</code>. Em <code>ListaProdutos</code>, usamos <code>toSignal()</code> para converter a resposta da API direto em um Signal, sem precisar fazer <code>.subscribe()</code> manual nem gerenciar <code>unsubscribe()</code>:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts">carregando = signal(true);
erroCarregamento = signal('');

private produtos = toSignal&lt;Produto[], Produto[]&gt;(
  this.produtoService.listar().pipe(
    catchError(() =&gt; {
      this.erroCarregamento.set('Não foi possível carregar o catálogo. Tente novamente.');
      return of([]);
    }),
    finalize(() =&gt; this.carregando.set(false)), // Sempre desliga o loading (sucesso ou erro)
  ),
  { initialValue: [] }, // Valor usado enquanto a API ainda não respondeu
);

produtosExibidos = computed(() =&gt; this.produtos());</code></pre>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA 5: ROTAS, GUARDS E SSR
       ---------------------------------------------------------------------- */
    {
      id: 'angular-rotas-ssr',
      group: 'frontend',
      shortTitle: 'Rotas, Guards e SSR',
      title: 'Rotas, Guards de Acesso e Estratégia SSR/CSR',
      readTime: '5 min de leitura',
      keywords: 'rotas routes router-outlet canActivate autenticadoGuard adminGuard app.config.ts ssr csr prerender isPlatformBrowser',
      lead: 'Como o Angular decide qual tela mostrar, como bloqueia acessos não autorizados e como a aplicação evita erros de localStorage com SSR.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li>Todas as rotas ficam em <code>frontend/src/app/app.routes.ts</code> e são renderizadas dentro do <code>&lt;router-outlet&gt;</code> em <code>app.html</code>.</li>
            <li><code>/pedidos</code> exige <code>autenticadoGuard</code> (estar logado); <code>/admin</code> exige <code>adminGuard</code> (estar logado + <code>ehAdmin()</code>).</li>
            <li>Em <code>app.routes.server.ts</code>, somente <code>/sobre</code> é pré-renderizada no build; as telas dinâmicas/com sessão rodam no cliente (<code>RenderMode.Client</code>).</li>
            <li><code>app.config.ts</code> é o "quadro elétrico" que liga Router, HttpClient, <code>authInterceptor</code>, Hydration e locale <code>pt-BR</code>.</li>
          </ul>
        </div>

        <h2>Mapa Completo de Rotas (<code>app.routes.ts</code>)</h2>
        <pre><code data-lang="ts" data-file="frontend/src/app/app.routes.ts">export const routes: Routes = [
  { path: '', component: Home },                                        // Exibe ListaProdutos
  { path: 'produtos', component: ListaProdutos },                       // Catálogo principal
  { path: 'produtos/:id', component: ProdutoDetalhe },                  // Detalhe por :id dinâmico
  { path: 'sobre', component: Sobre },                                  // Página estática
  { path: 'carrinho', component: Carrinho },                            // Público (checkout exige login)
  { path: 'login', component: Login },                                  // Entrar e Cadastrar
  { path: 'admin', component: Admin, canActivate: [adminGuard] },       // Só administrador
  { path: 'pedidos', component: Pedidos, canActivate: [autenticadoGuard] }, // Só usuário logado
  { path: '**', redirectTo: '' },                                       // Qualquer rota inválida volta pra Home
];</code></pre>

        <h2>Como Funcionam os Route Guards</h2>
        <p>Guards são funções do tipo <code>CanActivateFn</code> que o Angular executa <strong>antes</strong> de abrir uma rota protegida. Elas retornam <code>true</code> (pode entrar) ou um <code>UrlTree</code> (redireciona para outra tela):</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/core/guards/auth.guard.ts">export const autenticadoGuard: CanActivateFn = () =&gt; {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.logado() ? true : router.createUrlTree(['/login']);
};

export const adminGuard: CanActivateFn = () =&gt; {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.logado()) return router.createUrlTree(['/login']);
  return auth.ehAdmin() ? true : router.createUrlTree(['/produtos']);
};</code></pre>

        <div class="callout info">
          <p class="callout-title">🔒 Guard no front-end vs Middleware no back-end</p>
          <p>O <code>adminGuard</code> consulta o signal <code>auth.ehAdmin()</code> para melhorar a navegação (um cliente comum nunca vê a tela <code>/admin</code>). Mas a validação criptográfica de verdade acontece na API via <code>autenticar</code> + <code>somenteAdmin</code>.</p>
        </div>

        <h2>Onde Tudo é Ligado: <code>app.config.ts</code></h2>
        <p>Quando o Angular inicializa (<code>main.ts</code>), ele carrega o objeto <code>appConfig</code>. É aqui que o <code>authInterceptor</code> é registrado globalmente para todas as chamadas HTTP:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/app.config.ts">export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideRouter(routes),
    provideClientHydration(withEventReplay()),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};</code></pre>

        <h2>SSR, Prerender e CSR (<code>app.routes.server.ts</code>)</h2>
        <p>O projeto foi criado com <code>@angular/ssr</code> (Server-Side Rendering). Porém, telas como <code>/carrinho</code>, <code>/login</code>, <code>/pedidos</code> e <code>/admin</code> dependem do <code>localStorage</code> do navegador e de dados ao vivo da API.</p>
        <p>Por isso, o arquivo <code>app.routes.server.ts</code> define explicitamente o modo de renderização de cada rota:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/app.routes.server.ts">export const serverRoutes: ServerRoute[] = [
  { path: 'sobre', renderMode: RenderMode.Prerender },        // HTML estático gerado no build
  { path: 'produtos/:id', renderMode: RenderMode.Client },    // Renderiza no navegador (CSR)
  { path: 'carrinho', renderMode: RenderMode.Client },
  { path: 'login', renderMode: RenderMode.Client },
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'pedidos', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Client },
];</code></pre>

        <div class="deep-only">
          <h3>Proteção extra com <code>isPlatformBrowser()</code></h3>
          <p>Mesmo usando CSR nas rotas dinâmicas, serviços globais como <code>AuthService</code> e <code>CarrinhoService</code> sempre checam <code>isPlatformBrowser(inject(PLATFORM_ID))</code> antes de acessar <code>localStorage</code> ou <code>window</code>. Assim, mesmo durante o build ou testes SSR em Node.js, nunca ocorre <code>ReferenceError: localStorage is not defined</code>.</p>
        </div>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA 6: FLUXO DE DADOS & SERVICES
       ---------------------------------------------------------------------- */
    {
      id: 'angular-fluxo-dados',
      group: 'frontend',
      shortTitle: 'Fluxo de Dados & Services',
      title: 'Fluxo de Dados Ponta a Ponta (Services, Interceptor e RxJS)',
      tag: 'Fluxo',
      readTime: '6 min de leitura',
      keywords: 'fluxo de dados service httpclient interceptor authInterceptor carrinho checkout pedidos admin mapper rxjs switchMap',
      lead: 'Veja exatamente o que acontece nos bastidores em cada ação do usuário — do clique no botão até a atualização da tela.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Os 4 Fluxos Principais do Sistema</p>
          <ul>
            <li><strong>Catálogo:</strong> <code>ListaProdutos</code> → <code>ProdutoService</code> → <code>GET /api/produtos</code> → <code>ProdutoMapper.fromJson()</code> → <code>toSignal()</code> → <code>CardProduto</code>.</li>
            <li><strong>Login:</strong> <code>Login</code> → <code>AuthService.login()</code> → <code>POST /api/auth/login</code> → <code>tap()</code> salva JWT nos Signals + <code>localStorage</code> → <code>authInterceptor</code> envia o token em toda rota protegida.</li>
            <li><strong>Compra (Checkout):</strong> <code>CardProduto</code> → <code>CarrinhoService</code> (Signals) → <code>Carrinho.checkout()</code> → <code>PedidoService</code> → <code>POST /api/pedidos</code> → limpa carrinho → navega para <code>/pedidos</code> com <code>state: { pedidoCriadoId }</code>.</li>
            <li><strong>Admin:</strong> <code>Admin</code> → <code>AdminProdutoService</code> → <code>POST/PUT/DELETE /api/produtos</code> (com JWT de admin) → atualiza signal local <code>produtos</code>.</li>
          </ul>
        </div>

        <h2>Diagrama do Fluxo de Compra (Carrinho → Checkout → Pedidos)</h2>
        <div class="diagram-card">
          <svg class="diagram-svg" viewBox="0 0 780 210" width="780" height="210" role="img" aria-label="Fluxo de compra do card até Meus Pedidos">
            <defs>
              <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
              </marker>
            </defs>

            <rect x="10" y="24" width="136" height="62" rx="9" fill="var(--bg)" stroke="#10b981" stroke-width="1.5"/>
            <text x="78" y="49" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1. CardProduto</text>
            <text x="78" y="67" text-anchor="middle" font-size="10" fill="#64748b">onAdd() → adicionar()</text>

            <line x1="146" y1="55" x2="178" y2="55" stroke="#10b981" stroke-width="1.8" marker-end="url(#arr2)"/>

            <rect x="180" y="24" width="160" height="62" rx="9" fill="rgba(16,185,129,0.1)" stroke="#10b981" stroke-width="1.5"/>
            <text x="260" y="49" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">2. CarrinhoService</text>
            <text x="260" y="67" text-anchor="middle" font-size="10" fill="#64748b">_listaItens + localStorage</text>

            <!-- Badge branch -->
            <line x1="260" y1="86" x2="260" y2="128" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#arr2)"/>
            <rect x="180" y="132" width="160" height="52" rx="9" fill="rgba(2,132,199,0.08)" stroke="#0284c7"/>
            <text x="260" y="154" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7">Header (badge)</text>
            <text x="260" y="170" text-anchor="middle" font-size="10" fill="#64748b">Lê qtdItens() em tempo real</text>

            <line x1="340" y1="55" x2="372" y2="55" stroke="#10b981" stroke-width="1.8" marker-end="url(#arr2)"/>

            <rect x="374" y="24" width="176" height="62" rx="9" fill="var(--bg)" stroke="#d97706" stroke-width="1.5"/>
            <text x="462" y="49" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">3. Carrinho.checkout()</text>
            <text x="462" y="67" text-anchor="middle" font-size="10" fill="#64748b">Envia só {produtoId, qtd}</text>

            <line x1="550" y1="55" x2="582" y2="55" stroke="#10b981" stroke-width="1.8" marker-end="url(#arr2)"/>

            <rect x="584" y="24" width="186" height="62" rx="9" fill="rgba(124,58,237,0.09)" stroke="#7c3aed" stroke-width="1.5"/>
            <text x="677" y="49" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4. POST /api/pedidos</text>
            <text x="677" y="67" text-anchor="middle" font-size="10" fill="#64748b">Interceptor anexa Bearer JWT</text>

            <line x1="677" y1="86" x2="677" y2="128" stroke="#10b981" stroke-width="1.8" marker-end="url(#arr2)"/>

            <rect x="470" y="132" width="300" height="52" rx="9" fill="rgba(16,185,129,0.1)" stroke="#10b981" stroke-width="1.5"/>
            <text x="620" y="154" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">5. Sucesso (201) → /pedidos</text>
            <text x="620" y="170" text-anchor="middle" font-size="10" fill="#64748b">Limpa carrinho + exibe banner "Pedido #ID realizado!"</text>
          </svg>
          <p class="diagram-caption">Se a API devolver erro (ex.: 409 estoque insuficiente), o passo 5 não limpa o carrinho e exibe a mensagem na tela.</p>
        </div>

        <h2>Fluxo 1: Autenticação e <code>authInterceptor</code></h2>
        <p>Nenhum Service precisa lembrar de colocar o header <code>Authorization</code> manualmente. O <code>authInterceptor</code> faz duas tarefas críticas de forma automática:</p>
        <ol class="step-list">
          <li><strong>Na ida (Request):</strong> verifica se a URL pertence à <code>API_URL</code> da PlantBox (e não é <code>/auth/login</code> nem <code>/auth/cadastro</code>). Se houver token no <code>AuthService</code>, clona a requisição adicionando <code>Authorization: Bearer &lt;token&gt;</code>.</li>
          <li><strong>Na volta (Erro 401):</strong> se uma rota protegida responder <code>401 Unauthorized</code> (token vencido ou inválido), ele chama <code>auth.sair()</code> automaticamente, limpa o <code>localStorage</code> e manda o usuário de volta para <code>/login</code>.</li>
        </ol>

        <pre><code data-lang="ts" data-file="frontend/src/app/core/interceptors/auth.interceptor.ts">export const authInterceptor: HttpInterceptorFn = (req, next) =&gt; {
  const { daApi, rotaAuthPublica } = analisarUrlApi(req.url);
  if (!daApi) return next(req);

  const auth = inject(AuthService);
  const token = auth.token();

  // Só envia o token para a API da PlantBox e nunca nas rotas públicas de login/cadastro
  const requisicao =
    token && !rotaAuthPublica
      ? req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } })
      : req;

  return next(requisicao).pipe(
    catchError((erro: unknown) =&gt; {
      if (erro instanceof HttpErrorResponse && erro.status === 401 && !rotaAuthPublica && token) {
        auth.sair();
      }
      return throwError(() =&gt; erro);
    }),
  );
};</code></pre>

        <h2>Fluxo 2: Catálogo e <code>ProdutoMapper</code></h2>
        <p>Repare num detalhe importante de integração: o back-end devolve <code>imagemUrl</code> (português), mas o modelo antigo do front-end usava <code>imageUrl</code> (inglês) + o campo calculado <code>estado</code> (<code>'novo'</code> ou <code>'esgotado'</code>).</p>
        <p>Em vez de quebrar os componentes, o <code>ProdutoService</code> passa os dados pelo <code>ProdutoMapper.fromJson()</code> dentro de um operador <code>map()</code> do RxJS:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/model/produto.ts">export class ProdutoMapper {
  static fromJson(json: any): Produto {
    return {
      id: json.id,
      nome: json.nome,
      preco: json.preco,
      descricao: '',
      imageUrl: json.imagemUrl,                      // Adapta imagemUrl → imageUrl
      promo: false,
      estado: json.estoque &gt; 0 ? 'novo' : 'esgotado', // Calcula o selo visual
      estoque: json.estoque,
    };
  }
}</code></pre>

        <div class="callout info">
          <p class="callout-title">💡 Por que existe <code>ProdutoService</code> E <code>AdminProdutoService</code>?</p>
          <p>O <code>ProdutoService</code> atende o catálogo público e adapta os campos via <code>ProdutoMapper</code>. Já o <code>AdminProdutoService</code> (em <code>features/admin/</code>) conversa diretamente no formato exato da API (<code>imagemUrl</code>) para fazer <code>GET</code>, <code>POST</code>, <code>PUT</code> e <code>DELETE</code> sem esconder códigos HTTP (como o <code>409 Conflict</code> quando o produto já foi vendido).</p>
        </div>

        <h2>Fluxo 3: Checkout Real no Carrinho → Meus Pedidos</h2>
        <p>Veja como o <code>Carrinho</code> protege o usuário contra perda de dados e cliques duplos:</p>

        <pre><code data-lang="ts" data-file="frontend/src/app/features/carrinho/carrinho/carrinho.ts">checkout(): void {
  if (this.produtos().length === 0 || this.finalizando()) return;

  // Visitante não perde os itens do carrinho: é redirecionado para fazer login
  if (!this.auth.logado()) {
    this.router.navigate(['/login']);
    return;
  }

  // Envia APENAS produtoId e quantidade (o preço oficial vem do banco no backend!)
  const itens: ItemPedidoEnvio[] = this.produtos().map((item) =&gt; ({
    produtoId: item.produto.id,
    quantidade: item.quantidade,
  }));

  this.finalizando.set(true);
  this.erroCheckout.set('');

  this.pedidoService.criarPedido(itens).subscribe({
    next: (pedidoCriado) =&gt; {
      this.carrinho.limpar(); // Só limpa depois do HTTP 201!
      this.finalizando.set(false);
      this.router.navigate(['/pedidos'], {
        state: { pedidoCriadoId: pedidoCriado.id }, // Banner de sucesso em /pedidos
      });
    },
    error: (err: HttpErrorResponse) =&gt; {
      this.finalizando.set(false);
      this.erroCheckout.set(this.extrairMensagemErro(err));
    },
  });
}</code></pre>

        <div class="deep-only">
          <h2>Fluxo 4: Detalhe de Produto com RxJS <code>switchMap</code></h2>
          <p>Em <code>ProdutoDetalhe</code> (<code>/produtos/:id</code>), usamos <code>route.paramMap</code> com <code>switchMap()</code> e <code>takeUntilDestroyed()</code>:</p>
          <ul>
            <li><strong>Por que <code>switchMap()</code>?</strong> Se o usuário navegar de <code>/produtos/1</code> para <code>/produtos/2</code> rapidamente, o <code>switchMap</code> cancela a requisição HTTP antiga e garante que a tela nunca exiba o produto errado por atraso de rede.</li>
            <li><strong>Por que <code>takeUntilDestroyed()</code>?</strong> Encerra automaticamente a inscrição quando o componente sai da tela, evitando vazamento de memória (<em>memory leak</em>).</li>
          </ul>

          <h2>Resumo: Quando usar Signal vs RxJS Observable?</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cenário</th>
                  <th>Use</th>
                  <th>Exemplo na PlantBox</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Estado da UI (loading, erro, modal, lista na tela)</td>
                  <td><strong>Signal</strong></td>
                  <td><code>carregando = signal(false)</code> em <code>Admin</code></td>
                </tr>
                <tr>
                  <td>Valores derivados (somas, flags booleanas)</td>
                  <td><strong><code>computed()</code></strong></td>
                  <td><code>valorTotal</code> no <code>CarrinhoService</code></td>
                </tr>
                <tr>
                  <td>Persistência automática / reação a estado</td>
                  <td><strong><code>effect()</code></strong></td>
                  <td>Gravar carrinho no <code>localStorage</code></td>
                </tr>
                <tr>
                  <td>Requisições HTTP e cancelamento de chamadas</td>
                  <td><strong>RxJS Observable</strong></td>
                  <td><code>HttpClient</code> + <code>pipe(tap, map, switchMap, catchError)</code></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `,
    }
  );
})();
