// Testa a consulta guiada pelo ID da rota, o retorno ao catálogo e os estados de erro e disponibilidade do produto.

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';
import { API_URL } from '../../../core/config/api';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';
import { ProdutoDetalhe } from './produto-detalhe';

@Component({ template: '' })
class RotaDummy {}

function criarStorageMemoria(): Storage {
  const dados = new Map<string, string>();
  return {
    get length() {
      return dados.size;
    },
    clear: () => dados.clear(),
    getItem: (chave: string) => dados.get(chave) ?? null,
    key: (i: number) => [...dados.keys()][i] ?? null,
    removeItem: (chave: string) => {
      dados.delete(chave);
    },
    setItem: (chave: string, valor: string) => {
      dados.set(chave, String(valor));
    },
  };
}

describe('ProdutoDetalhe', () => {
  let component: ProdutoDetalhe;
  let fixture: ComponentFixture<ProdutoDetalhe>;
  let httpMock: HttpTestingController;
  let carrinho: CarrinhoService;
  let router: Router;
  let paramMap$: BehaviorSubject<ParamMap>;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());
    // O BehaviorSubject entrega o ID inicial ao componente e permite simular outra URL sem recriar a tela.
    paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({ id: '3' }));

    await TestBed.configureTestingModule({
      imports: [ProdutoDetalhe],
      providers: [
        provideRouter([
          { path: 'produtos', component: RotaDummy },
          { path: 'carrinho', component: RotaDummy },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable() },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    carrinho = TestBed.inject(CarrinhoService);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(ProdutoDetalhe);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  it('carrega o produto a partir do parâmetro :id via buscarPorId e permite adicionar ao carrinho', () => {
    vi.useFakeTimers();

    const req = httpMock.expectOne(`${API_URL}/produtos/3`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 3, nome: 'Orquídea', preco: 120, imagemUrl: '/img/orq.jpg', estoque: 1 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.carregando()).toBe(false);
    expect(component.produto()?.nome).toBe('Orquídea');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Orquídea');
    expect(el.querySelector('.preco')?.textContent).toContain('120,00');

    const btnAdicionar = el.querySelector('.btn-adicionar') as HTMLButtonElement;
    btnAdicionar.click();
    fixture.detectChanges();

    expect(carrinho.qtdItens()).toBe(1);
    expect(btnAdicionar.textContent?.trim()).toBe('Adicionado ✓');
    expect(el.querySelector('.aviso-carrinho')?.textContent).toContain('1 unidade no carrinho');

    // Após o feedback, como o estoque era 1, o botão muda para "Limite atingido".
    vi.advanceTimersByTime(750);
    fixture.detectChanges();
    expect(btnAdicionar.disabled).toBe(true);
    expect(btnAdicionar.textContent?.trim()).toBe('Limite atingido');
  });

  it('exibe "Esgotado" quando o produto carregado tem estoque 0', () => {
    const req = httpMock.expectOne(`${API_URL}/produtos/3`);
    req.flush({ id: 3, nome: 'Cacto', preco: 25, imagemUrl: '', estoque: 0 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const btnAdicionar = el.querySelector('.btn-adicionar') as HTMLButtonElement;
    expect(component.esgotado()).toBe(true);
    expect(btnAdicionar.disabled).toBe(true);
    expect(btnAdicionar.textContent?.trim()).toBe('Esgotado');
    expect(el.textContent).toContain('Produto esgotado no momento');
  });

  it('exibe "Produto não encontrado." em 404 ou quando o parâmetro :id é inválido', () => {
    const req = httpMock.expectOne(`${API_URL}/produtos/3`);
    req.flush({ erro: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(component.produto()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('Produto não encontrado.');

    // Navegar para ID inválido não dispara requisição HTTP.
    paramMap$.next(convertToParamMap({ id: 'abc' }));
    fixture.detectChanges();

    httpMock.expectNone(`${API_URL}/produtos/abc`);
    expect(component.carregando()).toBe(false);
    expect(component.produto()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('Produto não encontrado.');
  });

  it('exibe mensagem de erro quando a API retorna falha 500', () => {
    const req = httpMock.expectOne(`${API_URL}/produtos/3`);
    req.flush({ erro: 'Erro interno' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(component.erro()).toContain('Não foi possível carregar os detalhes');
    expect(fixture.nativeElement.querySelector('.erro-bloco')).toBeTruthy();
  });

  it('navega para /produtos ao clicar em Voltar ao catálogo', () => {
    const req = httpMock.expectOne(`${API_URL}/produtos/3`);
    req.flush({ id: 3, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 4 });
    fixture.detectChanges();

    const spyNavigate = vi.spyOn(router, 'navigate');
    const btnVoltar = Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLButtonElement).textContent?.trim() === 'Voltar ao catálogo',
    ) as HTMLButtonElement;

    btnVoltar.click();
    expect(spyNavigate).toHaveBeenCalledWith(['/produtos']);
  });
});
