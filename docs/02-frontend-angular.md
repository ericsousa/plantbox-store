# 02 — Frontend (Angular 21)

O frontend da PlantBox foi construído com **Angular 21**, utilizando **standalone components**, **Signals** (`signal`, `computed`, `effect`), nova sintaxe de controle de fluxo (`@if`, `@for`), `input()`/`output()`, `inject()` e estilos CSS puros com variáveis globais — sem bibliotecas externas de UI.

---

## Configuração global, idioma e identidade visual

### Locale `pt-BR` centralizado ([`src/idioma.ts`](../frontend/src/idioma.ts))

O arquivo [`frontend/src/idioma.ts`](../frontend/src/idioma.ts) registra os dados de idioma português brasileiro uma única vez e exporta o provider de `LOCALE_ID`:

```ts
registerLocaleData(portugues, 'pt-BR');
export default [{ provide: LOCALE_ID, useValue: 'pt-BR' }];
```

Ele é importado em dois pontos:
1. Em [`frontend/src/app/app.config.ts`](../frontend/src/app/app.config.ts) (`...idioma`), valendo para toda a aplicação.
2. Em [`frontend/angular.json`](../frontend/angular.json) (`"providersFile": "src/idioma.ts"`), valendo para todos os testes unitários no Vitest.

Com isso, todos os componentes usam `CurrencyPipe` (`| currency:'BRL'`) e `DatePipe` (`| date:'dd/MM/yyyy · HH:mm'`) já no formato brasileiro, sem repetir `registerLocaleData` ou `LOCALE_ID`.

### Identidade visual V3 ([`src/styles.css`](../frontend/src/styles.css))

O visual da loja segue o protótipo **V3** com paleta botânica e tipografia editorial:

- **Fontes**: `@fontsource-variable/dm-sans` (`DM Sans Variable`) para textos, formulários e botões; `Georgia` (serifada) para títulos `h1` e `h2`.
- **Tokens principais em `:root`**:
  - Fundo e superfícies: `--fundo: #fcfbf7`, `--superficie: #ffffff`, `--verde-fundo: #eceee1`, `--verde-painel: #edf1e6`.
  - Ações e textos: `--verde: #214d36`, `--verde-escuro: #1b392b`, `--verde-claro: #45684a`, `--texto: #203b2e`, `--texto-suave: #515e53`.
  - Estados e acessibilidade: `--vermelho: #963f31` (erros e exclusão), `--foco: #bb7c38` (contorno visível em `*:focus-visible`).
- **Classes utilitárias globais**: botões (`.btn`, `.btn-primario`, `.btn-contorno`, `.btn-perigo`, `.btn-neutro`, `.btn-largo`), cartões (`.painel`, `.painel.suave`), formulários (`.campo`), feedbacks (`.alerta.sucesso`, `.alerta.erro`, `.alerta.suave`), selos (`.pill`) e tabelas (`.tabela`).

### Componente raiz e roteamento ([`app.ts`](../frontend/src/app/app.ts), [`app.config.ts`](../frontend/src/app/app.config.ts), [`app.routes.ts`](../frontend/src/app/app.routes.ts))

- **`App`**: organiza a página com `<app-header>`, `<main><router-outlet /></main>`, `<app-footer>` e `<app-modal-informativo>`. Mantém o signal `modalAberto` (`'cuidados' | 'sobre' | null`) para abrir os modais informativos a partir do cabeçalho ou do rodapé.
- **`appConfig`**: configura `provideBrowserGlobalErrorListeners()`, `provideHttpClient(withFetch(), withInterceptors([authInterceptor]))`, `provideRouter(routes)`, `provideClientHydration(withEventReplay())` e `...idioma`.
- **Rotas definidas em `app.routes.ts`**:

| Caminho | Componente | Proteção | Observação |
| :--- | :--- | :--- | :--- |
| `/` | `Home` | Pública | Exibe diretamente a vitrine (`ListaProdutos`). |
| `/produtos` | `ListaProdutos` | Pública | Hero V3 + catálogo de plantas. |
| `/produtos/:id` | `ProdutoDetalhe` | Pública | Detalhes de uma planta específica. |
| `/sobre` | `Sobre` | Pública | Página institucional pré-renderizada. |
| `/carrinho` | `Carrinho` | Pública | Revisão local; checkout exige login. |
| `/login` | `Login` | Pública | Formulários de login e cadastro lado a lado. |
| `/pedidos` | `Pedidos` | `autenticadoGuard` | Histórico de compras do usuário logado. |
| `/admin` | `Admin` | `adminGuard` | Produtos, pedidos e usuários. |
| `**` | *Redirect* → `/` | Pública | Qualquer rota desconhecida volta à home. |

---

## Camada `core/`

### `Header` ([`core/header/`](../frontend/src/app/core/header/header.ts))

- Recebe `titulo = input.required<string>()` e emite `abrirCuidados` e `abrirSobre` para o `App`.
- Exibe a marca (`Imagens/marca.svg`), a navegação desktop (*Plantas*, *Cuidados*, *Sobre nós*), ações de sessão (*Meus pedidos* e *Sair* quando `auth.logado()`, ou *Entrar*) e o link do carrinho com o contador reativo `qtdCarrinho = carrinho.qtdItens`.
- Controla o menu responsivo (mobile) pelo signal `menuAberto`, fechando-o ao navegar, sair ou abrir um modal.
- **Não exibe link de Admin**: o acesso administrativo foi movido para o rodapé para manter a barra principal focada na experiência de compra.

### `Footer` ([`core/footer/`](../frontend/src/app/core/footer/footer.ts))

- Exibe `© 2026 PlantBox` e botões *Guia de cuidados* e *Sobre nós* (que emitem eventos para abrir o modal informativo).
- Exibe o link **`Admin`** (`/admin`) **somente quando `auth.ehAdmin()` é verdadeiro**.

### `AuthService` ([`core/services/auth/auth.service.ts`](../frontend/src/app/core/services/auth/auth.service.ts))

- Centraliza o estado de autenticação com `signal`:
  - `token = _token.asReadonly()`
  - `usuario = _usuario.asReadonly()`
  - `logado = computed(() => this._token() !== null)`
  - `ehAdmin = computed(() => this._usuario()?.isAdmin === true)`
- Persiste `plantbox_token` e `plantbox_usuario` no `localStorage` apenas quando `isPlatformBrowser(PLATFORM_ID)` é verdadeiro.
- Ao inicializar, `_lerSessaoInicial()` valida a estrutura do usuário salvo (`usuarioValido`: `id` inteiro positivo, `nome` e `email` strings, `isAdmin` booleano) e descarta sessões corrompidas ou incompletas.
- Métodos públicos:
  - `login(email, senha)` → `POST /api/auth/login` (salva sessão via `tap`).
  - `cadastrar(nome, email, senha)` → `POST /api/auth/cadastro` (cria conta e já entra logado).
  - `sair(expirada = false)` → zera os signals, limpa o `localStorage` e navega para `/login` (com `?expirada=1` somente quando `expirada === true`).

### Guards ([`core/guards/auth.guard.ts`](../frontend/src/app/core/guards/auth.guard.ts))

- **`autenticadoGuard`**: libera `/pedidos` se `auth.logado()`; caso contrário retorna `router.createUrlTree(['/login'])`.
- **`adminGuard`**: se não estiver logado redireciona para `/login`; se estiver logado mas `!auth.ehAdmin()` redireciona para `/produtos`; só libera `/admin` para administradores.

### `authInterceptor` ([`core/interceptors/auth.interceptor.ts`](../frontend/src/app/core/interceptors/auth.interceptor.ts))

- Analisa a URL da requisição (`analisarUrlApi`) comparando origem e prefixo de caminho com `API_URL`:
  - Requisições externas não recebem o token.
  - Rotas públicas `/api/auth/login` e `/api/auth/cadastro` nunca recebem `Authorization`.
  - Demais rotas da API recebem `Authorization: Bearer <token>` quando existe token ativo.
- No `catchError`: se uma rota protegida devolver HTTP `401` enquanto o mesmo token ainda está ativo (`auth.token() === token`), chama **`auth.sair(true)`**, limpando a sessão e levando o usuário a `/login?expirada=1`. Erros `401` do próprio formulário de login não disparam redirecionamento.
- Ao receber `403` para o mesmo token de administrador, o interceptor atualiza o perfil local para cliente e redireciona para o catálogo, mantendo a sessão de compras.

---

## Camada `shared/`

### `ImagemProduto` ([`shared/imagem-produto/imagem-produto.ts`](../frontend/src/app/shared/imagem-produto/imagem-produto.ts))

- Recebe `nome = input.required<string>()` e `imagemUrl = input('')`.
- Mantém um mapa de nomes conhecidos (`samambaia`, `suculenta`, `jiboia`, `orquídea`/`orquidea`, `cacto`, `espada-de-são-jorge`, `juniperu`) para ilustrações locais em `Imagens/produtos/*.svg`, usando `Imagens/produtos/planta.svg` como fallback genérico.
- Regra de resolução (`origem = computed(...)`): se `imagemUrl` estiver vazia ou apontar para `placehold.co/` (comum nos dados do `seed.sql`), renderiza diretamente a ilustração SVG local.
- Em caso de erro ao carregar uma URL externa (`(error)="usarIlustracao($event)"`), substitui o `src` pela ilustração local verificando antes se o `src` já não é o local (evitando loop de erros).

### `ModalInformativo` ([`shared/modal-informativo/modal-informativo.ts`](../frontend/src/app/shared/modal-informativo/modal-informativo.ts))

- Recebe `aberto = input<TipoModalInformativo | null>(null)` (`'cuidados' | 'sobre'`) e emite `fechar`.
- Usa o elemento HTML nativo `<dialog>` referenciado via `viewChild('dialogo')` e sincronizado por `effect()`: chama `showModal()`/`close()` no navegador (com fallback de atributo `open` para o ambiente JSDOM do Vitest).
- Permite fechar pelo botão `×`, clique no *backdrop* (`aoClicarFundo`) ou tecla `Escape` (`aoCancelar` com `preventDefault()` para manter o estado controlado pelo Angular). No modo `'sobre'`, inclui o botão *Conhecer as plantas*, que fecha o modal e navega para `/produtos`.

---

## Camada `model/`

- **[`model/produto.ts`](../frontend/src/app/model/produto.ts)**:
  - `Produto`: interface unificada usada na vitrine, no detalhe, no carrinho, no Admin e nas respostas da API: `{ id: number; nome: string; preco: number; imagemUrl: string; estoque: number }`.
  - `DadosProduto`: `Omit<Produto, 'id'>`, usado ao enviar cadastros e edições ao backend.
- **[`model/item-pedido.ts`](../frontend/src/app/model/item-pedido.ts)**:
  - `ItemPedido`: `{ produto: Produto; quantidade: number }`, estrutura dos itens mantidos no `CarrinhoService`.

---

## Camada `features/`

### `Home` ([`features/home/`](../frontend/src/app/features/home/home.ts))

Componente enxuto que representa a rota `/` e renderiza diretamente `<app-lista-produtos />`.

### `ListaProdutos` ([`features/produtos/lista-produtos/`](../frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts))

- Renderiza o **Hero V3** (arte botânica em SVG combinada com as ilustrações `espada.svg`, `jiboia.svg` e `suculenta.svg`, título *"Mais verde para o seu lar."* e botão *Explorar plantas* que rola suavemente até `#catalogo`).
- Carrega o catálogo em `ngOnInit()` chamando `produtoService.listar().subscribe(...)`.
- Controla três signals simples: `produtos`, `carregando` e `erroCarregamento` (exibindo botão *Tentar novamente* em caso de falha de rede).

### `CardProduto` ([`features/produtos/card-produto/`](../frontend/src/app/features/produtos/card-produto/card-produto.ts))

- Recebe `produto = input.required<Produto>()` e escolhe uma cor pastel de fundo conforme o nome da planta (`CORES_POR_PLANTA`).
- Exibe `<app-imagem-produto>`, título com link para `/produtos/:id`, preço formatado em `BRL` e estoque disponível.
- Usa `computed()` para acompanhar `qtdNoCarrinho`, `esgotado` (`estoque <= 0`) e `limiteAtingido` (`qtdNoCarrinho >= estoque`).
- Ao clicar em *Adicionar ao carrinho*: chama `carrinhoService.adicionar(produto, 1)`, muda o botão para **`Adicionado ✓`** por 750 ms e limpa o `setTimeout` via `DestroyRef` caso o componente seja destruído antes.

### `ProdutoDetalhe` ([`features/produtos/produto-detalhe/`](../frontend/src/app/features/produtos/produto-detalhe/produto-detalhe.ts))

- Observa `ActivatedRoute.paramMap` com `switchMap` + `takeUntilDestroyed()`, garantindo que navegar de um produto para outro cancele requisições anteriores.
- Valida se `:id` é inteiro positivo e chama `produtoService.buscarPorId(id)`.
- Exibe imagem, preço, estoque, aviso de quantas unidades já estão no carrinho (com link para `/carrinho`), estados de *Produto não encontrado* ou erro de rede, e botão de compra com o mesmo limite de estoque e feedback `Adicionado ✓`.

### `ProdutoService` ([`features/produtos/services/produto.service.ts`](../frontend/src/app/features/produtos/services/produto.service.ts))

Serviço único que atende tanto a vitrine pública quanto o painel administrativo:

- `listar()`: `GET /api/produtos` — propaga erros HTTP para que a tela mostre erro de conexão em vez de fingir catálogo vazio.
- `buscarPorId(id)`: `GET /api/produtos/:id` — retorna `of(undefined)` para ID inválido local ou respostas `400`/`404`; propaga erros `500`/rede.
- `criar(dados)`: `POST /api/produtos`.
- `atualizar(id, dados, estoqueEsperado)`: `PUT /api/produtos/:id` enviando `{ ...dados, estoqueEsperado }`.
- `excluir(id)`: `DELETE /api/produtos/:id`.

### `CarrinhoService` ([`features/carrinho/services/carrinho.service.ts`](../frontend/src/app/features/carrinho/services/carrinho.service.ts))

- Estado principal: `lista = signal<ItemPedido[]>(this.lerItens())`, exposto como `itens = lista.asReadonly()`.
- Cálculos reativos com `computed()`:
  - `qtdItens`: soma das quantidades de todos os itens.
  - `valorTotal`: soma feita em **centavos inteiros** (`Math.round(preco * 100) * quantidade`, dividindo por `100` no fim) para evitar imprecisões de ponto flutuante (ex.: `0.1 + 0.2`).
- Persistência automática com `effect()`: salva `plantbox_carrinho` no `localStorage` sempre que `lista()` muda e remove a chave legada `lojatp1_carrinho`.
- **Migração e saneamento em `lerItens()`**:
  - Lê `plantbox_carrinho` ou, se ausente, migra `lojatp1_carrinho`.
  - Converte o campo antigo `imageUrl` para `imagemUrl`.
  - Descarta itens malformados (`itemValido`), elimina IDs duplicados e limita a quantidade ao estoque salvo.
- **`sincronizar(catalogo: Produto[]): string[]`**: compara os itens locais com o catálogo atual da API, remove produtos indisponíveis/esgotados, ajusta quantidades acima do estoque, atualiza preços alterados e retorna uma lista de avisos legíveis para o cliente.

### `Carrinho` ([`features/carrinho/carrinho/`](../frontend/src/app/features/carrinho/carrinho/carrinho.ts))

- Ao abrir a tela (`ngOnInit`), chama `conferirProdutos()` (`produtoService.listar()` com `takeUntilDestroyed`) e passa o resultado para `carrinho.sincronizar(catalogo)`, exibindo eventuais avisos antes do checkout. Se a consulta falhar, bloqueia a finalização e mostra botão *Tentar novamente*.
- Permite alterar quantidade (limitando ao estoque atual), remover item ou limpar carrinho.
- No `checkout()`:
  - Se não estiver logado, redireciona para `/login?retorno=carrinho`.
  - Se estiver logado, monta `ItemPedidoEnvio[]` com `{ produtoId, quantidade, precoEsperado: item.produto.preco }` e chama `pedidoService.criarPedido(itens)`.
  - **Sucesso (`201`)**: limpa o carrinho e navega para `/pedidos` com `state: { pedidoCriadoId: pedido.id }`.
  - **Conflito (`409`) ou produto removido (`404`)**: exibe mensagem específica (ex.: `PRECO_ALTERADO` → *"O preço mudou e o pedido não foi registrado. Revise o carrinho."* ou estoque disponível retornado pela API) e chama `conferirProdutos()` para atualizar os valores na tela sem reenviar o pedido automaticamente.

### `Login` ([`features/login/login/`](../frontend/src/app/features/login/login/login.ts))

- Dois formulários template-driven independentes (`#formLogin` e `#formCadastro` com `FormsModule`), validando campos obrigatórios, e-mail, tamanho máximo (`120` no nome, `180` no e-mail) e senha mínima (`6` caracteres no cadastro, sem aceitar apenas espaços).
- Signal `enviando` (`'login' | 'cadastro' | null`) impede que os dois formulários concorram pela mesma sessão.
- Reage a dois query params:
  - `?expirada=1`: mostra alerta *"Sua sessão expirou. Entre novamente para continuar."*
  - `?retorno=carrinho`: ajusta a introdução e redireciona de volta para `/carrinho` após entrar ou cadastrar; nos demais casos navega para `/produtos`.

### `Pedidos` e `PedidoService` ([`features/pedidos/`](../frontend/src/app/features/pedidos/pedidos.ts))

- `PedidoService` expõe `criarPedido(itens)` (`POST /api/pedidos`) e `listarMeusPedidos()` (`GET /api/pedidos/meus`).
- O componente `Pedidos` lê `pedidoCriadoId` do `state` da navegação para exibir o banner verde *"Pedido #X realizado com sucesso!"*.
- Formata `criadoEm` com `DatePipe`, o status atual do pedido, e cada item com `quantidade × precoUnitario` (valor histórico da venda).
- **Proteção contra troca de conta**: um `effect()` observa `auth.usuario()?.id`. Se o usuário mudar ou sair, o efeito cancela a requisição pendente (`requisicaoAtual?.unsubscribe()`), zera `pedidos`, `erro` e `pedidoCriadoId`, e só recarrega o histórico quando houver um novo usuário autenticado.

### `Admin` ([`features/admin/`](../frontend/src/app/features/admin/admin.ts))

- A aba Produtos inclui esgotados. A lista pública compartilhada pela home e pelo catálogo exibe apenas estoque positivo.
- Em Pedidos, o administrador pode enviar ou cancelar pedidos pendentes e marcar os enviados como entregues.
- Em Usuários, o administrador confirma a promoção ou o rebaixamento de outra conta. A conta em uso não oferece essas ações. Clientes promovidos precisam entrar novamente. Após o rebaixamento, a API recusa novas solicitações administrativas mesmo com o token anterior.

- Layout em duas colunas: formulário único à esquerda (cria quando `editandoId() === null`; edita quando há um ID selecionado) e tabela de produtos cadastrados à direita com confirmação inline de exclusão (*Cancelar* / *Confirmar exclusão*).
- **Validação local (`montarPayloadValidado`)**: exige nome não vazio até 150 caracteres, preço `>= 0` com no máximo 2 casas decimais e estoque inteiro `>= 0`.
- **Proteção de concorrência na edição**: ao clicar em *Editar*, salva `estoqueOriginal = produto.estoque` e envia esse valor como `estoqueEsperado` no `PUT /api/produtos/:id`. Se a API devolver `409` com `codigo: 'ESTOQUE_ALTERADO'`, exibe o alerta no formulário e recarrega a tabela com `carregarProdutos()`.
- **Proteção na exclusão**: ao receber `409` do `DELETE` (produto já vinculado a pedidos), mantém o produto na lista e exibe a orientação de zerar o estoque.

### `Sobre` ([`features/sobre/`](../frontend/src/app/features/sobre/sobre.ts))

Página institucional estática (`/sobre`, pré-renderizada no build) com a apresentação da PlantBox, o contexto acadêmico no IFSP, a lista de integrantes (`Carol`, `Eric`, `Gabriel`, `Gustavo`, `Pedro`) e um botão para `/produtos`.

---

## Testes unitários (Vitest)

Os testes rodam com `npm test` dentro de `frontend/` usando **Vitest** (`@angular/build:unit-test`) e `src/idioma.ts` como `providersFile`.

A suíte cobre os seguintes fluxos.

| Camada | Arquivos de teste | O que validam |
| :--- | :--- | :--- |
| **Raiz** | `app.spec.ts` | Estrutura raiz, abertura/fechamento de modais informativos. |
| **Core** | `header.spec.ts`, `footer.spec.ts`, `auth.service.spec.ts`, `auth.guard.spec.ts`, `auth.interceptor.spec.ts` | Links condicionais (`logado`/`ehAdmin`), menu mobile, persistência/limpeza de sessão, guards e envio e expiração de JWT, revogação de acesso administrativo. |
| **Shared** | `imagem-produto.spec.ts`, `modal-informativo.spec.ts` | Fallback de `placehold.co/` e erro de imagem para SVG local; `<dialog>` nativo para Cuidados e Sobre. |
| **Features — Produtos** | `home.spec.ts`, `lista-produtos.spec.ts`, `card-produto.spec.ts`, `produto-detalhe.spec.ts`, `produto.service.spec.ts` | Hero e ocultação de esgotados, limite de estoque e `Adicionado ✓`, rota `:id`, contrato HTTP do `ProdutoService`. |
| **Features — Carrinho** | `carrinho.service.spec.ts`, `carrinho.spec.ts` | Soma em centavos, migração `lojatp1_carrinho`/`imageUrl`, `sincronizar()`, checkout com `precoEsperado` e tratamento de `PRECO_ALTERADO`. |
| **Features — Auth, Pedidos, Admin, Sobre** | `login.spec.ts`, `pedidos.spec.ts`, `pedido.service.spec.ts`, `admin.spec.ts`, `usuario-admin.service.spec.ts`, `sobre.spec.ts` | Validações e `?expirada=1`/`?retorno=carrinho`, histórico e `effect()` de troca de conta, promoção e rebaixamento, transições de pedidos, CRUD Admin com `ESTOQUE_ALTERADO` e `409` na exclusão, página Sobre. |
