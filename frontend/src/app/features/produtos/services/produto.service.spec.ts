import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL } from '../../../core/config/api';
import { ProdutoMapper } from '../../../model/produto';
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

  it('should be created', () => {
    expect(service).toBeTruthy();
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

  it('busca produto real por ID via GET /api/produtos/:id e trata 404 como undefined', () => {
    let resultado: unknown;
    service.getByID(7).subscribe((p) => {
      resultado = p;
    });

    const req = httpMock.expectOne(`${API_URL}/produtos/7`);
    req.flush({ id: 7, nome: 'Orquídea', preco: 89.9, imagemUrl: '/img/orq.jpg', estoque: 4 });
    expect(resultado).toMatchObject({ id: 7, nome: 'Orquídea', preco: 89.9, estoque: 4 });

    let naoEncontrado: unknown = 'inicial';
    service.getByID(999).subscribe((p) => {
      naoEncontrado = p;
    });
    const req404 = httpMock.expectOne(`${API_URL}/produtos/999`);
    req404.flush({ erro: 'Produto não encontrado' }, { status: 404, statusText: 'Not Found' });
    expect(naoEncontrado).toBeUndefined();
  });

  it('serializa ProdutoMapper.toJson com as chaves do contrato da API', () => {
    const payload = ProdutoMapper.toJson({
      id: 1,
      nome: '  Suculenta  ',
      preco: 25,
      descricao: 'Ignorada',
      imageUrl: '/img/suc.jpg',
      estoque: 10,
    });

    expect(payload).toEqual({
      nome: 'Suculenta',
      preco: 25,
      imagemUrl: '/img/suc.jpg',
      estoque: 10,
    });
  });
});
