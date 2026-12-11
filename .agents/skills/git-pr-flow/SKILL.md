---
name: git-pr-flow
description: >-
  Use this skill when creating branches, preparing commits, checking git status
  before pushing, or opening Pull Requests in the PlantBox repository. Enforces
  the team's GitHub Flow rules (no direct commits to main, naming convention,
  and secret/file hygiene).
---

# Fluxo de Branch e Pull Request (PlantBox)

Este projeto usa **GitHub Flow**: toda alteração sai da `main` em uma branch curta (`nome/tarefa`) e volta para a `main` via Pull Request.

## 1. Antes de começar uma tarefa

1. Verifique a branch atual (`git branch --show-current`) e o estado (`git status -s`).
2. Atualize a `main` e crie uma branch no padrão `nome/tarefa` (ex.: `eric/admin`, `eric/supabase`):
   ```powershell
   git checkout main
   git pull
   git checkout -b nome/tarefa
   ```
3. Se já existirem edições locais não commitadas na `main`, rodar `git checkout -b nome/tarefa` leva essas alterações para a branch nova sem sujar a `main`.

## 2. Antes de commitar (Checklist de Segurança)

Rode `git status` e **confirme que NENHUM destes itens está staged**:
- [ ] Arquivos `.env` (apenas `.env.example` pode ir para o Git)
- [ ] Pastas `node_modules/` ou `.angular/`
- [ ] Pasta `.memory/` (uso local)
- [ ] PDFs ou arquivos temporários soltos na raiz sem intenção
- [ ] Alterações fora do escopo (ex.: linhas de outros integrantes em `frontend/src/app/app.routes.ts`)

## 3. Commit, Push e Pull Request

1. Adicione apenas os arquivos da tarefa (`git add <arquivos>` ou `git add .` após conferir o `git status`).
2. Faça um commit objetivo em PT-BR:
   ```powershell
   git commit -m "Descreve o que foi feito"
   ```
3. Suba a branch:
   - Primeira vez: `git push -u origin nome/tarefa`
   - Próximas vezes na mesma branch: `git push`
4. No GitHub, abra o Pull Request conferindo **`base: main` ← `compare: nome/tarefa`**, descreva o que mudou e como testar, e avise o grupo.

## 4. Depois do Merge

Volte para a `main`, atualize e limpe a branch local antiga:
```powershell
git checkout main
git pull
git branch -d nome/tarefa
```

> Nunca use `git push --force` em conflitos de PR; avise o grupo e resolvam juntos.
