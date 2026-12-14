---
name: git-pr-flow
description: >-
  Use this skill when creating branches, preparing commits, checking git status
  before pushing, or opening Pull Requests in the PlantBox repository. Enforces
  the team's Git flow (develop -> nome/tarefa -> PR to develop, final PR to
  main, no direct commits to main, naming convention, and secret/file hygiene).
---

# Fluxo de Branch e Pull Request (PlantBox)

Este projeto integra entregas na branch **`develop`**: toda tarefa sai da `develop` em uma branch curta (`nome/tarefa`) e volta para a `develop` via Pull Request. A promoção para **`main`** acontece apenas por Pull Request final revisada (`main` ← `develop`), **nunca** por commit direto na `main`.

## 1. Antes de começar uma tarefa

1. Verifique a branch atual (`git branch --show-current`) e o estado (`git status -s`).
2. Atualize a `develop` e crie uma branch no padrão `nome/tarefa` (ex.: `eric/admin`, `eric/docs-contexto`):
   ```powershell
   git checkout develop
   git pull origin develop
   git checkout -b nome/tarefa
   ```
3. Se já existirem edições locais não commitadas na `develop`, rodar `git checkout -b nome/tarefa` leva essas alterações para a branch nova sem sujar a `develop`.

## 2. Antes de commitar (Checklist de Segurança)

Rode `git status` e **confirme que NENHUM destes itens está staged**:
- [ ] Arquivos `.env` (apenas `.env.example` pode ir para o Git)
- [ ] Pastas `node_modules/` ou `.angular/`
- [ ] Pasta `.memory/` (uso local)
- [ ] Credenciais, senhas, URLs com segredos ou dados pessoais em código/documentação
- [ ] PDFs ou arquivos temporários soltos na raiz sem intenção
- [ ] Alterações fora do escopo (ex.: linhas de outros integrantes em `frontend/src/app/app.routes.ts`)

## 3. Commit, Push e Pull Request para `develop`

1. Adicione apenas os arquivos da tarefa (`git add <arquivos>` ou `git add .` após conferir o `git status`).
2. Faça um commit objetivo em PT-BR:
   ```powershell
   git commit -m "Descreve o que foi feito"
   ```
3. Suba a branch:
   - Primeira vez: `git push -u origin nome/tarefa`
   - Próximas vezes na mesma branch: `git push`
4. No GitHub, abra o Pull Request conferindo **`base: develop` ← `compare: nome/tarefa`**, descreva o que mudou e como testar, e avise o grupo.

## 4. Promoção para `main`

- Somente depois de integrar e validar as entregas na `develop`, abra um Pull Request final revisado com **`base: main` ← `compare: develop`**.
- **Nunca** faça commit direto na `main`.

## 5. Depois do Merge

Volte para a `develop`, atualize e limpe a branch local antiga:
```powershell
git checkout develop
git pull origin develop
git branch -d nome/tarefa
```

> Nunca use `git push --force` em conflitos de PR; avise o grupo e resolvam juntos.
