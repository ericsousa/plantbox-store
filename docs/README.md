# Documentação Técnica — PlantBox

Bem-vindo à documentação oficial da **PlantBox** (*Técnicas de Programação I — Angular*). Todos os documentos abaixo refletem o código final do repositório e foram escritos em linguagem clara para servir tanto de referência técnica quanto de material de estudo para a apresentação e arguição do grupo.

---

## Índice de documentos

| # | Documento | Assunto principal |
| :---: | :--- | :--- |
| **01** | [`01-arquitetura.md`](01-arquitetura.md) | Visão geral em 3 camadas (Angular 21 ↔ Express 5 ↔ PostgreSQL Neon), deploy separado na Vercel, estrutura real de pastas, estratégia SSR/CSR e ambientes (`environment.ts` vs `environment.development.ts`). |
| **02** | [`02-frontend-angular.md`](02-frontend-angular.md) | Detalhamento completo do Angular 21: `idioma.ts`, identidade visual V3, `core/` (`Header`, `Footer`, `AuthService`, guards e `authInterceptor`), `shared/` (`ImagemProduto`, `ModalInformativo`), `model/`, todas as `features/` e os 111 testes em Vitest. |
| **03** | [`03-backend-api.md`](03-backend-api.md) | Arquitetura da API Express 5 (`server.ts`, `db.ts`, `valores.ts`, middlewares e rotas), contrato de todos os endpoints, códigos HTTP, proteções (`PRECO_ALTERADO`, `ESTOQUE_ALTERADO`, `23503`/`23001`), limites de tamanho e os 12 testes da API. |
| **04** | [`04-banco-de-dados.md`](04-banco-de-dados.md) | Diagrama ER Mermaid, tabelas, chaves, índices, restrições (`CHECK`, `RESTRICT`, `CASCADE`), regras transacionais implementadas com `FOR UPDATE` e carga inicial (`schema.sql` / `seed.sql`). |
| **05** | [`05-fluxos-do-sistema.md`](05-fluxos-do-sistema.md) | Fluxos ponta a ponta com diagramas de sequência: navegação/carrinho, cadastro/login JWT, checkout com conferência de preço/estoque, histórico de pedidos (troca de conta) e gestão de catálogo no Admin. |
| **06** | [`06-guia-de-arguicao.md`](06-guia-de-arguicao.md) | Roteiro de preparação unificado para todo o grupo em 3 níveis progressivos (Fundamentos, Funcionamento do projeto e Raciocínio/Diagnóstico). |
| **07** | [`07-simulacao-de-bugs.md`](07-simulacao-de-bugs.md) | 10 exercícios práticos de injeção e depuração de bugs ao vivo baseados no código real da PlantBox. |

---

## Ordem recomendada de leitura para o grupo

### 1. Para entender o sistema do zero (estudo base)
1. **[`01-arquitetura.md`](01-arquitetura.md)** — entenda o mapa geral de pastas, camadas, SSR/CSR e onde cada peça roda.
2. **[`04-banco-de-dados.md`](04-banco-de-dados.md)** — visualize as 4 tabelas e os relacionamentos que sustentam todo o e-commerce.
3. **[`03-backend-api.md`](03-backend-api.md)** — veja o contrato dos endpoints, autenticações, transações e validações do servidor.
4. **[`02-frontend-angular.md`](02-frontend-angular.md)** — explore como os componentes, signals, guards, interceptor e serviços consomem a API.
5. **[`05-fluxos-do-sistema.md`](05-fluxos-do-sistema.md)** — conecte todas as camadas acompanhando os 5 caminhos completos do usuário.

### 2. Para treinar para a apresentação e arguição
6. **[`06-guia-de-arguicao.md`](06-guia-de-arguicao.md)** — revise as perguntas dos níveis 1, 2 e 3 abrindo os arquivos citados no editor e explicando em voz alta.
7. **[`07-simulacao-de-bugs.md`](07-simulacao-de-bugs.md)** — pratique em dupla ou em grupo simulando bugs, inspecionando no DevTools (`F12`) e corrigindo com segurança.

---

> Para instruções de instalação, configuração do `.env`, execução local (`npm run dev` / `npm start`), testes e build de produção, consulte o [`README.md`](../README.md) na raiz do repositório.
