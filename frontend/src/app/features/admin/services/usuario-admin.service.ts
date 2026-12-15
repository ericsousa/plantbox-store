import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../../core/config/api';

export type PapelUsuario = 'cliente' | 'admin';

// Usuário retornado na gestão administrativa (GET /api/usuarios e PATCH /api/usuarios/:id/role)
export interface UsuarioAdmin {
  id: number;
  nome: string;
  email: string;
  role: PapelUsuario | string;
}

/**
 * Serviço administrativo para listar usuários e alterar o perfil entre cliente e admin.
 * O token Bearer é anexado automaticamente pelo authInterceptor.
 */
@Injectable({
  providedIn: 'root',
})
export class UsuarioAdminService {
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/usuarios`;

  listar(): Observable<UsuarioAdmin[]> {
    return this.http.get<UsuarioAdmin[]>(this.apiUrl);
  }

  alterarPapel(id: number, role: PapelUsuario): Observable<UsuarioAdmin> {
    return this.http.patch<UsuarioAdmin>(`${this.apiUrl}/${id}/role`, { role });
  }

  promoverParaAdmin(id: number): Observable<UsuarioAdmin> {
    return this.alterarPapel(id, 'admin');
  }

  rebaixarParaCliente(id: number): Observable<UsuarioAdmin> {
    return this.alterarPapel(id, 'cliente');
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
