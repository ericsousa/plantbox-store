// Intercepta chamadas HTTP à API da PlantBox para enviar o token da sessão e reagir a recusas de acesso.

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../config/api';
import { AuthService } from '../services/auth/auth.service';

// Verifica se a URL pertence à mesma origem e ao prefixo de caminho da API da PlantBox
function analisarUrlApi(url: string): { daApi: boolean; rotaAuthPublica: boolean } {
  try {
    const api = new URL(API_URL);
    const destino = new URL(url);
    const prefixoApi = api.pathname.replace(/\/+$/, '');
    const daApi =
      destino.origin === api.origin &&
      (destino.pathname === prefixoApi || destino.pathname.startsWith(`${prefixoApi}/`));

    if (!daApi) {
      return { daApi: false, rotaAuthPublica: false };
    }

    const rotaAuthPublica =
      destino.pathname === `${prefixoApi}/auth/login` ||
      destino.pathname === `${prefixoApi}/auth/cadastro`;

    return { daApi: true, rotaAuthPublica };
  } catch {
    return { daApi: false, rotaAuthPublica: false };
  }
}

/**
 * Acrescenta o Bearer nas chamadas da API que podem usar sessão e encaminha o erro à tela.
 * Se a resposta ainda se refere ao token ativo, trata 401 como sessão recusada e 403 de admin como perda de acesso.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const { daApi, rotaAuthPublica } = analisarUrlApi(req.url);
  if (!daApi) {
    return next(req);
  }

  const auth = inject(AuthService);
  const token = auth.token();

  // Só envia o token para a API da PlantBox e nunca nas rotas públicas de login/cadastro
  const requisicao =
    token && !rotaAuthPublica
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(requisicao).pipe(
    catchError((erro: unknown) => {
      // Se uma rota protegida devolver 401 com sessão ativa, limpa a sessão expirada sem esconder erro de login.
      // Comparar auth.token() === token evita chamar sair(true) duas vezes em requisições paralelas ou após troca de conta.
      if (erro instanceof HttpErrorResponse && erro.status === 401 && !rotaAuthPublica && token && auth.token() === token) {
        auth.sair(true);
      }

      // Um 403 recebido com sessão local de admin é tratado como perda de acesso administrativo.
      // Atualiza o estado local para cliente e redireciona para fora de /admin sem derrubar a sessão comum.
      if (
        erro instanceof HttpErrorResponse &&
        erro.status === 403 &&
        !rotaAuthPublica &&
        token &&
        auth.token() === token &&
        auth.ehAdmin()
      ) {
        auth.revogarAcessoAdmin();
      }
      return throwError(() => erro);
    }),
  );
};
