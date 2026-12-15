// Testa o componente raiz, a presença do cabeçalho e a abertura dos modais a partir de componentes filhos.

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';

/** Simula localStorage em memória para isolar o estado usado pelos componentes filhos. */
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

describe('App', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('cria a aplicação', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('exibe a marca PlantBox no link inicial do cabeçalho', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const marca = compiled.querySelector('app-header a[href="/"] span');
    expect(marca?.textContent?.trim()).toBe('PlantBox');
  });

  it('abre e fecha o modal de cuidados a partir do cabeçalho', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const botaoCuidados = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('app-header button'),
    ).find((btn) => btn.textContent?.trim() === 'Cuidados');
    expect(botaoCuidados).toBeTruthy();

    botaoCuidados!.click();
    fixture.detectChanges();

    expect(compiled.querySelector('#titulo-modal-info')?.textContent?.trim()).toBe(
      'Guia de cuidados',
    );

    const botaoFechar = compiled.querySelector('app-modal-informativo .btn-fechar') as HTMLButtonElement;
    botaoFechar.click();
    fixture.detectChanges();

    expect(compiled.querySelector('#titulo-modal-info')).toBeNull();
  });

  it('abre o modal "Sobre a PlantBox" a partir do rodapé', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const botaoSobre = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('app-footer button'),
    ).find((btn) => btn.textContent?.trim() === 'Sobre nós');
    expect(botaoSobre).toBeTruthy();

    botaoSobre!.click();
    fixture.detectChanges();

    expect(compiled.querySelector('#titulo-modal-info')?.textContent?.trim()).toBe(
      'Sobre a PlantBox',
    );
  });
});
