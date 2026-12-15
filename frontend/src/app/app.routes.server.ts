// Define quando o Angular gera HTML no build e quando deixa a renderização para o navegador.

import { RenderMode, ServerRoute } from '@angular/ssr';

// A página Sobre é gerada no build. As demais rotas usam CSR (renderização no navegador),
// onde podem consultar dados atuais da API e acessar a sessão armazenada no navegador.
export const serverRoutes: ServerRoute[] = [
  {
    path: 'sobre',
    renderMode: RenderMode.Prerender,
  },
  {
    path: 'produtos/:id',
    renderMode: RenderMode.Client,
  },
  {
    path: 'carrinho',
    renderMode: RenderMode.Client,
  },
  {
    path: 'login',
    renderMode: RenderMode.Client,
  },
  {
    path: 'admin',
    renderMode: RenderMode.Client,
  },
  {
    path: 'pedidos',
    renderMode: RenderMode.Client,
  },
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
