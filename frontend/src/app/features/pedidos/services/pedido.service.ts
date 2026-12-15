import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../../core/config/api';

// Item enviado no corpo de POST /api/pedidos.
// O precoEsperado permite ao backend conferir se o preço não mudou antes de fechar a compra.
export interface ItemPedidoEnvio {
  produtoId: number;
  quantidade: number;
  precoEsperado?: number;
}

// Resposta de sucesso (201) ao finalizar um pedido
export interface PedidoCriado {
  id: number;
  total: number;
  status: string;
  criadoEm: string;
}

// Item retornado dentro de cada pedido em GET /api/pedidos/meus
export interface ItemPedidoHistorico {
  produtoId: number;
  nome: string;
  imagemUrl: string;
  quantidade: number;
  precoUnitario: number;
}

// Pedido completo no histórico do usuário logado
export interface PedidoHistorico {
  id: number;
  total: number;
  status: string;
  criadoEm: string;
  itens: ItemPedidoHistorico[];
}

/**
 * Serviço responsável pela comunicação com as rotas de pedidos da API.
 * O token Bearer é anexado automaticamente pelo authInterceptor.
 * Erros HTTP não são engolidos aqui para que cada tela trate o feedback corretamente.
 */
@Injectable({
  providedIn: 'root',
})
export class PedidoService {
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/pedidos`;

  criarPedido(itens: ItemPedidoEnvio[]): Observable<PedidoCriado> {
    return this.http.post<PedidoCriado>(this.apiUrl, { itens });
  }

  listarMeusPedidos(): Observable<PedidoHistorico[]> {
    return this.http.get<PedidoHistorico[]>(`${this.apiUrl}/meus`);
  }
}
