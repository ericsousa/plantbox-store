import { RenderMode, ServerRoute } from '@angular/ssr';

// Somente páginas puramente estáticas são pré-renderizadas no build.
// Rotas dinâmicas (produtos/:id), com estoque ao vivo da API ou dependentes de sessão/localStorage
// (carrinho, login, admin, pedidos) renderizam no cliente (CSR).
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
