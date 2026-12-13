import { inject, Injectable } from '@angular/core';
import { LoggerService } from '../../../core/services/logger/logger.service';
import { Produto, ProdutoMapper } from '../../../model/produto';
import { catchError, delay, map, Observable, of } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../../../core/config/api';

@Injectable({
  providedIn: 'root'
})
export class ProdutoService {
  private logger = inject(LoggerService);
  private http = inject(HttpClient);

private apiUrl = `${API_URL}/produtos`;



  private readonly listaMock = <Produto[]>[];

listar(): Observable<Produto[]>{
  this.logger.info('[PRODUTO SERVICE] - Retornando lista de produtos')
  return this.http.get<any[]>(this.apiUrl).pipe(
    map(lista => lista.map(prod => ProdutoMapper.fromJson(prod))),
    catchError(erro => {
      this.logger.error("[PRODUTO SERVICE] - Erro ao listar produto");
      return of ([])
  })
  )
}
getByID(id: number): Observable<Produto|undefined>{
  //exercicio
  return of(this.listaMock.find(p => p.id === id)).pipe(delay(500));
}

}
