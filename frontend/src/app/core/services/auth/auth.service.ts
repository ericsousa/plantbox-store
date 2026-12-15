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
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private apiUrl = `${API_URL}/auth`;

  private readonly sessaoInicial = this._lerSessaoInicial();
  private _token = signal<string | null>(this.sessaoInicial.token);
  private _usuario = signal<Usuario | null>(this.sessaoInicial.usuario);

  token = this._token.asReadonly();
  usuario = this._usuario.asReadonly();
  logado = computed(() => this._token() !== null);
  ehAdmin = computed(() => this._usuario()?.isAdmin === true);

  login(email: string, senha: string): Observable<RespostaAuth> {
    return this.http
      .post<RespostaAuth>(`${this.apiUrl}/login`, { email, senha })
      .pipe(tap((resp) => this._salvarSessao(resp)));
  }

  cadastrar(nome: string, email: string, senha: string): Observable<RespostaAuth> {
    return this.http
      .post<RespostaAuth>(`${this.apiUrl}/cadastro`, { nome, email, senha })
      .pipe(tap((resp) => this._salvarSessao(resp)));
  }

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

  private _lerSessaoInicial(): { token: string | null; usuario: Usuario | null } {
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
