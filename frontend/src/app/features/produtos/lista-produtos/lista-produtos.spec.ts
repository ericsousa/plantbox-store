// Testa a consulta da vitrine, o filtro por estoque e a diferença entre lista vazia e falha da API.

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_URL } from '../../../core/config/api';
import { ListaProdutos } from './lista-produtos';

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

describe('ListaProdutos', () => {
  let component: ListaProdutos;
  let fixture: ComponentFixture<ListaProdutos>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());

    await TestBed.configureTestingModule({
      imports: [ListaProdutos],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ListaProdutos);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  it('exibe o Hero V3, carrega produtos no ngOnInit e renderiza os cards', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(component.carregando()).toBe(true);
    expect(el.querySelector('.hero h1')?.textContent).toContain('Mais verde');
    expect(el.querySelector('.btn-explorar')?.textContent).toContain('Explorar plantas');
    expect(el.textContent).toContain('Carregando plantas...');

    const req = httpMock.expectOne(`${API_URL}/produtos`);
    expect(req.request.method).toBe('GET');
    req.flush([
      { id: 1, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 5 },
      { id: 2, nome: 'Jiboia', preco: 38.5, imagemUrl: '', estoque: 3 },
    ]);
    fixture.detectChanges();

    expect(component.carregando()).toBe(false);
    expect(component.produtos().length).toBe(2);
    expect(el.querySelectorAll('app-card-produto').length).toBe(2);
    expect(el.textContent).toContain('Samambaia');
    expect(el.textContent).toContain('Jiboia');
  });

  it('oculta produtos com estoque zero na vitrine pública via filtro Angular', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${API_URL}/produtos`).flush([
      { id: 1, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 5 },
      { id: 2, nome: 'Cacto Esgotado', preco: 20, imagemUrl: '', estoque: 0 },
      { id: 3, nome: 'Jiboia', preco: 38.5, imagemUrl: '', estoque: 1 },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.produtosDisponiveis().map((p) => p.id)).toEqual([1, 3]);
    expect(el.querySelectorAll('app-card-produto').length).toBe(2);
    expect(el.textContent).toContain('Samambaia');
    expect(el.textContent).toContain('Jiboia');
    expect(el.textContent).not.toContain('Cacto Esgotado');
  });

  it('exibe estado vazio quando todos os produtos retornados têm estoque zero', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${API_URL}/produtos`).flush([
      { id: 1, nome: 'Cacto Esgotado', preco: 20, imagemUrl: '', estoque: 0 },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-card-produto').length).toBe(0);
    expect(el.textContent).toContain('Nenhuma planta disponível no momento.');
  });

  it('exibe mensagem de catálogo vazio quando a API retorna lista vazia', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne(`${API_URL}/produtos`);
    req.flush([]);
    fixture.detectChanges();

    expect(component.carregando()).toBe(false);
    expect(component.erroCarregamento()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Nenhuma planta disponível no momento.');
  });

  it('distingue erro HTTP de catálogo vazio e recarrega ao clicar em Tentar novamente', () => {
    fixture.detectChanges();
    const reqFalha = httpMock.expectOne(`${API_URL}/produtos`);
    reqFalha.flush({ erro: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.carregando()).toBe(false);
    expect(component.erroCarregamento()).toBeTruthy();
    expect(el.textContent).toContain('Não foi possível carregar o catálogo');

    const btnTentar = el.querySelector('.erro-bloco button') as HTMLButtonElement;
    expect(btnTentar.textContent?.trim()).toBe('Tentar novamente');

    btnTentar.click();
    fixture.detectChanges();

    const reqNova = httpMock.expectOne(`${API_URL}/produtos`);
    reqNova.flush([{ id: 3, nome: 'Cacto', preco: 20, imagemUrl: '', estoque: 7 }]);
    fixture.detectChanges();

    expect(component.erroCarregamento()).toBe('');
    expect(el.querySelectorAll('app-card-produto').length).toBe(1);
    expect(el.textContent).toContain('Cacto');
  });

  it('rola suavemente até a seção #catalogo ao clicar em Explorar plantas', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${API_URL}/produtos`).flush([]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const secaoCatalogo = el.querySelector('#catalogo') as HTMLElement;
    const scrollSpy = vi.fn();
    secaoCatalogo.scrollIntoView = scrollSpy;

    const btnExplorar = el.querySelector('.btn-explorar') as HTMLButtonElement;
    btnExplorar.click();

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});
