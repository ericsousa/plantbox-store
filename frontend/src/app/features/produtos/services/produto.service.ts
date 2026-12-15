// Reúne as chamadas HTTP da vitrine e do painel para a rota /api/produtos.

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, of, throwError } from 'rxjs';
import { API_URL } from '../../../core/config/api';
import { DadosProduto, Produto } from '../../../model/produto';

/** Um único contrato atende a vitrine e a administração. A API verifica as permissões. */
@Injectable({ providedIn: 'root' })
export class ProdutoService {
  private http = inject(HttpClient);
  private url = API_URL + '/produtos';

  /** Busca a lista completa da API. O filtro por disponibilidade fica na vitrine. */
  listar(): Observable<Produto[]> {
    // Uma falha de rede deve chegar à tela como erro, sem virar um catálogo vazio.
    return this.http.get<Produto[]>(this.url);
  }

  /** Retorna o produto ou undefined para um ID inválido ou inexistente. Propaga outras falhas à tela. */
  buscarPorId(id: number): Observable<Produto | undefined> {
    if (!Number.isInteger(id) || id <= 0) return of(undefined);

    return this.http.get<Produto>(this.url + '/' + id).pipe(
      catchError((erro: HttpErrorResponse) => {
        if (erro.status === 404 || erro.status === 400) return of(undefined);
        return throwError(() => erro);
      }),
    );
  }

  /** Envia os dados do formulário para a API criar o produto e gerar seu ID. */
  criar(dados: DadosProduto): Observable<Produto> {
    return this.http.post<Produto>(this.url, dados);
  }

  /** Envia o produto editado com o estoque visto ao iniciar a edição, para a API detectar mudanças concorrentes. */
  atualizar(id: number, dados: DadosProduto, estoqueEsperado: number): Observable<Produto> {
    return this.http.put<Produto>(this.url + '/' + id, { ...dados, estoqueEsperado });
  }

  /** Solicita a exclusão pelo ID e deixa o painel tratar conflitos com pedidos registrados. */
  excluir(id: number): Observable<void> {
    return this.http.delete<void>(this.url + '/' + id);
  }
}
