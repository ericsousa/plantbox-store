// Confere os contratos HTTP de criação, listagem e atualização de pedidos e a formatação dos status.

import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config/api';
import {
  formatarStatusPedido,
  ItemPedidoEnvio,
  PedidoAdmin,
  PedidoCriado,
  PedidoHistorico,
  PedidoService,
  PedidoStatusAtualizado,
} from './pedido.service';

describe('PedidoService', () => {
  let service: PedidoService;
  let httpMock: HttpTestingController;
  const baseUrl = `${API_URL}/pedidos`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PedidoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('envia POST /api/pedidos com os itens incluindo precoEsperado e retorna o pedido criado', () => {
    const itens: ItemPedidoEnvio[] = [
      { produtoId: 1, quantidade: 2, precoEsperado: 49.9 },
      { produtoId: 3, quantidade: 1, precoEsperado: 30 },
    ];
    const respostaEsperada: PedidoCriado = {
      id: 42,
      total: 129.8,
      status: 'FINALIZADO',
      criadoEm: '2026-04-19T14:30:00.000Z',
    };

    let resultado: PedidoCriado | undefined;
    service.criarPedido(itens).subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      itens: [
        { produtoId: 1, quantidade: 2, precoEsperado: 49.9 },
        { produtoId: 3, quantidade: 1, precoEsperado: 30 },
      ],
    });
    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush(respostaEsperada, { status: 201, statusText: 'Created' });
    expect(resultado).toEqual(respostaEsperada);
  });

  it('busca GET /api/pedidos/meus e retorna o histórico de pedidos', () => {
    const historicoEsperado: PedidoHistorico[] = [
      {
        id: 42,
        total: 80,
        status: 'FINALIZADO',
        criadoEm: '2026-04-19T14:30:00.000Z',
        itens: [
          {
            produtoId: 1,
            nome: 'Jiboia',
            imagemUrl: 'https://placehold.co/300x200?text=Jiboia',
            quantidade: 2,
            precoUnitario: 40,
          },
        ],
      },
    ];

    let resultado: PedidoHistorico[] | undefined;
    service.listarMeusPedidos().subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(`${baseUrl}/meus`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush(historicoEsperado);
    expect(resultado).toEqual(historicoEsperado);
  });

  it('propaga erros HTTP sem engolir em criarPedido e listarMeusPedidos', () => {
    let erroCriacao: HttpErrorResponse | undefined;
    service.criarPedido([{ produtoId: 1, quantidade: 10, precoEsperado: 40 }]).subscribe({
      error: (err) => {
        erroCriacao = err;
      },
    });

    httpMock
      .expectOne(baseUrl)
      .flush(
        { erro: 'Estoque insuficiente de Jiboia', produtoId: 1, disponivel: 2 },
        { status: 409, statusText: 'Conflict' },
      );

    expect(erroCriacao?.status).toBe(409);
    expect(erroCriacao?.error?.disponivel).toBe(2);

    let erroListagem: HttpErrorResponse | undefined;
    service.listarMeusPedidos().subscribe({
      error: (err) => {
        erroListagem = err;
      },
    });

    httpMock
      .expectOne(`${baseUrl}/meus`)
      .flush({ erro: 'Erro interno' }, { status: 500, statusText: 'Server Error' });

    expect(erroListagem?.status).toBe(500);
  });

  it('busca GET /api/pedidos para administração retornando pedidos com cliente', () => {
    const pedidosAdmin: PedidoAdmin[] = [
      {
        id: 50,
        total: 89.9,
        status: 'PENDENTE',
        criadoEm: '2026-04-20T12:00:00.000Z',
        cliente: { id: 7, nome: 'Ana', email: 'ana@plantbox.com' },
        itens: [
          {
            produtoId: 1,
            nome: 'Samambaia',
            imagemUrl: '',
            quantidade: 1,
            precoUnitario: 89.9,
          },
        ],
      },
    ];

    let resultado: PedidoAdmin[] | undefined;
    service.listarTodosAdmin().subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(pedidosAdmin);

    expect(resultado).toEqual(pedidosAdmin);
  });

  it('envia PATCH /api/pedidos/:id/status com novo status e retorna { id, status }', () => {
    let resultado: PedidoStatusAtualizado | undefined;
    service.atualizarStatus(50, 'ENVIADO').subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(`${baseUrl}/50/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'ENVIADO' });
    req.flush({ id: 50, status: 'ENVIADO' });

    expect(resultado).toEqual({ id: 50, status: 'ENVIADO' });
  });

  it('formata rótulos de status de pedido em PT-BR incluindo FINALIZADO legado', () => {
    expect(formatarStatusPedido('PENDENTE')).toBe('Pendente');
    expect(formatarStatusPedido('ENVIADO')).toBe('Enviado');
    expect(formatarStatusPedido('ENTREGUE')).toBe('Entregue');
    expect(formatarStatusPedido('CANCELADO')).toBe('Cancelado');
    expect(formatarStatusPedido('FINALIZADO')).toBe('Finalizado');
    expect(formatarStatusPedido('  enviado ')).toBe('Enviado');
    expect(formatarStatusPedido('OUTRO')).toBe('OUTRO');
  });
});
