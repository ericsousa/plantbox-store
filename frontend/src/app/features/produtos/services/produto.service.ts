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

  listar(): Observable<Produto[]> {
    // Uma falha de rede deve chegar à tela como erro, sem virar um catálogo vazio.
    return this.http.get<Produto[]>(this.url);
  }

  buscarPorId(id: number): Observable<Produto | undefined> {
    if (!Number.isInteger(id) || id <= 0) return of(undefined);

    return this.http.get<Produto>(this.url + '/' + id).pipe(
      catchError((erro: HttpErrorResponse) => {
        if (erro.status === 404 || erro.status === 400) return of(undefined);
        return throwError(() => erro);
      }),
    );
  }

  criar(dados: DadosProduto): Observable<Produto> {
    return this.http.post<Produto>(this.url, dados);
  }

  atualizar(id: number, dados: DadosProduto, estoqueEsperado: number): Observable<Produto> {
    // A API compara o estoque visto ao abrir o formulário com o atual antes de salvar.
    return this.http.put<Produto>(this.url + '/' + id, { ...dados, estoqueEsperado });
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(this.url + '/' + id);
  }
}
