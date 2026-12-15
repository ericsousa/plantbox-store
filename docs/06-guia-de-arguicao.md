# Guia de Arguição — PlantBox

Este guia foi feito como **material único de preparação para todo o grupo**. Não existe divisão de perguntas por integrante: na arguição, o professor pode perguntar qualquer parte do sistema para qualquer pessoa da equipe.

O roteiro está organizado em **3 níveis progressivos**:
- **🟢 Nível 1 — Fundamentos**: conceitos básicos de Angular, TypeScript e API REST aplicados na PlantBox.
- **🟡 Nível 2 — Funcionamento do projeto**: como as peças do frontend e do backend trabalham juntas na prática.
- **🔴 Nível 3 — Raciocínio e diagnóstico**: decisões de segurança, concorrência, consistência de dados e como encontrar bugs rapidamente.

> **Dica de estudo:** não decore as respostas palavra por palavra. Leia cada tópico, abra o arquivo citado no editor e tente explicar o trecho em voz alta com as suas próprias palavras.

---

## 🟢 Nível 1 — Fundamentos

### 1. O que é o Angular e qual papel ele cumpre na PlantBox?
O **Angular** é um framework para construir aplicações web interativas em página única (**SPA** — *Single Page Application*). Em vez de o servidor montar um HTML novo a cada clique, o Angular troca os componentes na tela dentro do `<router-outlet />` (`frontend/src/app/app.html`), mantendo o cabeçalho e o rodapé fixos.

Na PlantBox, o Angular é responsável por:
- **Rotas** (`frontend/src/app/app.routes.ts`): decidir qual tela mostrar (`/`, `/produtos`, `/produtos/:id`, `/carrinho`, `/login`, `/pedidos`, `/admin`, `/sobre`).
- **Estado reativo** (Signals): atualizar a tela automaticamente quando os dados mudam (como o contador do carrinho ou a lista de produtos).
- **Comunicação HTTP** (`HttpClient`): buscar e enviar dados em JSON para a API Express.
- **Proteção de rotas e interceptação**: impedir acesso visual indevido (`auth.guard.ts`) e anexar o token JWT automaticamente (`auth.interceptor.ts`).

---

### 2. O que é TypeScript e por que usamos tanto no frontend quanto no backend?
**TypeScript** é JavaScript com **tipagem estática**. Ele permite declarar o formato esperado dos dados (por exemplo, que `preco` é `number` e `nome` é `string`) antes de o código rodar.

Na prática, isso evita bugs comuns de apresentação e manutenção:
- Se alguém tentar acessar `produto.price` em vez de `produto.preco`, o editor e o compilador avisam na hora.
- O autocompletar mostra exatamente quais métodos um serviço possui (por exemplo, `carrinhoService.adicionar(...)`).
- Tanto `frontend/` quanto `backend/` usam TypeScript, mantendo os nomes e tipos alinhados de ponta a ponta.

---

### 3. O que é um componente *standalone* no Angular 21?
Um componente **standalone** é um componente independente que declara suas próprias dependências diretamente no array `imports` do `@Component`, sem precisar de `NgModule`. No Angular 21, todo componente já é standalone por padrão.

Exemplo real em `frontend/src/app/features/produtos/card-produto/card-produto.ts`:
```ts
@Component({
  selector: 'app-card-produto',
  imports: [CurrencyPipe, RouterLink, ImagemProduto],
  templateUrl: './card-produto.html',
  styleUrl: './card-produto.css',
})
export class CardProduto { ... }
```
**Como explicar em uma frase:** basta olhar o `imports` do próprio componente para saber exatamente quais pipes, diretivas e outros componentes ele usa no HTML.

---

### 4. Qual a diferença entre os arquivos `.html`, `.css` e `.ts` de um componente?
Cada tela ou bloco visual é dividido em três responsabilidades claras (por exemplo, `card-produto.html`, `card-produto.css` e `card-produto.ts`):

- **`.html` (template)**: define a **estrutura** do que aparece na tela, usando interpolação (`{{ produto().nome }}`), eventos (`(click)="adicionar()"`) e controle de fluxo (`@if`, `@for`).
- **`.css` (estilos)**: define a **aparência** (cores, espaçamentos, grid, media queries para celular). Os estilos ficam isolados naquele componente, enquanto regras compartilhadas ficam em `frontend/src/styles.css`.
- **`.ts` (lógica)**: define o **comportamento e o estado** (sinais, cálculos, chamadas de serviços e métodos disparados por cliques ou envio de formulários).

> Em componentes muito compactos como `ImagemProduto` (`frontend/src/app/shared/imagem-produto/imagem-produto.ts`) e `ModalInformativo` (`frontend/src/app/shared/modal-informativo/modal-informativo.ts`), template e estilos ficam inline no próprio `.ts` para manter tudo em um único arquivo fácil de ler.

---

### 5. O que é uma `interface` em TypeScript e onde usamos na PlantBox?
Uma **`interface`** é um "contrato" que descreve o formato de um objeto: quais propriedades ele tem e qual o tipo de cada uma. Ela existe apenas em tempo de desenvolvimento/compilação (não gera código extra no navegador).

Exemplos reais do projeto:
- `frontend/src/app/model/produto.ts`:
  ```ts
  export interface Produto {
    id: number;
    nome: string;
    preco: number;
    imagemUrl: string;
    estoque: number;
  }

  // No formulário de criação/edição não enviamos id (o banco gera)
  export type DadosProduto = Omit<Produto, 'id'>;
  ```
- `frontend/src/app/model/item-pedido.ts`: `ItemPedido` (`{ produto: Produto; quantidade: number }`).
- `frontend/src/app/core/services/auth/auth.service.ts`: `Usuario` (`id`, `nome`, `email`, `isAdmin`).
- `frontend/src/app/features/pedidos/services/pedido.service.ts`: `ItemPedidoEnvio`, `PedidoCriado`, `PedidoHistorico`.

---

### 6. O que é um Signal no Angular?
Um **Signal** é uma "caixa reativa" que guarda um valor e **avisa automaticamente** quem depende dele sempre que esse valor muda.

- Para **ler** o valor, chamamos como função: `produtos()`, `carregando()`, `qtdCarrinho()`.
- Para **trocar** o valor inteiro, usamos `.set(novoValor)`.
- Para **atualizar** com base no valor anterior, usamos `.update((atual) => ...)`.

Exemplo em `frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts`:
```ts
produtos = signal<Produto[]>([]);
carregando = signal(true);
erroCarregamento = signal('');
```
Quando `this.produtos.set(lista)` é executado após a resposta da API, o Angular sabe exatamente qual trecho do HTML precisa redesenhar.

---

### 7. O que é uma API REST e para que servem GET, POST, PUT e DELETE?
Uma **API REST** é a ponte de comunicação entre o navegador (Angular) e o banco de dados (PostgreSQL/Neon). O frontend não acessa o banco diretamente por segurança; ele faz requisições HTTP em JSON para o backend Express (`backend/src/server.ts`), que valida regras de negócio e executa o SQL.

Os 4 métodos HTTP usados na PlantBox:
| Método | Significado | Exemplos reais na PlantBox |
| :--- | :--- | :--- |
| **GET** | Consultar/ler dados (sem alterar o banco) | `GET /api/produtos`, `GET /api/produtos/:id`, `GET /api/pedidos/meus`, `GET /api/health` |
| **POST** | Criar um recurso novo ou executar uma ação | `POST /api/auth/login`, `POST /api/auth/cadastro`, `POST /api/produtos`, `POST /api/pedidos` |
| **PUT** | Atualizar um recurso existente | `PUT /api/produtos/:id` (editar produto no Admin) |
| **DELETE** | Remover um recurso existente | `DELETE /api/produtos/:id` (excluir produto no Admin) |

Principais **códigos de status HTTP** que a API devolve:
- `200 OK`: deu certo (ex.: listagem, login, edição).
- `201 Created`: recurso criado (ex.: cadastro, novo produto, novo pedido).
- `204 No Content`: deu certo e não há corpo na resposta (ex.: exclusão de produto).
- `400 Bad Request`: o cliente enviou dados inválidos ou faltando.
- `401 Unauthorized`: usuário não autenticado ou token expirado/inválido.
- `403 Forbidden`: usuário está logado, mas não tem permissão (não é admin).
- `404 Not Found`: produto/recurso não encontrado.
- `409 Conflict`: conflito de regra de negócio (e-mail duplicado, estoque insuficiente, preço alterado, estoque alterado durante edição, produto já vendido).
- `500 Internal Server Error`: erro inesperado no servidor ou banco.

---

## 🟡 Nível 2 — Funcionamento do Projeto

### 1. Como o catálogo busca e exibe os produtos da API?
O fluxo passa por 3 camadas simples:
1. **Configuração de ambiente** (`frontend/src/app/core/config/api.ts`): `API_URL` aponta para `http://localhost:3000/api` em desenvolvimento (`npm start`, via `fileReplacements` no `angular.json`) e para `https://plantbox-api.vercel.app/api` em produção (`npm run build`).
2. **Serviço HTTP** (`frontend/src/app/features/produtos/services/produto.service.ts`): o método `listar()` executa `this.http.get<Produto[]>(this.url)` e devolve um `Observable<Produto[]>`, sem engolir erros de rede.
3. **Componente de catálogo** (`frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts`): no `ngOnInit()`, chama `carregarProdutos()`, que ativa `carregando.set(true)`, limpa `erroCarregamento` e faz `.subscribe(...)`:
   - No `next`: salva a lista em `this.produtos.set(lista)` e desliga `carregando`.
   - No `error`: preenche `erroCarregamento` com mensagem amigável e desliga `carregando`.

No template (`lista-produtos.html`), um bloco `@if / @else if / @else` mostra o estado correto: carregando, erro com botão *Tentar novamente*, catálogo vazio ou a grade de `<app-card-produto [produto]="produto" />` (usando `@for (produto of produtos(); track produto.id)`).

> Observação: a rota inicial `/` (`Home`) renderiza diretamente `<app-lista-produtos />`, então tanto `/` quanto `/produtos` exibem a vitrine da loja.

---

### 2. Por que o carrinho é um serviço (`CarrinhoService`) e não um estado dentro de um componente?
Porque **várias telas diferentes** precisam ler e alterar os mesmos itens ao mesmo tempo:
- `CardProduto` e `ProdutoDetalhe` **adicionam** itens e leem quantas unidades já estão no carrinho para bloquear acima do estoque.
- `Header` **lê** `qtdItens` para mostrar o contador no ícone do carrinho.
- `Carrinho` **lista**, altera quantidades, remove itens, sincroniza com a API e limpa após o checkout.

Como `CarrinhoService` (`frontend/src/app/features/carrinho/services/carrinho.service.ts`) tem `@Injectable({ providedIn: 'root' })`, o Angular cria **uma única instância global (singleton)** que permanece viva mesmo quando o usuário navega de `/produtos` para `/carrinho` ou `/login`. Se o estado ficasse dentro de um componente, ele seria destruído ao trocar de página.

---

### 3. Como o contador do carrinho no cabeçalho atualiza automaticamente?
Sem precisar de eventos manuais nem de recarregar a página, graças aos **Signals**:

1. No `CarrinhoService` (`carrinho.service.ts`), a lista interna é um signal (`private readonly lista = signal<ItemPedido[]>(...)`) e o total de unidades é um **`computed()`**:
   ```ts
   readonly qtdItens = computed(() => {
     let quantidade = 0;
     for (const item of this.lista()) {
       quantidade += item.quantidade;
     }
     return quantidade;
   });
   ```
2. No `Header` (`frontend/src/app/core/header/header.ts`), injetamos o serviço e expomos uma referência direta a esse signal calculado:
   ```ts
   qtdCarrinho = this.carrinho.qtdItens;
   ```
3. No `header.html`, exibimos `{{ qtdCarrinho() }}`.

Sempre que qualquer tela chama `carrinhoService.adicionar(...)`, `atualizarQtd(...)`, `remover(...)` ou `limpar()`, a `lista` recebe um novo array via `this.lista.set(...)`, o `computed` `qtdItens` recalcula sozinho e o número no cabeçalho muda na hora.

---

### 4. Qual a diferença entre `signal()`, `computed()` e `effect()`?
São os três pilares de reatividade do Angular moderno, e usamos todos os três na PlantBox com papéis bem definidos:

- **`signal()`** — **estado base** (dado que você altera diretamente com `.set()` ou `.update()`).
  - *Exemplos*: `lista = signal<ItemPedido[]>(...)` em `CarrinhoService`, `_token` e `_usuario` em `AuthService`, `produtos` em `ListaProdutos`.
- **`computed()`** — **valor derivado somente leitura**, calculado automaticamente a partir de outros signals. Não faz efeitos colaterais (não salva em disco, não chama API).
  - *Exemplos*: `qtdItens` e `valorTotal` em `CarrinhoService`; `logado` e `ehAdmin` em `AuthService`; `esgotado` e `limiteAtingido` em `CardProduto`.
- **`effect()`** — **efeito colateral** que roda automaticamente sempre que um signal lido dentro dele muda. Serve para sincronizar o Angular com algo externo (como `localStorage`, DOM nativo ou recarga de dados).
  - *Exemplos reais na PlantBox*:
    1. `CarrinhoService`: salva `this.lista()` no `localStorage` sempre que o carrinho muda.
    2. `ModalInformativo`: chama `showModal()` ou `close()` no elemento HTML `<dialog>` quando o input `aberto()` muda.
    3. `Pedidos`: observa `this.auth.usuario()?.id` para limpar e recarregar o histórico caso a conta autenticada mude.

---

### 5. Como `input()`, `output()` e `inject()` são usados no projeto?
- **`input()` / `input.required()`**: permite o componente **pai passar dados para o filho**.
  - `CardProduto` recebe `produto = input.required<Produto>()` de `ListaProdutos`.
  - `Header` recebe `titulo = input.required<string>()` de `App`.
  - `ImagemProduto` recebe `nome = input.required<string>()` e `imagemUrl = input('')`.
  - `ModalInformativo` recebe `aberto = input<TipoModalInformativo | null>(null)`.
- **`output()`**: permite o componente **filho avisar o pai** que algo aconteceu (sem o filho controlar o estado do pai diretamente).
  - `Header` e `Footer` emitem `abrirCuidados = output<void>()` e `abrirSobre = output<void>()` para `App`, que então faz `modalAberto.set('cuidados')` ou `modalAberto.set('sobre')`.
  - `ModalInformativo` emite `fechar = output<void>()` para `App` fazer `modalAberto.set(null)`.
- **`inject()`**: forma moderna do Angular de **injetar dependências** (serviços, `HttpClient`, `Router`, `ActivatedRoute`, `DestroyRef`, `PLATFORM_ID`) diretamente como propriedades ou dentro de funções (como guards e interceptors), deixando o código mais limpo do que construtores longos.
  - Exemplos: `private http = inject(HttpClient)` nos serviços e `const auth = inject(AuthService)` dentro de `autenticadoGuard` e `authInterceptor`.

---

### 6. Como funciona a autenticação JWT na PlantBox?
JWT (*JSON Web Token*) funciona como um **crachá digital assinado** emitido pelo backend:

1. **Cadastro / Login no backend** (`backend/src/routes/auth.routes.ts`):
   - No cadastro (`POST /api/auth/cadastro`), a senha nunca é salva em texto puro: geramos um hash com `bcrypt.hash(senhaTexto, 10)` e salvamos com `role = 'cliente'`.
   - No login (`POST /api/auth/login`), conferimos a senha digitada com `bcrypt.compare(senhaTexto, usuario.senha_hash)`.
   - Se estiver tudo certo, `gerarToken()` cria um JWT com payload `{ id: usuario.id, isAdmin: usuario.role === 'admin' }`, assinado com `process.env.JWT_SECRET` e validade de `1d` (`expiresIn: '1d'`). A API devolve `{ token, usuario }` (sem `senha_hash`).
2. **Sessão no frontend** (`frontend/src/app/core/services/auth/auth.service.ts`):
   - `AuthService.login()` e `cadastrar()` usam `.pipe(tap((resp) => this._salvarSessao(resp)))` para atualizar os signals `_token` e `_usuario` e gravar no `localStorage`.
   - Os signals derivados `logado` e `ehAdmin` atualizam imediatamente o `Header`, o `Footer` e as permissões de rota.
3. **Verificação nas rotas protegidas** (`backend/src/middlewares/auth.ts`):
   - `autenticar` lê o cabeçalho `Authorization: Bearer <token>`, valida a assinatura e a validade com `jwt.verify(...)` e coloca o usuário em `res.locals.usuario`.
   - `somenteAdmin` confere `res.locals.usuario?.isAdmin`; se não for admin, responde `403`.

---

### 7. Por que existe `authInterceptor` e por que ele não envia token para URLs externas?
O **`authInterceptor`** (`frontend/src/app/core/interceptors/auth.interceptor.ts`), registrado em `app.config.ts` com `provideHttpClient(withFetch(), withInterceptors([authInterceptor]))`, intercepta **todas as requisições HTTP** feitas pelo `HttpClient`.

Ele faz duas coisas importantes:
1. **Anexa o token automaticamente**: se o usuário estiver logado, clona a requisição adicionando `Authorization: Bearer <token>`. Assim, `PedidoService` e `ProdutoService` não precisam repetir essa lógica em cada método.
2. **Trata sessão expirada (`401`)**: se uma rota protegida responder `401`, ele chama `auth.sair(true)`.

**Por que não enviar o token para qualquer URL?**
A função `analisarUrlApi(req.url)` compara `origin` (domínio/porta) e o prefixo `pathname` do destino com `API_URL`.
- Se a requisição for para uma **URL externa** (fora da API da PlantBox), o interceptor devolve `next(req)` sem token — evitando **vazar o crachá JWT** do usuário para servidores de terceiros.
- Também não envia token em `/auth/login` e `/auth/cadastro` (`rotaAuthPublica`), pois são rotas públicas e um erro `401` ali significa "e-mail ou senha incorretos", não "sessão expirada".

---

### 8. Qual a diferença entre `autenticadoGuard`/`adminGuard` e a validação no backend?
- **Guards no Angular** (`frontend/src/app/core/guards/auth.guard.ts`):
  - `autenticadoGuard` protege `/pedidos` (se `!auth.logado()`, redireciona para `/login`).
  - `adminGuard` protege `/admin` (se não logado, vai para `/login`; se logado mas `!auth.ehAdmin()`, vai para `/produtos`).
  - **Objetivo**: experiência do usuário (UX) e navegação limpa — evita abrir telas que o usuário não deveria usar.
- **Middlewares no Express** (`backend/src/middlewares/auth.ts`):
  - `autenticar` e `somenteAdmin` rodam **no servidor**, conferindo a assinatura criptográfica do JWT.
  - **Objetivo**: **segurança real**.

**Por que só o guard não basta?** Porque tudo no navegador está sob controle do usuário: alguém poderia alterar `isAdmin: true` no `localStorage` pelo DevTools, ou chamar `POST /api/produtos` diretamente pelo Postman/curl. No backend, `jwt.verify` só aceita tokens assinados com o `JWT_SECRET` do servidor — então um token adulterado ou de cliente comum é barrado com `401` ou `403`.

---

### 9. Como o `localStorage` persiste sessão e carrinho, e por que validamos ao ler?
O `localStorage` guarda texto no navegador do usuário para que a sessão e o carrinho não se percam ao dar F5 ou fechar a aba:
- **Sessão** (`AuthService`): chaves `plantbox_token` e `plantbox_usuario`.
- **Carrinho** (`CarrinhoService`): chave `plantbox_carrinho` (com leitura de compatibilidade da chave antiga `lojatp1_carrinho`).

**Por que checamos `isPlatformBrowser(inject(PLATFORM_ID))`?**
Porque o build usa `@angular/ssr` (Angular rodando em Node.js durante pré-renderização/SSR), onde `localStorage` não existe. Checar `isPlatformBrowser` evita quebrar a aplicação no servidor.

**Por que validamos os dados ao ler?**
Porque o conteúdo do `localStorage` pode estar corrompido, desatualizado (de uma versão anterior da loja) ou editado manualmente no DevTools:
- Em `AuthService._lerSessaoInicial()`, `usuarioValido()` confere se `id` é inteiro positivo, `nome` e `email` são strings e `isAdmin` é booleano; se falhar (ou se faltar um dos dois itens), limpa o armazenamento.
- Em `CarrinhoService.lerItens()`, `itemValido()` descarta itens com ID, preço, estoque ou quantidade inválidos, impede produtos duplicados e limita a quantidade ao estoque salvo. Além disso, ao abrir a tela `/carrinho`, `Carrinho.conferirProdutos()` busca o catálogo atual na API e chama `carrinho.sincronizar(catalogo)` para atualizar preços/estoques e avisar o cliente caso algo tenha mudado.

---

### 10. Por que existem os componentes `ImagemProduto` e `ModalInformativo`?
Ambos ficam em `frontend/src/app/shared/` por serem blocos reutilizados em várias partes da loja:

- **`ImagemProduto`** (`frontend/src/app/shared/imagem-produto/imagem-produto.ts`):
  - Resolve um problema clássico de e-commerce: URLs externas quebradas, vazias ou antigas (como `placehold.co/`).
  - Usa `computed()` (`origem`) para escolher entre a URL cadastrada e uma ilustração SVG local correspondente ao nome da planta (`Imagens/produtos/<arquivo>.svg`, com fallback genérico `planta.svg`).
  - Se uma URL externa falhar ao carregar no navegador, o evento `(error)="usarIlustracao($event)"` troca para a ilustração local, verificando `imagem.getAttribute('src') !== this.local()` para nunca entrar em loop infinito.
- **`ModalInformativo`** (`frontend/src/app/shared/modal-informativo/modal-informativo.ts`):
  - Usa a tag HTML nativa `<dialog>` para abrir **Guia de cuidados** ou **Sobre a PlantBox** a partir do `Header` ou do `Footer` **sem tirar o cliente da página atual** (por exemplo, sem perder o foco no catálogo ou no carrinho).
  - A rota `/sobre` continua existindo (inclusive pré-renderizada em `app.routes.server.ts`) para quem acessa o link diretamente.

---

### 11. Por que o acesso ao Admin fica no rodapé e não no cabeçalho principal?
No `Footer` (`frontend/src/app/core/footer/footer.html`):
```html
@if (auth.ehAdmin()) {
  <a class="btn-admin" routerLink="/admin">Admin</a>
}
```
Essa escolha tem dois motivos práticos:
1. **Foco no cliente**: o cabeçalho fica limpo e dedicado à jornada de compra (*Plantas*, *Cuidados*, *Sobre nós*, *Meus pedidos*/*Entrar*, *Carrinho*), inclusive no celular onde o espaço é pequeno.
2. **Discrição contextual**: o botão *Admin* só aparece quando `auth.ehAdmin()` é `true` (usuário autenticado com `role = 'admin'`), deixando o atalho administrativo sempre acessível para quem gerencia a loja sem poluir a vitrine dos clientes comuns.

---

## 🔴 Nível 3 — Raciocínio e Diagnóstico

### 1. O que acontece se dois clientes comprarem a última unidade ao mesmo tempo?
Em `backend/src/routes/pedidos.routes.ts`, a criação de pedido roda dentro de uma **transação PostgreSQL** (`BEGIN` ... `COMMIT`/`ROLLBACK`) usando **bloqueio de linha** (`FOR UPDATE`):

```sql
SELECT id, nome, preco, estoque
FROM produtos
WHERE id = ANY($1::int[])
ORDER BY id
FOR UPDATE
```

Passo a passo do que acontece na prática:
1. O Cliente A e o Cliente B clicam em *Finalizar pedido* no mesmo instante para a última Samambaia (`estoque = 1`).
2. A transação do Cliente A executa o `SELECT ... FOR UPDATE` primeiro e **trava a linha** da Samambaia no PostgreSQL.
3. A transação do Cliente B tenta rodar o mesmo `SELECT ... FOR UPDATE`, mas o PostgreSQL faz ela **aguardar** até o Cliente A concluir.
4. O Cliente A vê `estoque = 1`, insere o pedido, executa `UPDATE produtos SET estoque = estoque - 1` (estoque vira `0`) e faz `COMMIT`, liberando a trava.
5. Agora o Cliente B lê a linha já atualizada (`estoque = 0`), cai em `if (produto.estoque < item.quantidade)`, faz `ROLLBACK` e recebe **HTTP `409`** (`Estoque insuficiente de Samambaia`, `disponivel: 0`).

> **Detalhe bônus para impressionar na arguição:** usamos `ORDER BY id` no `SELECT ... FOR UPDATE` para que todas as compras travem os produtos sempre na mesma ordem crescente de ID, evitando **deadlock** (quando a compra A trava o produto 1 esperando o 2, e a compra B trava o 2 esperando o 1).

---

### 2. Por que o backend recalcula o total em centavos e confere `precoEsperado` (`PRECO_ALTERADO`)?
São **três proteções** em uma única rota (`POST /api/pedidos` em `backend/src/routes/pedidos.routes.ts`):

1. **Nunca confiar no preço/total vindo do frontend**: um usuário mal-intencionado poderia alterar o JSON da requisição no DevTools enviando total `R$ 0,01`. Por isso, o backend sempre lê o preço oficial da tabela `produtos` no banco.
2. **Cálculo em centavos (inteiros)**: em JavaScript, contas com decimais sofrem erro de ponto flutuante (ex.: `0.1 + 0.2 === 0.30000000000000004` ou `29.9 * 3`). Convertendo com `Math.round(precoAtual * 100)`, somando inteiros em `totalCentavos` e dividindo por `100` só no final, o total fica exato (tanto no `pedidos.routes.ts` quanto no `CarrinhoService.valorTotal`).
3. **Proteção contra surpresa no preço (`precoEsperado`)**: o `Carrinho.checkout()` envia o preço que o cliente estava vendo na tela (`precoEsperado`). Se o administrador mudou o preço entre a abertura do carrinho e o clique em *Finalizar pedido*, `Math.round(item.precoEsperado * 100) !== centavos` detecta a diferença, cancela a transação (`ROLLBACK`) e devolve **HTTP `409`** com `codigo: 'PRECO_ALTERADO'`. No frontend (`carrinho.ts`), o componente mostra o alerta *"O preço mudou e o pedido não foi registrado. Revise o carrinho."* e chama `conferirProdutos()` para atualizar os valores antes de o cliente confirmar novamente.

---

### 3. Como impedimos que o Admin restaure acidentalmente um estoque que acabou de ser vendido?
Imagine o cenário: a Samambaia tem **10** unidades. O Admin abre a edição para corrigir o nome e o formulário carrega `estoque = 10`. Enquanto o Admin digita, um cliente compra **2** unidades (o estoque no banco cai para **8**). Se o Admin simplesmente salvasse `estoque = 10`, ele "ressuscitaria" 2 plantas vendidas!

A PlantBox resolve isso com **controle de concorrência otimista** (`estoqueEsperado`):
1. Em `Admin.iniciarEdicao()` (`frontend/src/app/features/admin/admin.ts`), guardamos `this.estoqueOriginal = produto.estoque` (10).
2. Ao salvar, `ProdutoService.atualizar(idAtual, payload, this.estoqueOriginal)` envia `estoqueEsperado: 10` no `PUT /api/produtos/:id`.
3. Em `backend/src/routes/produtos.routes.ts`, o `UPDATE` só executa se o estoque no banco ainda for igual ao esperado:
   ```sql
   UPDATE produtos SET nome = $1, preco = $2, imagem_url = $3, estoque = $4
   WHERE id = $5 AND ($6::int IS NULL OR estoque = $6)
   RETURNING ...
   ```
4. Como o estoque no banco agora é `8` (e não `10`), o `UPDATE` não altera nenhuma linha. O backend então checa se o produto ainda existe: se não existir, devolve `404`; se existir, devolve **HTTP `409`** com `codigo: 'ESTOQUE_ALTERADO'`.
5. No `Admin`, o tratamento de erro vê `err.status === 409 && err.error?.codigo === 'ESTOQUE_ALTERADO'`, exibe o aviso e chama `this.carregarProdutos()` para mostrar o estoque real antes de o administrador tentar de novo.

---

### 4. Por que não podemos excluir um produto que já foi vendido?
No banco de dados (`database/schema.sql`), a tabela `itens_pedido` tem a chave estrangeira:
```sql
produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT
```
Se excluíssemos um produto já vendido, o histórico de pedidos dos clientes (`GET /api/pedidos/meus`, que faz `JOIN produtos pr ON pr.id = i.produto_id`) ficaria quebrado ou perderia o nome/registro do que foi comprado.

Por isso:
- O PostgreSQL bloqueia o `DELETE` lançando o código de erro **`23503`** (violação de chave estrangeira) ou **`23001`** (violação de restrição `ON DELETE RESTRICT`).
- Em `backend/src/routes/produtos.routes.ts`, o `catch` trata ambos os códigos e devolve **HTTP `409`**:
  `"Este produto já foi vendido e não pode ser excluído. Zere o estoque."`
- No `Admin` (`admin.ts`), o produto permanece na tabela e o aviso orienta o administrador a editar o produto e colocar `estoque = 0` (assim ele aparece como *Esgotado* na vitrine, mas o histórico continua íntegro).

---

### 5. O que acontece se o token JWT expirar com o usuário usando a loja?
O token dura `1d` (`expiresIn: '1d'`), ou pode ser invalidado se o `JWT_SECRET` mudar. Quando o usuário tenta acessar uma rota protegida (ex.: `/pedidos`, finalizar compra em `/carrinho` ou editar algo no `/admin`):

1. O `authInterceptor` envia `Authorization: Bearer <token>`.
2. No backend, `jwt.verify` (`backend/src/middlewares/auth.ts`) falha e responde **HTTP `401`** (`Sessão expirada, faça login de novo`).
3. O `authInterceptor` (`frontend/src/app/core/interceptors/auth.interceptor.ts`) captura o `401`:
   ```ts
   if (erro instanceof HttpErrorResponse && erro.status === 401 && !rotaAuthPublica && token && auth.token() === token) {
     auth.sair(true);
   }
   ```
4. `auth.sair(true)` (`auth.service.ts`) zera os signals `_token` e `_usuario`, limpa o `localStorage` e navega para `/login?expirada=1`.
5. Na tela de login (`login.ts` e `login.html`), `sessaoExpirada` lê `queryParamMap.get('expirada') === '1'` e exibe o alerta: *"Sua sessão expirou. Entre novamente para continuar."*

---

### 6. Por que a tela de Meus Pedidos (`Pedidos`) usa `effect()` para monitorar troca de usuário?
Em `frontend/src/app/features/pedidos/pedidos.ts`, guardamos `ultimoUsuarioId = this.auth.usuario()?.id ?? null` e registramos um `effect()`:

```ts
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
```

**Por que isso é importante?**
Sem esse cuidado, se o usuário deslogasse ou trocasse de conta enquanto uma requisição antiga de `GET /api/pedidos/meus` ainda estava em andamento (ou enquanto a tela continuasse montada), os pedidos do usuário anterior poderiam aparecer na tela da nova conta. O `effect()` detecta a troca de ID, **cancela a requisição anterior** (`unsubscribe()`), limpa o estado atual e só recarrega se houver um novo usuário autenticado.

---

### 7. O que acontece se a API ficar fora do ar?
Quando o backend está desligado ou sem internet, o navegador falha a requisição com `HttpErrorResponse` de **`status: 0`**. A PlantBox foi desenhada para **nunca mentir para o usuário**:

- **Catálogo (`ListaProdutos`)**: `ProdutoService.listar()` não transforma erro em lista vazia `[]`. A tela mostra *"Não foi possível carregar o catálogo. Tente novamente."* e um botão *Tentar novamente* — diferenciando claramente "erro de conexão" de "nenhuma planta cadastrada".
- **Carrinho (`Carrinho`)**: ao abrir a tela, `conferirProdutos()` tenta sincronizar com a API. Se der erro, **não apaga** o carrinho do `localStorage`; ativa `falhaConsulta.set(true)`, oculta o botão *Finalizar pedido* e mostra *"Não foi possível conferir os preços e o estoque."* com botão *Tentar novamente*. Se a API cair só no clique de finalizar, `mensagemErro()` detecta `status === 0` e avisa sem limpar o carrinho.
- **Pedidos e Admin**: mostram alerta de erro de conexão e botão para tentar novamente sem quebrar a interface.

---

### 8. Como diagnosticar rapidamente se um erro está no Angular, na API ou no Banco?
Na hora da apresentação (ou quando o professor injeta um bug), siga esta ordem em **menos de 2 minutos**:

#### Passo 1 — Conferir a saúde do backend e do banco diretamente no navegador
1. Abra `http://localhost:3000/api/health` (ou `<URL_DA_API>/api/health`):
   - **Não responde / conexão recusada**: a API Express está parada ou em outra porta.
   - **Responde `{ "ok": true }`**: o backend está no ar!
2. Abra `http://localhost:3000/api/health/db`:
   - **Responde `{ "ok": true, "banco": "conectado", ... }`**: API e PostgreSQL (Neon) estão saudáveis.
   - **Responde `500`**: o problema está na conexão com o banco (`DATABASE_URL` no `backend/.env`, `sslmode`, ou banco indisponível).

#### Passo 2 — Abrir o DevTools do navegador (`F12`)
- **Aba `Console`**:
  - Erros vermelhos em JavaScript/TypeScript (ex.: `TypeError`, `NG0...`) apontam para erro no **Angular**.
- **Aba `Network` (Rede)**:
  - Veja se a requisição foi disparada, para qual URL foi e qual **status HTTP** voltou:
    | O que aparece no Network | Onde está o problema |
    | :--- | :--- |
    | Nenhuma requisição disparada | Lógica do componente/template no **Angular** (ex.: botão não chama método, validação bloqueou, `ngOnInit` não chamou serviço). |
    | Requisição falhou / `status 0` / `(failed)` | URL errada em `API_URL`, API desligada ou erro de CORS. |
    | `400 Bad Request` | Payload enviado pelo **Angular** não passou na validação da **API** (veja o JSON `{ "erro": "..." }` na aba *Response*). |
    | `401 Unauthorized` | Token ausente, expirado ou `authInterceptor` não anexou `Authorization: Bearer ...`. Confira o cabeçalho *Request Headers* e a aba `Application > Local Storage`. |
    | `403 Forbidden` | Usuário logado não tem `role = 'admin'` no banco. |
    | `404 Not Found` | Caminho da rota errado (ex.: `/api/produto` em vez de `/api/produtos`) ou ID inexistente no banco. |
    | `409 Conflict` | Regra de negócio acionada (e-mail repetido, estoque insuficiente, `PRECO_ALTERADO`, `ESTOQUE_ALTERADO` ou produto já vendido). |
    | `500 Internal Server Error` | Bug no código do **backend**, `JWT_SECRET` faltando ou erro de SQL no **banco** — olhe o terminal do backend (`npm run dev`). |
- **Aba `Application > Local Storage`**:
  - Confira as chaves `plantbox_token`, `plantbox_usuario` e `plantbox_carrinho` para verificar se a sessão e o carrinho estão coerentes.

---

## Checklist rápido antes da arguição

- [ ] Sei explicar o caminho completo de uma compra: **Vitrine (`ListaProdutos`/`CardProduto`) → `CarrinhoService` → `Carrinho.checkout()` → `authInterceptor` → `POST /api/pedidos` (transação `FOR UPDATE`) → `Pedidos` (`GET /api/pedidos/meus`)**.
- [ ] Sei diferenciar `signal()`, `computed()` e `effect()` citando um exemplo real do código.
- [ ] Sei explicar por que os guards do Angular não substituem `autenticar` e `somenteAdmin` no Express.
- [ ] Sei usar `DevTools (Console / Network / Local Storage)` + `/api/health` + `/api/health/db` para isolar um erro em segundos.
- [ ] Pratiquei os 10 cenários de injeção de bugs em [`docs/07-simulacao-de-bugs.md`](07-simulacao-de-bugs.md).
