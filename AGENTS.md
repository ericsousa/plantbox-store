# PlantBox — Guia para Agentes

E-commerce acadêmico de plantas (*Técnicas de Programação I — Angular*), com API REST em Express 5 + TypeScript + PostgreSQL (**Neon**) e frontend em Angular 21, publicados na **Vercel** em projetos separados.

## Estrutura do Repositório

- `backend/` — API REST em Node.js + Express 5 + TypeScript (`tsx watch`), porta padrão `3000`, pronta para rodar localmente e como Serverless Function na Vercel (`src/server.ts`).
- `frontend/` — Aplicação Angular 21 (standalone components, signals, CSS customizado responsivo, Vitest, `@angular/ssr` com CSR nas rotas dinâmicas/autenticadas), porta padrão `4200`.
- `database/` — Scripts SQL do banco PostgreSQL/Neon (`schema.sql` e `seed.sql`).
- `docs/` — Documentação técnica e didática do projeto (índice em `docs/README.md`, modelagem em `docs/04-banco-de-dados.md`, arguição e treino de bugs).
- `.agents/` — Contexto modular (`.agents/context/`) e skills sob demanda (`.agents/skills/`).
- `.memory/` — Memória local individual (ignorada no Git; não versionar).

## Comandos Principais

```powershell
# Backend (Terminal 1)
cd backend
npm install
npm run dev       # http://localhost:3000/api/health e /api/health/db
npm test          # Testes da API (tsx --test tests/api.test.ts)
npm run build     # Compilação TypeScript (tsc)

# Frontend (Terminal 2)
cd frontend
npm install
npm start         # http://localhost:4200 (usa http://localhost:3000/api)
npm test          # Vitest (ng test)
npm run build     # Build de produção (usa URL pública da API na Vercel)
```

## Regras Obrigatórias do Grupo

1. **Nunca commitar direto na `main`.** Toda entrega segue o fluxo `develop` → branch `nome/tarefa` → Pull Request para `develop`. A promoção para `main` acontece apenas via Pull Request final revisada a partir da `develop`.
2. **Rotas no Angular**: cada integrante altera apenas a sua linha em `frontend/src/app/app.routes.ts`.
3. **Escopo de telas**: não modificar telas/componentes de outro integrante sem aviso prévio.
4. **Segredos e dependências**: nunca commitar `.env`, `node_modules/` ou `.memory/`.
5. **Código didático e simples**: manter implementação limpa, legível e comentada em PT-BR — o professor vai pedir explicações e injetar bugs na apresentação.

## Contexto Sob Demanda (Progressive Disclosure)

Leia os arquivos abaixo apenas quando a tarefa precisar:

- **Guia geral de instalação, execução, testes e build**: `README.md`
- **Escopo, 5 telas do protótipo e divisão do time**: `.agents/context/project.md`
- **Contrato da API REST, banco (Neon/PostgreSQL) e ambientes Angular**: `.agents/context/api-and-db.md`
- **Índice da documentação técnica e guias de estudo**: `docs/README.md`
- **Modelagem ER e regras do banco**: `docs/04-banco-de-dados.md`
- **Status local da sessão (se existir no ambiente)**: `.memory/status.md`
- **Skills disponíveis**: `.agents/skills/git-pr-flow/SKILL.md`
