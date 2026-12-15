import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config/api';
import {
  ItemPedidoEnvio,
  PedidoCriado,
  PedidoHistorico,
  PedidoService,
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
});
