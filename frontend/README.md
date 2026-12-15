# Frontend do PlantBox

Aplicação Angular 21 para o catálogo de plantas, carrinho, pedidos e administração. O [README do projeto](../README.md) descreve a configuração da API e do banco.

## Desenvolvimento e testes

Execute no terminal do VS Code, dentro da pasta `frontend`.

```powershell
npm.cmd install
npm.cmd start
```

A aplicação roda em `http://localhost:4200` e usa a API local em `http://localhost:3000/api`.

Para executar a suíte Angular com Vitest uma vez, rode `npm.cmd test -- --watch=false`.

## Build de produção

Rode `npm.cmd run build` para gerar os artefatos em `dist/plantbox-store`. A Vercel publica a pasta `dist/plantbox-store/browser`. Para executar o servidor SSR localmente depois do build, rode `npm.cmd run serve:ssr`.
