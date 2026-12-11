# PlantBox — Guia para Agentes

E-commerce acadêmico de plantas (*Técnicas de Programação I — Angular*).

## Estrutura do Repositório

- `backend/` — API REST em Node.js + Express 5 + TypeScript (`tsx watch`), porta padrão `3000`.
- `frontend/` — SPA/SSR em Angular 21 (standalone components, signals, Angular Material, Vitest), porta padrão `4200`.
- `.agents/` — Contexto modular (`.agents/context/`) e skills sob demanda (`.agents/skills/`).
- `.memory/` — Memória local individual (ignorada no Git; não versionar).

## Comandos Principais

```powershell
# Backend (Terminal 1)
cd backend
npm install
npm run dev       # http://localhost:3000/api/health

# Frontend (Terminal 2)
cd frontend
npm install
npm start         # http://localhost:4200
npm test          # Vitest
```

## Regras Obrigatórias do Grupo

1. **Nunca commitar direto na `main`.** Toda alteração vai em branch `nome/tarefa` com Pull Request para `main`.
2. **Rotas no Angular**: cada integrante altera apenas a sua linha em `frontend/src/app/app.routes.ts`.
3. **Escopo de telas**: não modificar telas/componentes de outro integrante sem aviso prévio.
4. **Segredos e dependências**: nunca commitar `.env`, `node_modules/` ou `.memory/`.
5. **Código didático e simples**: manter implementação limpa, legível e comentada em PT-BR — o professor vai pedir explicações e injetar bugs na apresentação.

## Contexto Sob Demanda (Progressive Disclosure)

Leia os arquivos abaixo apenas quando a tarefa precisar:

- **Escopo, 5 telas do protótipo e divisão do time**: `.agents/context/project.md`
- **Contrato da API REST e modelo do banco (Supabase/Postgres)**: `.agents/context/api-and-db.md`
- **Status local da sessão (se existir no ambiente)**: `.memory/status.md`
- **Skills disponíveis**: `.agents/skills/git-pr-flow/SKILL.md`
