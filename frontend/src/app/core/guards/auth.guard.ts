// Controla a navegação para páginas que exigem login ou perfil administrativo.
// A API verifica a autenticação e a permissão de cada requisição protegida.

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';

/** Permite entrar com sessão local. Ao devolver uma UrlTree, pede ao Router que redirecione ao login. */
export const autenticadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.logado() ? true : router.createUrlTree(['/login']);
};

/** Usa a sessão local para enviar visitantes ao login e clientes sem perfil administrativo ao catálogo. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.logado()) return router.createUrlTree(['/login']);
  return auth.ehAdmin() ? true : router.createUrlTree(['/produtos']);
};