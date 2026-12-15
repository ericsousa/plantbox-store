// Confere os contratos HTTP de produtos, o tratamento de IDs inválidos e o estoque esperado no envio da edição.

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config/api';
import { DadosProduto, Produto } from '../../../model/produto';
import { ProdutoService } from './produto.service';

describe('ProdutoService', () => {
  let service: ProdutoService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProdutoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista produtos via GET /api/produtos no contrato unificado', () => {
    const catalogo: Produto[] = [
      { id: 1, nome: 'Samambaia', preco: 49.9, imagemUrl: '/img/samambaia.svg', estoque: 6 },
      { id: 2, nome: 'Cacto', preco: 25, imagemUrl: '', estoque: 10 },
    ];

    let recebido: Produto[] = [];
    service.listar().subscribe((lista) => {
      recebido = lista;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos`);
    expect(req.request.method).toBe('GET');
    req.flush(catalogo);

    expect(recebido).toEqual(catalogo);
  });

  it('propaga erro HTTP em listar() em vez de mascarar como lista vazia', () => {
    let erroCapturado = false;
    service.listar().subscribe({
      error: () => {
        erroCapturado = true;
      },
    });

    const req = httpMock.expectOne(`${API_URL}/produtos`);
    req.flush({ erro: 'Falha' }, { status: 500, statusText: 'Server Error' });
    expect(erroCapturado).toBe(true);
  });

  it('busca produto por ID via GET /api/produtos/:id e trata 404/400 como undefined', () => {
    let resultado: Produto | undefined;
    service.buscarPorId(7).subscribe((p) => {
      resultado = p;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos/7`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 7, nome: 'Orquídea', preco: 89.9, imagemUrl: '/img/orq.jpg', estoque: 4 });
    expect(resultado).toEqual({
      id: 7,
      nome: 'Orquídea',
      preco: 89.9,
      imagemUrl: '/img/orq.jpg',
      estoque: 4,
    });

    let naoEncontrado: Produto | undefined | string = 'inicial';
    service.buscarPorId(999).subscribe((p) => {
      naoEncontrado = p;
    });
    const req404 = httpMock.expectOne(`${API_URL}/produtos/999`);
    req404.flush({ erro: 'Produto não encontrado' }, { status: 404, statusText: 'Not Found' });
    expect(naoEncontrado).toBeUndefined();

    let requisicaoInvalida: Produto | undefined | string = 'inicial';
    service.buscarPorId(888).subscribe((p) => {
      requisicaoInvalida = p;
    });
    const req400 = httpMock.expectOne(`${API_URL}/produtos/888`);
    req400.flush({ erro: 'ID inválido' }, { status: 400, statusText: 'Bad Request' });
    expect(requisicaoInvalida).toBeUndefined();
  });

  it('retorna undefined sem chamar a API para IDs inválidos e propaga erro 500 em buscarPorId()', () => {
    let resultadoInvalido: Produto | undefined | string = 'inicial';
    service.buscarPorId(0).subscribe((p) => {
      resultadoInvalido = p;
    });
    service.buscarPorId(-3).subscribe((p) => {
      resultadoInvalido = p;
    });
    service.buscarPorId(1.5).subscribe((p) => {
      resultadoInvalido = p;
    });

    httpMock.expectNone(`${API_URL}/produtos/0`);
    httpMock.expectNone(`${API_URL}/produtos/-3`);
    httpMock.expectNone(`${API_URL}/produtos/1.5`);
    expect(resultadoInvalido).toBeUndefined();

    let statusErro = 0;
    service.buscarPorId(5).subscribe({
      error: (err) => {
        statusErro = err.status;
      },
    });
    const req500 = httpMock.expectOne(`${API_URL}/produtos/5`);
    req500.flush({ erro: 'Erro interno' }, { status: 500, statusText: 'Server Error' });
    expect(statusErro).toBe(500);
  });

  it('cria produto via POST /api/produtos', () => {
    const dados: DadosProduto = {
      nome: 'Jiboia',
      preco: 39.9,
      imagemUrl: '/img/jiboia.svg',
      estoque: 12,
    };
    let criado: Produto | undefined;

    service.criar(dados).subscribe((p) => {
      criado = p;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dados);
    req.flush({ id: 10, ...dados });

    expect(criado).toEqual({ id: 10, ...dados });
  });

  it('atualiza produto via PUT /api/produtos/:id enviando estoqueEsperado', () => {
    const dados: DadosProduto = {
      nome: 'Jiboia Grande',
      preco: 54.9,
      imagemUrl: '/img/jiboia.svg',
      estoque: 15,
    };
    let atualizado: Produto | undefined;

    service.atualizar(10, dados, 12).subscribe((p) => {
      atualizado = p;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos/10`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ ...dados, estoqueEsperado: 12 });
    req.flush({ id: 10, ...dados });

    expect(atualizado).toEqual({ id: 10, ...dados });
  });

  it('exclui produto via DELETE /api/produtos/:id', () => {
    let concluiu = false;

    service.excluir(10).subscribe(() => {
      concluiu = true;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos/10`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(concluiu).toBe(true);
  });
});
