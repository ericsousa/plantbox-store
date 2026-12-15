# Simulação de Bugs (Treino para a Arguição) — PlantBox

Na apresentação, o professor pode alterar um trecho do código para **injetar um bug** e pedir que o grupo encontre, explique a causa e corrija o problema ao vivo.

Este documento traz **10 exercícios práticos** baseados na implementação final da PlantBox.

### Como treinar em grupo
1. Uma pessoa escolhe 1 exercício e aplica a alteração descrita em **Como simular o bug** (sem mostrar o arquivo alterado).
2. Quem está treinando abre a loja rodando localmente (`npm run dev` no backend e `npm start` no frontend), observa o sintoma, usa o DevTools (`F12`) e encontra a causa no código.
3. Antes de corrigir, explica em voz alta o motivo do problema (como se fosse para o professor).
4. Ao terminar cada exercício, restaure o arquivo original para não acumular bugs:
   ```powershell
   git checkout -- <caminho-do-arquivo>
   ```

---

## Exercício 1 — Contador do carrinho no cabeçalho não atualiza

### Sintoma
Ao clicar em *Adicionar ao carrinho* na vitrine (ou ao remover/alterar quantidades em `/carrinho`), os itens entram na lista, mas o número no ícone do carrinho no cabeçalho continua parado em `0` (ou só muda depois de dar F5).

### Arquivos para investigar
- `frontend/src/app/features/carrinho/services/carrinho.service.ts`
- `frontend/src/app/core/header/header.ts`
- `frontend/src/app/core/header/header.html`

### Como simular o bug
Escolha uma das duas simulações abaixo:
- **Simulação A (mutação sem novo array no signal):** em `carrinho.service.ts`, dentro de `adicionar()`, troque `const itens = [...this.lista()];` por `const itens = this.lista();` (ou comente `this.lista.set(itens);`).
- **Simulação B (leitura estática no cabeçalho):** em `header.ts`, troque `qtdCarrinho = this.carrinho.qtdItens;` por `qtdCarrinho = this.carrinho.qtdItens();` (e no `header.html` remova os parênteses para `{{ qtdCarrinho }}`).

### Causa provável
- Na Simulação A, o array foi alterado por referência (mutação) sem entregar uma **nova referência** para `this.lista.set(itens)`. Como o signal compara a referência anterior com a nova, o Angular entende que nada mudou e não recalcula `qtdItens`.
- Na Simulação B, o cabeçalho leu o número **uma única vez** na criação do componente (`qtdItens()`), em vez de guardar a referência do signal `computed` (`this.carrinho.qtdItens`) para o template reagir às mudanças.

### Como explicar ao professor
> "O contador do cabeçalho funciona porque `Header.qtdCarrinho` aponta para o `computed` `qtdItens` do `CarrinhoService`, que depende do signal `lista`. Quando alteramos o array por referência sem criar uma cópia com `[...this.lista()]` e chamar `this.lista.set(itens)` — ou quando lemos `qtdItens()` uma única vez no cabeçalho — quebramos a reatividade do Signal e o Angular não sabe que precisa redesenhar o contador."

### Solução
- Em `carrinho.service.ts`, sempre crie uma cópia do array (`const itens = [...this.lista()];`) e atualize o signal com `this.lista.set(itens);`.
- Em `header.ts`, mantenha `qtdCarrinho = this.carrinho.qtdItens;` e leia no `header.html` chamando o signal: `{{ qtdCarrinho() }}`.

---

## Exercício 2 — Produto aparece duplicado no carrinho

### Sintoma
Ao clicar duas vezes em *Adicionar ao carrinho* na mesma planta (por exemplo, Samambaia), o carrinho passa a exibir **duas linhas separadas** de Samambaia com quantidade `1` em vez de uma única linha com quantidade `2` (ou permite ultrapassar o estoque disponível).

### Arquivos para investigar
- `frontend/src/app/features/carrinho/services/carrinho.service.ts`
- `frontend/src/app/features/carrinho/carrinho/carrinho.html`

### Como simular o bug
Em `carrinho.service.ts`, no método `adicionar()`, altere a busca do item existente para algo que nunca encontra o produto — por exemplo, troque:
```ts
const indice = itens.findIndex(item => item.produto.id === produto.id);
```
por:
```ts
const indice = -1;
```
*(Ou remova o `else` e faça sempre `itens.push({ produto, quantidade });`.)*

### Causa provável
O método `CarrinhoService.adicionar()` não está verificando se `produto.id` já existe na lista antes de dar `push`. Além de duplicar linhas no carrinho, isso também quebra o limite de estoque (`Math.min(soma, produto.estoque)`) e pode disparar erro no `@for (...; track item.produto.id)` em `carrinho.html`, pois duas linhas terão o mesmo `track` ID.

### Como explicar ao professor
> "No `CarrinhoService.adicionar`, precisamos localizar se já existe um `ItemPedido` com o mesmo `item.produto.id` usando `findIndex`. Se já existir (`indice !== -1`), devemos somar as quantidades respeitando `Math.min(soma, produto.estoque)` em vez de inserir um novo objeto com `push`."

### Solução
Restaure a verificação por ID em `carrinho.service.ts`:
```ts
const indice = itens.findIndex(item => item.produto.id === produto.id);
if (indice === -1) {
  itens.push({ produto, quantidade: Math.min(quantidade, produto.estoque) });
} else {
  const soma = itens[indice].quantidade + quantidade;
  itens[indice] = { produto, quantidade: Math.min(soma, produto.estoque) };
}
this.lista.set(itens);
```

---

## Exercício 3 — Total da compra calculado incorretamente

### Sintoma
O total exibido no resumo do carrinho não bate com a soma dos subtotais — por exemplo, ignora a quantidade (soma apenas o preço unitário), multiplica errado por `100` (exibindo `R$ 5.980,00` em vez de `R$ 59,80`) ou apresenta erro de ponto flutuante (ex.: `R$ 89,699999...`).

### Arquivos para investigar
- `frontend/src/app/features/carrinho/services/carrinho.service.ts`
- `frontend/src/app/features/carrinho/carrinho/carrinho.html`
- `backend/src/routes/pedidos.routes.ts`

### Como simular o bug
Em `carrinho.service.ts`, dentro de `valorTotal = computed(...)`:
- **Simulação A:** troque `centavos += Math.round(item.produto.preco * 100) * item.quantidade;` por `centavos += Math.round(item.produto.preco * 100);` (esqueceu de multiplicar por `item.quantidade`).
- **Simulação B:** troque `return centavos / 100;` por `return centavos;` (esqueceu de converter centavos de volta para reais).

### Causa provável
O `computed` `valorTotal` em `CarrinhoService` soma os itens convertidos para centavos inteiros (`Math.round(item.produto.preco * 100) * item.quantidade`) e divide por `100` no retorno. Esquecer a multiplicação pela quantidade ou a divisão final por `100` gera um total errado no resumo do carrinho.

### Como explicar ao professor
> "O `valorTotal` do `CarrinhoService` calcula tudo em centavos inteiros para evitar imprecisões de ponto flutuante do JavaScript. Em cada item precisamos multiplicar `Math.round(item.produto.preco * 100)` por `item.quantidade` e, ao final do laço, dividir `centavos` por `100` para exibir em reais com o `CurrencyPipe`. Vale destacar também que, no checkout, o backend recalcula tudo em centavos de novo pelo banco (`pedidos.routes.ts`), então um bug visual aqui nunca corrompe o valor gravado no pedido."

### Solução
Restaure o cálculo correto em `carrinho.service.ts`:
```ts
readonly valorTotal = computed(() => {
  let centavos = 0;
  for (const item of this.lista()) {
    centavos += Math.round(item.produto.preco * 100) * item.quantidade;
  }
  return centavos / 100;
});
```

---

## Exercício 4 — Login não redireciona ou perde o retorno ao carrinho

### Sintoma
O cliente adiciona plantas ao carrinho sem estar logado, clica em *Finalizar pedido*, é levado para `/login?retorno=carrinho`, mas depois de entrar na conta ele **fica preso na tela de login** ou é enviado para `/produtos` em vez de voltar ao `/carrinho`.

### Arquivos para investigar
- `frontend/src/app/features/carrinho/carrinho/carrinho.ts`
- `frontend/src/app/features/login/login/login.ts`

### Como simular o bug
- **Simulação A (perde retorno ao carrinho):** em `login.ts`, troque `const destino = this.voltarAoCarrinho ? '/carrinho' : '/produtos';` por `const destino = '/produtos';` (ou em `carrinho.ts`, remova `{ queryParams: { retorno: 'carrinho' } }` da navegação para `/login`).
- **Simulação B (não redireciona após login):** em `login.ts`, dentro de `entrar()`, comente `next: () => this.continuar(),` (ou troque o nome do query param lido em `voltarAoCarrinho` de `'retorno'` para `'redirect'`).

### Causa provável
O fluxo de retorno depende de duas pontas combinadas:
1. Em `carrinho.ts`, quando `!this.auth.logado()`, o `checkout()` navega com `this.router.navigate(['/login'], { queryParams: { retorno: 'carrinho' } })`.
2. Em `login.ts`, `voltarAoCarrinho` lê `this.rota.snapshot.queryParamMap.get('retorno') === 'carrinho'` e o método `continuar()` usa isso para decidir entre `'/carrinho'` e `'/produtos'`.

### Como explicar ao professor
> "Quando um cliente deslogado clica em finalizar compra no `Carrinho`, redirecionamos para `/login` passando `?retorno=carrinho`. Na tela `Login`, o getter `voltarAoCarrinho` confere esse `queryParam` via `ActivatedRoute` e, no `next` da chamada `auth.login()` ou `auth.cadastrar()`, o método `continuar()` navega de volta para `/carrinho` para o cliente revisar e confirmar o pedido."

### Solução
Garanta que `carrinho.ts` envia `{ queryParams: { retorno: 'carrinho' } }` e que `login.ts` mantém `voltarAoCarrinho` lendo `'retorno'` e chamando `this.continuar()` no `next` de `entrar()` e `cadastrar()`.

---

## Exercício 5 — Catálogo fica vazio ou travado em "Carregando plantas..."

### Sintoma
Ao abrir `/` ou `/produtos`, a página fica infinitamente exibindo *"Carregando plantas..."* ou mostra alerta de erro *"Não foi possível carregar o catálogo. Tente novamente."* mesmo com a API rodando.

### Arquivos para investigar
- `frontend/src/app/features/produtos/lista-produtos/lista-produtos.ts`
- `frontend/src/app/features/produtos/services/produto.service.ts`
- `frontend/src/app/core/config/api.ts` e `frontend/src/environments/environment.development.ts`

### Como simular o bug
- **Simulação A (travado em carregando):** em `lista-produtos.ts`, comente `this.carregando.set(false);` dentro do `next` (ou comente `this.carregarProdutos();` no `ngOnInit()`).
- **Simulação B (URL da API incorreta):** em `environment.development.ts`, troque `apiUrl: 'http://localhost:3000/api'` por `'http://localhost:3001/api'` (ou em `produto.service.ts`, troque `'/produtos'` por `'/produto'`).

### Causa provável
- Na Simulação A, o signal `carregando` inicia como `true` e nunca volta para `false` (ou `listar()` nem foi chamado no `ngOnInit`), prendendo o template no primeiro ramo `@if (carregando())`.
- Na Simulação B, a aba **Network** do DevTools mostra erro `status 0` (porta errada) ou `404 Not Found` (rota `/api/produto` inexistente no Express), fazendo `ListaProdutos` cair no bloco `error`.

### Como explicar ao professor
> "Ao abrir o DevTools na aba Network, verifico primeiro se o `GET /api/produtos` foi disparado e qual status retornou. Se nem disparou ou retornou `200` mas continuou em 'Carregando...', o erro está no `ListaProdutos` (`ngOnInit` ou `carregando.set(false)`). Se retornou `404` ou falha de conexão, verifico `API_URL` (`environment.development.ts`) e o caminho `'/produtos'` no `ProdutoService`, além de testar `/api/health` no navegador."

### Solução
- Em `lista-produtos.ts`, garanta que `ngOnInit()` chama `this.carregarProdutos()` e que tanto `next` quanto `error` executam `this.carregando.set(false)`.
- Em `environment.development.ts` e `produto.service.ts`, restaure `http://localhost:3000/api` e `API_URL + '/produtos'`.

---

## Exercício 6 — Administrador perde acesso à tela `/admin` ou botão Admin some do rodapé

### Sintoma
Mesmo logado com uma conta de administrador (`role = 'admin'` no banco), o link *Admin* não aparece no rodapé ou, ao digitar `/admin` na barra de endereço, o usuário é jogado de volta para `/produtos` ou `/login`.

### Arquivos para investigar
- `frontend/src/app/core/guards/auth.guard.ts`
- `frontend/src/app/core/services/auth/auth.service.ts`
- `frontend/src/app/core/footer/footer.html`
- `frontend/src/app/app.routes.ts`

### Como simular o bug
- **Simulação A (guard invertido):** em `auth.guard.ts`, dentro de `adminGuard`, troque `return auth.ehAdmin() ? true : router.createUrlTree(['/produtos']);` por `return !auth.ehAdmin() ? true : router.createUrlTree(['/produtos']);`.
- **Simulação B (computed errado no AuthService):** em `auth.service.ts`, troque `ehAdmin = computed(() => this._usuario()?.isAdmin === true);` por `ehAdmin = computed(() => this._usuario()?.isAdmin === false);` (ou remova o `@if (auth.ehAdmin())` no `footer.html`).

### Causa provável
Tanto o botão *Admin* no `Footer` (`@if (auth.ehAdmin())`) quanto a proteção de rota `adminGuard` em `app.routes.ts` dependem de `auth.ehAdmin()`. Se o `computed` estiver errado, se a condição do guard estiver invertida, ou se a conta no banco ainda estiver com `role = 'cliente'` (conferir em `Application > Local Storage > plantbox_usuario`), o acesso é negado.

### Como explicar ao professor
> "Primeiro eu confiro no `Local Storage` se o objeto `plantbox_usuario` realmente veio com `isAdmin: true` da API (se vier `false`, o usuário não foi promovido para `'admin'` no banco). Se vier `true`, o bloqueio está no frontend: verifico `ehAdmin` no `AuthService`, o `@if (auth.ehAdmin())` no `footer.html` e a condição do `adminGuard` em `auth.guard.ts`."

### Solução
Restaure:
- Em `auth.service.ts`: `ehAdmin = computed(() => this._usuario()?.isAdmin === true);`
- Em `auth.guard.ts`:
  ```ts
  export const adminGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.logado()) return router.createUrlTree(['/login']);
    return auth.ehAdmin() ? true : router.createUrlTree(['/produtos']);
  };
  ```
- Em `footer.html`: `@if (auth.ehAdmin()) { <a class="btn-admin" routerLink="/admin">Admin</a> }`.

---

## Exercício 7 — Pedido não é registrado ou retorna erro 401 / 409

### Sintoma
O cliente logado clica em *Finalizar pedido* no `/carrinho`, mas:
- **(Caso 401)** é desconectado imediatamente e jogado para `/login?expirada=1`, mesmo tendo acabado de entrar; ou
- **(Caso 409)** recebe o aviso *"O preço mudou e o pedido não foi registrado. Revise o carrinho."* mesmo sem ninguém ter mudado o preço.

### Arquivos para investigar
- `frontend/src/app/app.config.ts`
- `frontend/src/app/core/interceptors/auth.interceptor.ts`
- `frontend/src/app/features/carrinho/carrinho/carrinho.ts`
- `backend/src/routes/pedidos.routes.ts`

### Como simular o bug
- **Simulação A (erro 401 — token não enviado):** em `app.config.ts`, troque `provideHttpClient(withFetch(), withInterceptors([authInterceptor]))` por `provideHttpClient(withFetch())` — ou em `auth.interceptor.ts`, troque `` `Bearer ${token}` `` por `token` (sem o prefixo `'Bearer '`).
- **Simulação B (erro 409 `PRECO_ALTERADO`):** em `carrinho.ts`, dentro de `checkout()`, altere `precoEsperado: item.produto.preco` para `precoEsperado: item.produto.preco + 1`.

### Causa provável
- No **Caso 401**, o middleware `autenticar` (`backend/src/middlewares/auth.ts`) exige exatamente o header `Authorization: Bearer <token>`. Sem o `authInterceptor` registrado (ou sem o prefixo `Bearer `), a API devolve `401`.
- No **Caso 409**, `POST /api/pedidos` compara `Math.round(item.precoEsperado * 100)` com o preço real no banco. Se o frontend enviar um `precoEsperado` diferente do preço salvo no PostgreSQL, o backend cancela a transação (`ROLLBACK`) e devolve `409` com `codigo: 'PRECO_ALTERADO'`.

### Como explicar ao professor
> "Olho a requisição `POST /api/pedidos` na aba Network do DevTools. Se deu `401`, verifico os *Request Headers*: se o cabeçalho `Authorization: Bearer ...` não foi enviado (ou está sem `Bearer `), o problema está no `authInterceptor` ou no registro dele em `app.config.ts`. Se deu `409`, olho o JSON da resposta: se vier `codigo: 'PRECO_ALTERADO'`, significa que o `precoEsperado` enviado pelo `Carrinho.checkout()` divergiu do preço no banco."

### Solução
- Em `app.config.ts`, mantenha `provideHttpClient(withFetch(), withInterceptors([authInterceptor]))`.
- Em `auth.interceptor.ts`, mantenha `Authorization: \`Bearer ${token}\``.
- Em `carrinho.ts`, envie `precoEsperado: item.produto.preco`.

---

## Exercício 8 — Estoque não é atualizado após venda ou Admin sobrescreve venda simultânea

### Sintoma
- **(Caso A)** Um pedido é finalizado com sucesso (`201`), aparece em *Meus pedidos*, mas ao voltar para `/produtos` o estoque da planta continua exatamente igual ao anterior.
- **(Caso B)** O Admin abre um produto com estoque `10`, um cliente compra `2` unidades (banco cai para `8`), o Admin clica em *Salvar alterações* e o estoque volta silenciosamente para `10` sem avisar conflito (`409`).

### Arquivos para investigar
- `backend/src/routes/pedidos.routes.ts`
- `backend/src/routes/produtos.routes.ts`
- `frontend/src/app/features/admin/admin.ts`
- `frontend/src/app/features/produtos/services/produto.service.ts`

### Como simular o bug
- **Simulação A (estoque não desconta na venda):** em `backend/src/routes/pedidos.routes.ts`, comente a linha:
  ```ts
  await client.query('UPDATE produtos SET estoque = estoque - $1 WHERE id = $2', [quantidade, produto.id]);
  ```
- **Simulação B (Admin ignora `estoqueEsperado`):** em `frontend/src/app/features/produtos/services/produto.service.ts`, no método `atualizar()`, troque `{ ...dados, estoqueEsperado }` por `dados` — ou em `backend/src/routes/produtos.routes.ts`, remova `AND ($6::int IS NULL OR estoque = $6)` do `UPDATE`.

### Causa provável
- No **Caso A**, a transação gravou `pedidos` e `itens_pedido` e deu `COMMIT`, mas esqueceu de debitar a quantidade na tabela `produtos`.
- No **Caso B**, o controle de concorrência otimista (`estoqueEsperado`) foi desativado no envio ou na cláusula `WHERE` do `PUT /api/produtos/:id`. Como o backend trata `estoqueEsperado` ausente como `NULL`, o `UPDATE` sobrescreve o estoque mais recente sem retornar `409 ESTOQUE_ALTERADO`.

### Como explicar ao professor
> "A consistência do estoque depende de duas peças no backend: na venda (`pedidos.routes.ts`), dentro da transação com `SELECT ... FOR UPDATE`, precisamos debitar `estoque = estoque - $1` antes do `COMMIT`. Já na edição do Admin (`produtos.routes.ts` + `ProdutoService.atualizar`), enviamos o `estoqueEsperado` lido ao abrir o formulário e validamos `AND ($6::int IS NULL OR estoque = $6)` no próprio `UPDATE`, garantindo `409 ESTOQUE_ALTERADO` se houve alguma venda nesse meio tempo."

### Solução
- Restaure o `UPDATE produtos SET estoque = estoque - $1 WHERE id = $2` dentro do laço da transação em `pedidos.routes.ts`.
- Restaure `{ ...dados, estoqueEsperado }` em `produto.service.ts` e a condição `WHERE id = $5 AND ($6::int IS NULL OR estoque = $6)` em `produtos.routes.ts`.

---

## Exercício 9 — Formulário de Login ou Admin aceita dados inválidos

### Sintoma
O formulário de criação de conta deixa enviar nome vazio ou e-mail inválido, ou o formulário do Admin permite tentar salvar preço negativo, com 3 casas decimais (ex.: `19.999`) ou estoque quebrado (ex.: `2.5`) sem exibir erro na tela (ou o backend aceita valores inválidos).

### Arquivos para investigar
- `frontend/src/app/features/login/login/login.html` e `login.ts`
- `frontend/src/app/features/admin/admin.ts` e `admin.html`
- `backend/src/valores.ts` e `backend/src/routes/produtos.routes.ts`

### Como simular o bug
- **Simulação A (Login):** em `login.ts`, dentro de `entrar()` ou `cadastrar()`, comente `if (form.invalid) return;` (ou remova o atributo `email` / `minlength="6"` de um `<input>` em `login.html`).
- **Simulação B (Admin frontend):** em `admin.ts`, dentro de `montarPayloadValidado()`, comente a verificação de casas decimais `if (Math.round(preco * 100) / 100 !== preco)` ou a verificação `Number.isInteger(estoque)`.
- **Simulação C (Validação no backend):** em `backend/src/valores.ts`, altere `precoValido` para não checar `valor === centavos / 100`, ou `estoqueValido` para não checar `Number.isInteger(valor)`.

### Causa provável
A PlantBox usa **validação em duas camadas**:
1. **No frontend** (feedback imediato sem gastar requisição): `FormsModule` / `NgForm` (`required`, `email`, `minlength`, `maxlength` + `if (form.invalid) return`) no `Login`, e `montarPayloadValidado()` no `Admin`.
2. **No backend** (proteção definitiva contra requisições fora da interface): `validar()` em `produtos.routes.ts` usando `precoValido()` e `estoqueValido()` de `backend/src/valores.ts`, e validação de tamanho/campos em `auth.routes.ts`.

### Como explicar ao professor
> "Verifico primeiro no Network se a requisição chegou a sair do navegador. Se saiu com dados inválidos e o backend recusou com `400`, o furo está na validação do frontend (`NgForm` em `login.ts`/`login.html` ou `montarPayloadValidado()` em `admin.ts`). Se o backend retornou `200`/`201` gravando dado inválido no banco, o furo está nas funções de validação da API (`valores.ts`, `produtos.routes.ts` ou `auth.routes.ts`)."

### Solução
Restaure `if (form.invalid) return;` e os atributos de validação em `login.ts`/`login.html`, todas as checagens de `montarPayloadValidado()` em `admin.ts`, e `estoqueValido`/`precoValido` em `backend/src/valores.ts`.

---

## Exercício 10 — Layout quebra ou botões ficam cortados no celular

### Sintoma
Ao abrir o DevTools no modo responsivo (ex.: largura `375px` de celular):
- o cabeçalho estoura a largura da tela porque o menu desktop não escondeu e o botão hamburger não apareceu; ou
- a grade do catálogo continua com 3 colunas apertadas cortando os cards; ou
- o resumo do carrinho fica espremido ao lado dos itens; ou
- a tabela do Admin cria barra de rolagem horizontal e corta os botões *Editar* / *Excluir*.

### Arquivos para investigar
- `frontend/src/styles.css`
- `frontend/src/app/core/header/header.css`
- `frontend/src/app/features/produtos/lista-produtos/lista-produtos.css`
- `frontend/src/app/features/carrinho/carrinho/carrinho.css`
- `frontend/src/app/features/admin/admin.css`

### Como simular o bug
Escolha uma das alterações abaixo e teste no DevTools com largura `375px`:
- **Simulação A (Header):** em `header.css`, comente a media query `@media (max-width: 690px) { ... }` (os links desktop ficam espremidos e `.btn-menu` não aparece).
- **Simulação B (Catálogo):** em `lista-produtos.css`, troque `grid-template-columns: repeat(3, minmax(0, 1fr));` por `grid-template-columns: repeat(3, 300px);` ou comente `@media (max-width: 640px)`.
- **Simulação C (Carrinho ou Admin):** em `carrinho.css`, comente `@media (max-width: 760px)` (o `.layout` continua em 2 colunas) ou em `admin.css`, comente `@media (max-width: 690px)` (a tabela `.sheet` deixa de empilhar em blocos).
- **Simulação D (Box sizing global):** em `styles.css`, comente `box-sizing: border-box;` ou `min-width: 0;` em `.painel` / `.campo input`.

### Causa provável
A responsividade da PlantBox é feita com **CSS Grid fluido (`minmax(0, 1fr)`), `clamp()` e `@media` queries** por componente, sem depender de frameworks CSS pesados:
- `header.css`: abaixo de `690px`, esconde `.nav-principal` e `.sessao` e exibe `.btn-menu`.
- `lista-produtos.css`: reduz a grade `.grid` de 3 colunas para 2 (`<= 640px`) e 1 coluna (`<= 360px`).
- `carrinho.css`: empilha `.layout` em 1 coluna (`<= 760px`) e reorganiza cada item (`<= 540px`).
- `admin.css`: empilha formulário e tabela (`<= 990px`) e transforma cada linha `<tr>` da tabela `.sheet` em um card flex empilhado (`<= 690px`).
- `styles.css`: garante `box-sizing: border-box` global e `min-width: 0` em `.painel` e `.campo input` para evitar estouro horizontal dentro de grids.

### Como explicar ao professor
> "Inspeciono o elemento que está vazando da tela na aba *Elements / Computed* do DevTools em modo mobile (`375px`). Vejo qual regra de grid ou largura fixa está impedindo o elemento de encolher (`minmax(0, 1fr)`, `min-width: 0` ou `box-sizing: border-box`) e confiro se a `@media (max-width: ...)` daquele componente (`header.css`, `lista-produtos.css`, `carrinho.css` ou `admin.css`) está ativa."

### Solução
Restaure a regra de `box-sizing`/`min-width: 0` em `styles.css` e as `@media` queries originais no CSS do componente afetado, validando novamente no modo responsivo do DevTools (`375px`, `768px` e desktop).
