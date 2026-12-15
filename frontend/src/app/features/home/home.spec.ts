// Testa que a página inicial carrega a vitrine compartilhada e aplica o mesmo filtro de disponibilidade do catálogo.

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_URL } from '../../core/config/api';
import { Home } from './home';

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

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('carrega o catálogo e exibe a vitrine de plantas na página inicial', () => {
    fixture.detectChanges();

    const requisicao = http.expectOne(`${API_URL}/produtos`);
    expect(requisicao.request.method).toBe('GET');
    requisicao.flush([
      { id: 1, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 5 },
      { id: 2, nome: 'Suculenta', preco: 22.5, imagemUrl: '', estoque: 8 },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-lista-produtos')).toBeTruthy();
    expect(el.querySelectorAll('app-card-produto').length).toBe(2);
    expect(el.textContent).toContain('Samambaia');
    expect(el.textContent).toContain('Suculenta');
  });

  it('oculta plantas com estoque zero na página inicial', () => {
    fixture.detectChanges();

    http.expectOne(`${API_URL}/produtos`).flush([
      { id: 1, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 5 },
      { id: 2, nome: 'Orquídea Esgotada', preco: 80, imagemUrl: '', estoque: 0 },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-card-produto').length).toBe(1);
    expect(el.textContent).toContain('Samambaia');
    expect(el.textContent).not.toContain('Orquídea Esgotada');
  });
});
