// Testa a visibilidade do link administrativo e os eventos emitidos pelos botões do rodapé.

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Usuario } from '../services/auth/auth.service';
import { Footer } from './footer';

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

describe('Footer', () => {
  async function criarFooter(sessao?: {
    token: string;
    usuario: Usuario;
  }): Promise<{ fixture: ComponentFixture<Footer>; component: Footer }> {
    const storage = criarStorageMemoria();
    if (sessao) {
      storage.setItem('plantbox_token', sessao.token);
      storage.setItem('plantbox_usuario', JSON.stringify(sessao.usuario));
    }
    vi.stubGlobal('localStorage', storage);

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component: fixture.componentInstance };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('cria o rodapé e não exibe o link Admin para visitante', async () => {
    const { fixture, component } = await criarFooter();
    const el = fixture.nativeElement as HTMLElement;

    expect(component).toBeTruthy();
    expect(el.textContent).toContain('2026 PlantBox');
    expect(el.querySelector('a.btn-admin')).toBeNull();
  });

  it('não exibe o link Admin para cliente comum', async () => {
    const { fixture } = await criarFooter({
      token: 'tok-cliente',
      usuario: { id: 2, nome: 'Maria', email: 'maria@plantbox.com', isAdmin: false },
    });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('a.btn-admin')).toBeNull();
  });

  it('exibe o link Admin apontando para /admin quando o usuário é administrador', async () => {
    const { fixture } = await criarFooter({
      token: 'tok-admin',
      usuario: { id: 1, nome: 'Admin', email: 'admin@plantbox.com', isAdmin: true },
    });
    const el = fixture.nativeElement as HTMLElement;

    const linkAdmin = el.querySelector('a.btn-admin') as HTMLAnchorElement | null;
    expect(linkAdmin).toBeTruthy();
    expect(linkAdmin?.textContent?.trim()).toBe('Admin');
    expect(linkAdmin?.getAttribute('href')).toBe('/admin');
  });

  it('emite abrirCuidados e abrirSobre ao clicar nos botões do rodapé', async () => {
    const { fixture, component } = await criarFooter();
    const el = fixture.nativeElement as HTMLElement;

    let abriuCuidados = 0;
    let abriuSobre = 0;
    component.abrirCuidados.subscribe(() => {
      abriuCuidados += 1;
    });
    component.abrirSobre.subscribe(() => {
      abriuSobre += 1;
    });

    const botoes = Array.from(el.querySelectorAll('button'));
    const btnCuidados = botoes.find((b) => b.textContent?.trim() === 'Guia de cuidados');
    const btnSobre = botoes.find((b) => b.textContent?.trim() === 'Sobre nós');

    btnCuidados?.click();
    btnSobre?.click();

    expect(abriuCuidados).toBe(1);
    expect(abriuSobre).toBe(1);
  });
});
