# 05 — Fluxos do Sistema (Ponta a Ponta)

Este guia descreve os **cinco fluxos principais** da PlantBox, mostrando como os componentes Angular, os serviços, os interceptors/guards, a API Express e o PostgreSQL trabalham juntos em cada cenário — incluindo os casos de erro e concorrência.

---

## 1. Navegar pelo catálogo e adicionar ao carrinho

```mermaid
sequenceDiagram
    actor Cliente
    participant Vitrine as ListaProdutos / CardProduto
    participant ProdSvc as ProdutoService
    participant API as Express API
    participant CarrSvc as CarrinhoService
    participant Header as Header

    Cliente->>Vitrine: Acessa / ou /produtos
    Vitrine->>ProdSvc: listar() (em ngOnInit)
    ProdSvc->>API: GET /api/produtos
    API-->>ProdSvc: 200 Produto[]
    ProdSvc-->>Vitrine: Atualiza signal produtos()
    Cliente->>Vitrine: Clica em "Adicionar ao carrinho"
    Vitrine->>CarrSvc: adicionar(produto, 1)
    CarrSvc->>CarrSvc: Atualiza signal lista() e salva localStorage (effect)
    CarrSvc-->>Header: qtdItens() recalcula automaticamente (computed)
    Vitrine-->>Cliente: Botão exibe "Adicionado ✓" por 750 ms
```

### Passo a passo

1. Ao abrir `/` (`Home`) ou `/produtos` (`ListaProdutos`), `ngOnInit()` chama `produtoService.listar()` (`GET /api/produtos`). Enquanto aguarda, `carregando()` exibe o estado de carregamento; em erro de rede, exibe o botão *Tentar novamente*.
2. Cada item é renderizado por `CardProduto`, usando `ImagemProduto` (que troca URLs vazias ou `placehold.co/` por SVGs locais de `Imagens/produtos/`).
3. O cliente também pode clicar na foto ou no título para abrir `/produtos/:id` (`ProdutoDetalhe`), que observa `ActivatedRoute.paramMap` com `switchMap` e consulta `produtoService.buscarPorId(id)` (`GET /api/produtos/:id`).
4. Tanto no `CardProduto` quanto no `ProdutoDetalhe`, os `computed()` verificam `esgotado` (`estoque <= 0`) e `limiteAtingido` (`qtdNoCarrinho >= estoque`) para impedir adicionar acima do estoque disponível.
5. Ao clicar em *Adicionar ao carrinho*:
   - `CarrinhoService.adicionar(produto, 1)` gera uma nova referência de array no `signal` `lista`.
   - Um `effect()` grava automaticamente a chave `plantbox_carrinho` no `localStorage`.
   - `qtdItens` e `valorTotal` (`computed()`, somado em centavos) atualizam instantaneamente o badge no `Header` e o resumo do carrinho.
   - O botão mostra **`Adicionado ✓`** por `750 ms` (com limpeza do `setTimeout` via `DestroyRef`).

---

## 2. Cadastro / Login e persistência da sessão JWT

```mermaid
sequenceDiagram
    actor Usuario
    participant TelaLogin as Login (/login)
    participant AuthSvc as AuthService
    participant API as Express API
    participant Interc as authInterceptor

    Usuario->>TelaLogin: Preenche "Entrar" ou "Criar conta"
    TelaLogin->>AuthSvc: login() ou cadastrar()
    AuthSvc->>API: POST /api/auth/login ou /cadastro
    API-->>AuthSvc: 200/201 { token, usuario }
    AuthSvc->>AuthSvc: Atualiza signals (_token, _usuario) e grava localStorage
    TelaLogin-->>Usuario: Redireciona para /carrinho (se ?retorno=carrinho) ou /produtos

    Note over Interc,API: Nas próximas chamadas protegidas:
    Interc->>API: Anexa Authorization: Bearer <token>
    alt Token válido
        API-->>Interc: 200 / 201 / 204
    else Token expirado ou inválido (401 em rota protegida)
        API-->>Interc: 401 Unauthorized
        Interc->>AuthSvc: sair(true)
        AuthSvc-->>Usuario: Limpa localStorage e navega para /login?expirada=1
    end
```

### Passo a passo

1. Na rota `/login`, o usuário escolhe entre o formulário **Entrar** (`POST /api/auth/login`) e **Criar conta** (`POST /api/auth/cadastro`). O signal `enviando` bloqueia os dois botões durante o envio para evitar requisições simultâneas.
2. No backend:
   - O **cadastro** normaliza o e-mail para minúsculas, valida tamanhos (`nome <= 120`, `email <= 180`), gera o hash da senha com `bcryptjs` (custo 10), grava o usuário como `role = 'cliente'` e devolve `201` com `token` (JWT de 1 dia) e `usuario`. E-mail já existente (inclusive em corrida `23505`) retorna `409`.
   - O **login** confere o hash com `bcrypt.compare` e retorna `200` com `token` e `usuario`, ou `401` com mensagem genérica.
3. `AuthService._salvarSessao()` atualiza os signals `_token` e `_usuario` e salva `plantbox_token` e `plantbox_usuario` no `localStorage`. Ao recarregar a página, `_lerSessaoInicial()` restaura a sessão validando o formato com `usuarioValido()`.
4. O `Header` passa a exibir *Meus pedidos* e *Sair*; o `Footer` exibe o link *Admin* somente se `auth.ehAdmin()` for verdadeiro.
5. `Login` redireciona para `/carrinho` se a URL tinha `?retorno=carrinho`, ou para `/produtos` nos demais casos.
6. Em chamadas posteriores à `API_URL` (exceto `/auth/login` e `/auth/cadastro`), `authInterceptor` anexa `Authorization: Bearer <token>`. Se o backend responder `401` para uma sessão ativa, o interceptor chama `auth.sair(true)`, exibindo o alerta de sessão expirada em `/login?expirada=1`.

---

## 3. Revisar carrinho e finalizar pedido

```mermaid
sequenceDiagram
    actor Cliente
    participant TelaCarr as Carrinho (/carrinho)
    participant CarrSvc as CarrinhoService
    participant API as Express API
    participant DB as PostgreSQL (Neon)

    Cliente->>TelaCarr: Abre /carrinho
    TelaCarr->>API: GET /api/produtos (conferirProdutos)
    API-->>TelaCarr: 200 catálogo atual
    TelaCarr->>CarrSvc: sincronizar(catalogo)
    CarrSvc-->>TelaCarr: Avisos (preço/estoque/indisponibilidade)

    Cliente->>TelaCarr: Clica em "Finalizar pedido"
    alt Não logado
        TelaCarr-->>Cliente: Redireciona para /login?retorno=carrinho
    else Logado
        TelaCarr->>API: POST /api/pedidos { itens: [{ produtoId, quantidade, precoEsperado }] }
        API->>DB: BEGIN + SELECT ... ORDER BY id FOR UPDATE
        alt Produto ausente (404) / Estoque insuficiente (409) / Preço mudou (409 PRECO_ALTERADO)
            DB-->>API: Divergência detectada
            API->>DB: ROLLBACK
            API-->>TelaCarr: 404 ou 409 (codigo / disponivel / precoAtual)
            TelaCarr->>API: conferirProdutos() -> atualiza carrinho na tela
            TelaCarr-->>Cliente: Exibe alerta e pede nova confirmação
        else Tudo válido
            API->>DB: INSERT pedidos + INSERT itens_pedido + UPDATE estoque + COMMIT
            API-->>TelaCarr: 201 { id, total, status, criadoEm }
            TelaCarr->>CarrSvc: limpar()
            TelaCarr-->>Cliente: Navega para /pedidos (state: { pedidoCriadoId })
        end
    end
```

### Passo a passo

1. **Conferência ao abrir**: em `ngOnInit()`, `Carrinho.conferirProdutos()` consulta `GET /api/produtos` e chama `CarrinhoService.sincronizar(catalogo)`. Produtos removidos/esgotados saem do carrinho, quantidades acima do disponível são reduzidas e mudanças de preço geram avisos claros na tela. Se a consulta de rede falhar, o botão de finalizar é substituído por *Tentar novamente*.
2. **Checagem de login**: ao clicar em *Finalizar pedido*, se `!auth.logado()`, o usuário é levado a `/login?retorno=carrinho` para entrar e voltar sem perder os itens do carrinho.
3. **Envio com proteção de preço**: autenticado, o frontend envia `POST /api/pedidos` com `produtoId`, `quantidade` e `precoEsperado` (o preço exibido no carrinho).
4. **Transação no backend**:
   - Valida o payload antes de conectar ao banco e agrupa itens repetidos.
   - Abre transação (`BEGIN`) e trava os produtos ordenados por `id` (`SELECT ... ORDER BY id FOR UPDATE`).
   - Confere existência (`404`), estoque suficiente (`409` com `disponivel`) e `precoEsperado` (`409` com `codigo: 'PRECO_ALTERADO'` e `precoAtual`).
   - Soma o total em centavos inteiros, grava `pedidos` (`status = 'PENDENTE'`), grava `itens_pedido` com o `preco_unitario` do banco, baixa `produtos.estoque` e confirma com `COMMIT`.
5. **Resultado na tela**:
   - **Sucesso (`201`)**: limpa o carrinho e navega para `/pedidos` enviando `state: { pedidoCriadoId: pedido.id }`.
   - **Conflito (`409` ou `404`)**: mostra a mensagem de erro (ex.: preço alterado ou estoque disponível) e chama `conferirProdutos()` para atualizar os valores no carrinho — o cliente revisa e decide se confirma novamente.

---

## 4. Consultar Meus Pedidos (e proteção ao trocar de conta)

```mermaid
sequenceDiagram
    actor Cliente
    participant Guard as autenticadoGuard
    participant TelaPed as Pedidos (/pedidos)
    participant API as Express API
    participant DB as PostgreSQL

    Cliente->>Guard: Navega para /pedidos
    Guard->>TelaPed: auth.logado() === true -> libera rota
    TelaPed->>TelaPed: Lê pedidoCriadoId do navigation/history state (se veio do checkout)
    TelaPed->>API: GET /api/pedidos/meus (Bearer JWT)
    API->>DB: SELECT pedidos + json_agg(itens) WHERE usuario_id = $1
    DB-->>API: Lista ordenada do mais recente ao mais antigo
    API-->>TelaPed: 200 PedidoHistorico[]
    TelaPed-->>Cliente: Exibe banner de sucesso (se houver) e cartões de pedido

    Note over TelaPed: Se a conta mudar ou o usuário sair:
    TelaPed->>TelaPed: effect() detecta mudança em auth.usuario()?.id
    TelaPed->>TelaPed: Cancela requisição pendente, limpa lista e recarrega (se novo login)
```

### Passo a passo

1. A rota `/pedidos` exige `autenticadoGuard`; visitantes sem token são redirecionados para `/login`.
2. Se o usuário acabou de finalizar uma compra, `lerEstadoCheckout()` recupera `pedidoCriadoId` do `state` da navegação e exibe *"Pedido #X realizado com sucesso!"*.
3. `ngOnInit()` chama `pedidoService.listarMeusPedidos()` (`GET /api/pedidos/meus`). O backend filtra exclusivamente pelo `res.locals.usuario.id` extraído do JWT e devolve os pedidos ordenados por `criado_em DESC, id DESC`, mantendo o `precoUnitario` e o `total` históricos da compra.
4. **Proteção de troca de usuário**: o componente guarda `ultimoUsuarioId` e registra um `effect()` observando `auth.usuario()?.id`. Se o usuário deslogar ou trocar de conta, o efeito cancela imediatamente qualquer requisição em andamento (`requisicaoAtual?.unsubscribe()`), zera `pedidos`, `erro` e `pedidoCriadoId`, e só dispara uma nova consulta se houver outro usuário autenticado — impedindo vazar o histórico da conta anterior.

---

## 5. Gerenciar catálogo no Admin

```mermaid
sequenceDiagram
    actor Admin
    participant Guard as adminGuard
    participant TelaAdmin as Admin (/admin)
    participant API as Express API
    participant DB as PostgreSQL

    Admin->>Guard: Clica em "Admin" no Footer (/admin)
    Guard->>TelaAdmin: auth.logado() && auth.ehAdmin() -> libera rota
    TelaAdmin->>API: GET /api/produtos
    API-->>TelaAdmin: 200 Produto[]

    Note over Admin,DB: Cenário A — Editar com proteção de estoque
    Admin->>TelaAdmin: Clica em "Editar" (salva estoqueOriginal) e depois "Salvar alterações"
    TelaAdmin->>API: PUT /api/produtos/:id { nome, preco, estoque, imagemUrl, estoqueEsperado }
    API->>DB: UPDATE produtos ... WHERE id = $5 AND estoque = $6
    alt Estoque mudou durante a edição
        API-->>TelaAdmin: 409 { codigo: "ESTOQUE_ALTERADO" }
        TelaAdmin->>API: carregarProdutos() -> atualiza tabela
        TelaAdmin-->>Admin: Exibe alerta no formulário para revisar o produto
    else Estoque inalterado
        API-->>TelaAdmin: 200 Produto atualizado
        TelaAdmin-->>Admin: Atualiza linha na tabela e limpa formulário
    end

    Note over Admin,DB: Cenário B — Excluir produto já vendido
    Admin->>TelaAdmin: Clica em "Excluir" -> "Confirmar exclusão"
    TelaAdmin->>API: DELETE /api/produtos/:id
    API->>DB: DELETE FROM produtos WHERE id = $1
    alt Produto presente em itens_pedido (SQLSTATE 23503 ou 23001)
        DB-->>API: Erro de integridade referencial
        API-->>TelaAdmin: 409 "Este produto já foi vendido... Zere o estoque."
        TelaAdmin-->>Admin: Mantém produto na tabela e exibe orientação
    else Nunca vendido
        API-->>TelaAdmin: 204 No Content
        TelaAdmin-->>Admin: Remove linha da tabela
    end
```

### Passo a passo

1. **Acesso restrito**: o link `Admin` aparece apenas no `Footer` quando `auth.ehAdmin()` é verdadeiro, e a rota `/admin` é protegida pelo `adminGuard` (além da dupla validação no backend com `autenticar` + `somenteAdmin`).
2. **Cadastrar produto**: com `editandoId() === null`, o formulário valida nome (`<= 150`), preço (`>= 0`, até 2 casas decimais) e estoque inteiro (`>= 0`), envia `POST /api/produtos` e adiciona o item retornado à lista.
3. **Editar produto (com proteção contra sobrescrever vendas)**:
   - Ao clicar em *Editar*, `Admin` guarda `estoqueOriginal = produto.estoque`.
   - Ao salvar, `ProdutoService.atualizar(id, payload, estoqueOriginal)` envia `PUT /api/produtos/:id` com `estoqueEsperado`.
   - Se uma compra reduziu o estoque entre a abertura da edição e o clique em *Salvar*, o backend responde `409` (`codigo: 'ESTOQUE_ALTERADO'`). O componente exibe o aviso no formulário e chama `carregarProdutos()` para mostrar o estoque real antes de uma nova edição.
4. **Excluir produto (com proteção de histórico de pedidos)**:
   - Exige confirmação inline na linha da tabela (*Cancelar* / *Confirmar exclusão*).
   - Se o produto nunca foi vendido, `DELETE /api/produtos/:id` devolve `204` e remove a linha da tabela.
   - Se o produto já aparece em algum pedido, a restrição `ON DELETE RESTRICT` do PostgreSQL gera `23503` ou `23001`; a API devolve `409` e o painel orienta o administrador a editar o produto e zerar o estoque em vez de excluí-lo.

### Demonstração das abas do administrador

1. Compre a última unidade de uma planta. Recarregue o catálogo e confirme que ela continua disponível para edição apenas na lista administrativa.
2. Em **Pedidos**, cancele a compra pendente e confira a reposição na aba **Produtos** e na vitrine. Em uma segunda compra, marque o envio e a entrega e confira o resultado em **Meus pedidos**.
3. Em **Usuários**, promova uma conta de teste. Em outro navegador, entre nessa conta e abra o painel.
4. Na sessão original, devolva à conta de teste o perfil de cliente. Na outra sessão, tente recarregar a lista de usuários. A API deve negar o acesso com `403` mesmo antes de o token expirar.
