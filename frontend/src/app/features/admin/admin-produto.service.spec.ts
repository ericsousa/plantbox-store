import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config/api';
import {
  AdminProdutoService,
  ProdutoAdmin,
  ProdutoAdminPayload,
} from './admin-produto.service';

describe('AdminProdutoService', () => {
  let service: AdminProdutoService;
  let httpMock: HttpTestingController;
  const baseUrl = `${API_URL}/produtos`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminProdutoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista produtos com GET /api/produtos', () => {
    const resposta: ProdutoAdmin[] = [
      { id: 1, nome: 'Samambaia', preco: 29.9, imagemUrl: 'https://img/1.jpg', estoque: 5 },
    ];

    let resultado: ProdutoAdmin[] | undefined;
    service.listar().subscribe((dados) => (resultado = dados));

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(resposta);

    expect(resultado).toEqual(resposta);
  });

  it('propaga erro HTTP em listar() em vez de retornar lista vazia', () => {
    let statusErro = 0;
    service.listar().subscribe({
      error: (err) => (statusErro = err.status),
    });

    const req = httpMock.expectOne(baseUrl);
    req.flush({ erro: 'Falha no servidor' }, { status: 500, statusText: 'Server Error' });

    expect(statusErro).toBe(500);
  });

  it('cria produto com POST enviando chaves corretas da API', () => {
    const payload: ProdutoAdminPayload = {
      nome: 'Jiboia',
      preco: 35.5,
      imagemUrl: 'https://img/jiboia.jpg',
      estoque: 8,
    };

    let criado: ProdutoAdmin | undefined;
    service.criar(payload).subscribe((p) => (criado = p));

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 10, ...payload }, { status: 201, statusText: 'Created' });

    expect(criado).toEqual({ id: 10, ...payload });
  });

  it('atualiza produto com PUT /api/produtos/:id', () => {
    const payload: ProdutoAdminPayload = {
      nome: 'Jiboia Verde',
      preco: 40,
      imagemUrl: '',
      estoque: 0,
    };

    let atualizado: ProdutoAdmin | undefined;
    service.atualizar(10, payload).subscribe((p) => (atualizado = p));

    const req = httpMock.expectOne(`${baseUrl}/10`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 10, ...payload });

    expect(atualizado).toEqual({ id: 10, ...payload });
  });

  it('exclui produto com DELETE /api/produtos/:id tratando 204 sem corpo', () => {
    let concluiu = false;
    service.excluir(10).subscribe({
      next: () => (concluiu = true),
    });

    const req = httpMock.expectOne(`${baseUrl}/10`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(concluiu).toBe(true);
  });
});
