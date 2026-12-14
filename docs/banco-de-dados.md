# Banco de dados da PlantBox

A PlantBox usa PostgreSQL no Neon. O diagrama mostra o modelo final previsto para o catálogo, a administração de produtos, o cadastro e os pedidos. As quatro tabelas e suas colunas já estão definidas no [schema SQL](../database/schema.sql). A conclusão do fluxo de compra depende da API de pedidos.

## Diagrama de entidade-relacionamento

```mermaid
erDiagram
    USUARIOS ||..o{ PEDIDOS : realiza
    PEDIDOS ||..|{ ITENS_PEDIDO : contem
    PRODUTOS ||..o{ ITENS_PEDIDO : aparece_em

    USUARIOS {
        serial id PK
        varchar(120) nome
        varchar(180) email UK
        text senha_hash
        varchar(20) role "cliente ou admin"
        timestamptz criado_em
    }

    PRODUTOS {
        serial id PK
        varchar(150) nome
        numeric preco "10 digitos, 2 decimais"
        text imagem_url
        integer estoque
        timestamptz criado_em
    }

    PEDIDOS {
        serial id PK
        integer usuario_id FK
        numeric total "10 digitos, 2 decimais"
        varchar(30) status "padrao FINALIZADO"
        timestamptz criado_em
    }

    ITENS_PEDIDO {
        serial id PK
        integer pedido_id FK
        integer produto_id FK
        integer quantidade
        numeric preco_unitario "10 digitos, 2 decimais"
    }
```

**PK** identifica uma linha. **FK** referencia a chave de outra tabela. **UK** exige um valor único. No SQL, os campos obrigatórios usam `NOT NULL`. Os IDs são gerados pelo PostgreSQL.

| Relação | Como ler |
|---|---|
| Usuário e pedidos | Um usuário pode ter zero ou vários pedidos. Cada pedido pertence a um usuário. |
| Pedido e itens | Uma compra finalizada contém um ou mais itens. Cada item pertence a um pedido. |
| Produto e itens | Um produto pode aparecer em vários pedidos ou nunca ter sido comprado. Cada item refere-se a um produto. |

O mínimo de um item é uma **regra da compra**. A chave estrangeira garante que cada item aponta para um pedido existente. A API deve rejeitar um carrinho vazio e salvar o pedido com os itens na mesma transação.

## Decisões para o escopo acadêmico

- **Cliente e administrador usam a mesma tabela.** O campo `role` define a permissão. Um cadastro novo começa como `cliente`. A API deve exigir perfil de admin para alterações do catálogo.
- **O estoque fica no produto.** O Admin pode alterar a quantidade. Na compra, a API deve conferir o estoque e registrar a baixa. O banco impede valores negativos.
- **O carrinho fica no Angular até a finalização.** O navegador envia IDs e quantidades, e a API consulta os preços no banco. O item guarda o preço unitário aplicado àquela venda. Se o catálogo mudar de preço, o valor da compra anterior permanece.
- **Produtos vendidos permanecem referenciáveis.** A chave estrangeira impede excluir um produto vinculado a um item de pedido. O painel pode orientar o administrador a zerar o estoque. O banco também restringe a exclusão de um usuário com pedidos. Se um pedido for apagado diretamente no banco, seus itens são removidos em cascata.
- **A compra usa o status `FINALIZADO`.** É o padrão do schema e o único estado necessário ao fluxo planejado. A coluna atual aceita outros textos. A API de compra deve usar o status previsto.

## O que a API de pedidos precisa garantir

1. Identificar o usuário pelo token e vincular a compra à sua conta.
2. Validar que há itens no carrinho, com produtos existentes e quantidades inteiras positivas.
3. Consultar preços e conferir estoque no banco na mesma transação. Impedir que duas compras concorrentes vendam as mesmas unidades disponíveis.
4. Gravar o pedido e os itens com os valores da venda, baixar o estoque e só confirmar quando todas as operações tiverem sucesso. Em caso de falha, desfazer a compra inteira.
5. No histórico, devolver somente os pedidos do usuário autenticado, com seus itens e valores da época da compra.

## Onde conferir

- [Definição das tabelas, restrições e índices](../database/schema.sql)
- [Dados iniciais de exemplo do catálogo](../database/seed.sql)
- [Rotas de autenticação](../backend/src/routes/auth.routes.ts)
- [Rotas de produtos](../backend/src/routes/produtos.routes.ts)
