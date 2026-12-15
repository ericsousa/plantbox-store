// Contratos e chamadas HTTP para finalizar pedidos, ler o histórico e permitir a gestão administrativa do status.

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

// Status possíveis de um pedido (FINALIZADO é legado terminal)
export type StatusPedido = 'PENDENTE' | 'ENVIADO' | 'ENTREGUE' | 'CANCELADO' | 'FINALIZADO';

// Status aceitos na transição feita pelo administrador em PATCH /api/pedidos/:id/status
export type StatusPedidoAtualizacao = 'ENVIADO' | 'ENTREGUE' | 'CANCELADO';

// Dados resumidos do cliente retornados na listagem administrativa de pedidos
export interface ClienteResumo {
  id: number;
  nome: string;
  email: string;
}

// Pedido completo no histórico do usuário logado
export interface PedidoHistorico {
  id: number;
  total: number;
  status: string;
  criadoEm: string;
  itens: ItemPedidoHistorico[];
}

// Pedido completo na listagem administrativa (GET /api/pedidos)
export interface PedidoAdmin extends PedidoHistorico {
  cliente: ClienteResumo;
}

// Resposta de PATCH /api/pedidos/:id/status
export interface PedidoStatusAtualizado {
  id: number;
  status: string;
}

const ROTULOS_STATUS: Record<string, string> = {
  PENDENTE: 'Pendente',
  ENVIADO: 'Enviado',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
  FINALIZADO: 'Finalizado',
};

/** Normaliza o status vindo da API para comparações seguras em maiúsculas. */
export function normalizarStatusPedido(status: string): string {
  return status.trim().toUpperCase();
}

/** Converte o status do pedido vindo da API para rótulo amigável em PT-BR. */
export function formatarStatusPedido(status: string): string {
  const chave = normalizarStatusPedido(status);
  return Object.hasOwn(ROTULOS_STATUS, chave) ? ROTULOS_STATUS[chave] : status;
}

/**
 * Serviço responsável pela comunicação com as rotas de pedidos da API.
 * O token Bearer é anexado automaticamente pelo authInterceptor.
 * Propaga os erros HTTP para que cada tela apresente a orientação adequada.
 */
@Injectable({
  providedIn: 'root',
})
export class PedidoService {
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/pedidos`;

  /** Envia as quantidades e os preços esperados para a API confirmar e registrar a compra. */
  criarPedido(itens: ItemPedidoEnvio[]): Observable<PedidoCriado> {
    return this.http.post<PedidoCriado>(this.apiUrl, { itens });
  }

  /** Busca o histórico da conta identificada pelo token anexado pelo interceptor. */
  listarMeusPedidos(): Observable<PedidoHistorico[]> {
    return this.http.get<PedidoHistorico[]>(`${this.apiUrl}/meus`);
  }

  /** Busca a lista administrativa, incluindo os dados básicos de quem realizou cada pedido. */
  listarTodosAdmin(): Observable<PedidoAdmin[]> {
    return this.http.get<PedidoAdmin[]>(this.apiUrl);
  }

  /** Solicita uma transição de status. A API valida a mudança e aplica a devolução de estoque quando cabível. */
  atualizarStatus(
    id: number,
    status: StatusPedidoAtualizacao,
  ): Observable<PedidoStatusAtualizado> {
    return this.http.patch<PedidoStatusAtualizado>(`${this.apiUrl}/${id}/status`, { status });
  }
}
