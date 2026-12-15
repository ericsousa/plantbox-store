// Faz login, cadastro e encerramento de sessão. Expõe o usuário atual e o perfil ao cabeçalho, aos guards e ao interceptor.
// Os signals guardam o estado em memória e o localStorage permite recuperá-lo ao reabrir a aplicação.

import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../../config/api';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  isAdmin: boolean;
}

interface RespostaAuth {
  token: string;
  usuario: Usuario;
}

const CHAVE_TOKEN = 'plantbox_token';
const CHAVE_USUARIO = 'plantbox_usuario';

/** Valida a estrutura do usuário recuperado do armazenamento antes de usá-lo como estado da sessão. */
function usuarioValido(valor: unknown): valor is Usuario {
  if (!valor || typeof valor !== 'object') return false;
  const u = valor as Partial<Usuario>;
  return (
    typeof u.id === 'number' &&
    Number.isInteger(u.id) &&
    u.id > 0 &&
    typeof u.nome === 'string' &&
    typeof u.email === 'string' &&
    typeof u.isAdmin === 'boolean'
  );
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  // inject() obtém dependências configuradas no Angular. O serviço pode usar HttpClient e Router sem criá-los.
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private apiUrl = `${API_URL}/auth`;

  private readonly sessaoInicial = this._lerSessaoInicial();
  private _token = signal<string | null>(this.sessaoInicial.token);
  private _usuario = signal<Usuario | null>(this.sessaoInicial.usuario);

  // As telas leem os signals expostos. Os computed recalculam login e perfil quando a sessão muda.
  token = this._token.asReadonly();
  usuario = this._usuario.asReadonly();
  logado = computed(() => this._token() !== null);
  ehAdmin = computed(() => this._usuario()?.isAdmin === true);

  /** Solicita a autenticação à API. O operador tap salva a sessão recebida e entrega a mesma resposta a quem assina o Observable. */
  login(email: string, senha: string): Observable<RespostaAuth> {
    return this.http
      .post<RespostaAuth>(`${this.apiUrl}/login`, { email, senha })
      .pipe(tap((resp) => this._salvarSessao(resp)));
  }

  /** Cria a conta e aproveita o token e o usuário retornados para iniciar a sessão automaticamente. */
  cadastrar(nome: string, email: string, senha: string): Observable<RespostaAuth> {
    return this.http
      .post<RespostaAuth>(`${this.apiUrl}/cadastro`, { nome, email, senha })
      .pipe(tap((resp) => this._salvarSessao(resp)));
  }

  /** Limpa a sessão em memória e no navegador. Volta ao login e sinaliza quando a API recusou a sessão. */
  sair(expirada = false): void {
    this._token.set(null);
    this._usuario.set(null);
    this._limparArmazenamento();
    // Só avisa sobre expiração quando o servidor recusou uma sessão ativa.
    const queryParams = expirada ? { expirada: 1 } : {};
    this.router.navigate(['/login'], { queryParams });
  }

  /**
   * Trata a revogação de acesso administrativo (HTTP 403 em rota de admin):
   * remove a flag local isAdmin, atualiza o localStorage e tira o usuário de /admin.
   */
  revogarAcessoAdmin(): void {
    const atual = this._usuario();
    if (!atual || !atual.isAdmin) return;

    const atualizado: Usuario = { ...atual, isAdmin: false };
    this._usuario.set(atualizado);

    if (this.isBrowser) {
      try {
        localStorage.setItem(CHAVE_USUARIO, JSON.stringify(atualizado));
      } catch {
        // Ignora falhas de armazenamento local
      }
    }

    this.router.navigate(['/produtos']);
  }

  /** Atualiza os signals imediatamente e tenta persistir o token e o usuário quando está no navegador. */
  private _salvarSessao(resp: RespostaAuth): void {
    this._token.set(resp.token);
    this._usuario.set(resp.usuario);
    if (!this.isBrowser) return;

    try {
      localStorage.setItem(CHAVE_TOKEN, resp.token);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(resp.usuario));
    } catch {
      // Ignora falhas de armazenamento local
    }
  }

  /** Restaura a sessão para inicializar os signals e descarta dados incompletos, antigos ou com JSON inválido. */
  private _lerSessaoInicial(): { token: string | null; usuario: Usuario | null } {
    // O servidor também pode criar este serviço durante a renderização. localStorage só existe no navegador.
    if (!this.isBrowser) return { token: null, usuario: null };

    try {
      const token = localStorage.getItem(CHAVE_TOKEN);
      const textoUsuario = localStorage.getItem(CHAVE_USUARIO);
      if (!token || !textoUsuario) {
        if (token || textoUsuario) this._limparArmazenamento();
        return { token: null, usuario: null };
      }

      const usuario = JSON.parse(textoUsuario);
      // Descarta sessões antigas ou corrompidas (ex.: objeto sem isAdmin booleano)
      if (!usuarioValido(usuario)) {
        this._limparArmazenamento();
        return { token: null, usuario: null };
      }

      return { token, usuario };
    } catch {
      this._limparArmazenamento();
      return { token: null, usuario: null };
    }
  }

  /** Remove as duas chaves da sessão no navegador, mesmo quando a sessão em memória já foi encerrada. */
  private _limparArmazenamento(): void {
    if (!this.isBrowser) return;
    try {
      localStorage.removeItem(CHAVE_TOKEN);
      localStorage.removeItem(CHAVE_USUARIO);
    } catch {
      // Ignora falhas de armazenamento local
    }
  }
}
