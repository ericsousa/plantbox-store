import { inject, Injectable } from '@angular/core';
import { LoggerService } from '../../../core/services/logger/logger.service';
import { Produto, ProdutoMapper } from '../../../model/produto';
import { catchError, map, Observable, of, throwError } from 'rxjs';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { API_URL } from '../../../core/config/api';

@Injectable({
  providedIn: 'root',
})
export class ProdutoService {
  private logger = inject(LoggerService);
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/produtos`;

  listar(): Observable<Produto[]> {
    this.logger.info('[PRODUTO SERVICE] - Retornando lista de produtos');
    return this.http.get<any[]>(this.apiUrl).pipe(
      map((lista) => lista.map((prod) => ProdutoMapper.fromJson(prod))),
      catchError((erro) => {
        this.logger.error('[PRODUTO SERVICE] - Erro ao listar produtos');
        return throwError(() => erro);
      }),
    );
  }

  getByID(id: number): Observable<Produto | undefined> {
    if (!Number.isInteger(id) || id <= 0) {
      return of(undefined);
    }

    return this.http.get<any>(`${this.apiUrl}/${id}`).pipe(
      map((prod) => ProdutoMapper.fromJson(prod)),
      catchError((erro: unknown) => {
        if (erro instanceof HttpErrorResponse && (erro.status === 404 || erro.status === 400)) {
          return of(undefined);
        }
        this.logger.error('[PRODUTO SERVICE] - Erro ao buscar produto por ID');
        return throwError(() => erro);
      }),
    );
  }
}
