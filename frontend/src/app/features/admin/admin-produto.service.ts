import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../core/config/api';

// Formato exato de produto retornado pela API (/api/produtos)
export interface ProdutoAdmin {
  id: number;
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

// Dados enviados pelo formulário ao criar (POST) ou editar (PUT)
export interface ProdutoAdminPayload {
  nome: string;
  preco: number;
  imagemUrl: string;
  estoque: number;
}

/**
 * Serviço exclusivo do painel Admin.
 * Usa HttpClient diretamente (o authInterceptor anexa o token Bearer automaticamente)
 * e mantém as chaves reais da API (nome, preco, imagemUrl, estoque),
 * sem esconder erros HTTP como acontece no ProdutoService do catálogo.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminProdutoService {
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/produtos`;

  listar(): Observable<ProdutoAdmin[]> {
    return this.http.get<ProdutoAdmin[]>(this.apiUrl);
  }

  criar(dados: ProdutoAdminPayload): Observable<ProdutoAdmin> {
    return this.http.post<ProdutoAdmin>(this.apiUrl, dados);
  }

  atualizar(id: number, dados: ProdutoAdminPayload): Observable<ProdutoAdmin> {
    return this.http.put<ProdutoAdmin>(`${this.apiUrl}/${id}`, dados);
  }

  excluir(id: number): Observable<void> {
    // A API responde 204 (sem corpo) quando exclui com sucesso
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
