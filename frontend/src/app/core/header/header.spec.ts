// Testa a navegação do cabeçalho, a atualização do contador do carrinho e as interações do menu móvel e dos modais.

import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { CarrinhoService } from '../../features/carrinho/services/carrinho.service';
import { AuthService, Usuario } from '../services/auth/auth.service';
import { Header } from './header';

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

describe('Header', () => {
  async function criarHeader(sessao?: { token: string; usuario: Usuario }): Promise<{
    fixture: ComponentFixture<Header>;
    component: Header;
    auth: AuthService;
    carrinho: CarrinhoService;
  }> {
    const storage = criarStorageMemoria();
    if (sessao) {
      storage.setItem('plantbox_token', sessao.token);
      storage.setItem('plantbox_usuario', JSON.stringify(sessao.usuario));
    }
    vi.stubGlobal('localStorage', storage);

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([
          { path: 'login', component: RotaDummy },
          { path: 'produtos', component: RotaDummy },
          { path: 'pedidos', component: RotaDummy },
          { path: 'carrinho', component: RotaDummy },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Header);
    fixture.componentRef.setInput('titulo', 'PlantBox');
    fixture.detectChanges();
    await fixture.whenStable();

    return {
      fixture,
      component: fixture.componentInstance,
      auth: TestBed.inject(AuthService),
      carrinho: TestBed.inject(CarrinhoService),
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exibe links principais, Entrar para visitante e nunca exibe link Admin', async () => {
    const { fixture } = await criarHeader();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.marca span')?.textContent?.trim()).toBe('PlantBox');
    expect(el.querySelector('.nav-principal')?.textContent).toContain('Plantas');
    expect(el.querySelector('.nav-principal')?.textContent).toContain('Cuidados');
    expect(el.querySelector('.nav-principal')?.textContent).toContain('Sobre nós');

    expect(el.querySelector('.sessao a[href="/login"]')?.textContent?.trim()).toBe('Entrar');
    expect(el.querySelector('.sessao a[href="/pedidos"]')).toBeNull();
    expect(el.querySelector('a[href="/admin"]')).toBeNull();
    expect(el.textContent).not.toContain('Admin');
  });

  it('exibe Meus pedidos e Sair para usuário logado (mesmo admin) e continua sem link Admin', async () => {
    const { fixture, auth } = await criarHeader({
      token: 'tok-adm',
      usuario: { id: 1, nome: 'Admin', email: 'admin@plantbox.com', isAdmin: true },
    });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.sessao a[href="/pedidos"]')?.textContent?.trim()).toBe(
      'Meus pedidos',
    );
    expect(el.querySelector('.sessao a[href="/login"]')).toBeNull();
    expect(el.querySelector('a[href="/admin"]')).toBeNull();

    const spySair = vi.spyOn(auth, 'sair');
    const botaoSair = el.querySelector('.sessao button') as HTMLButtonElement;
    expect(botaoSair.textContent?.trim()).toBe('Sair');

    botaoSair.click();
    expect(spySair).toHaveBeenCalledTimes(1);
  });

  it('atualiza o contador do carrinho quando itens são adicionados', async () => {
    const { fixture, carrinho } = await criarHeader();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.contador')?.textContent?.trim()).toBe('0');

    carrinho.adicionar(
      { id: 1, nome: 'Samambaia', preco: 45, imagemUrl: '', estoque: 5 },
      2,
    );
    fixture.detectChanges();

    expect(el.querySelector('.contador')?.textContent?.trim()).toBe('2');
  });

  it('emite abrirCuidados e abrirSobre ao clicar nos botões de navegação', async () => {
    const { fixture, component } = await criarHeader();
    const el = fixture.nativeElement as HTMLElement;

    let abriuCuidados = 0;
    let abriuSobre = 0;
    component.abrirCuidados.subscribe(() => {
      abriuCuidados += 1;
    });
    component.abrirSobre.subscribe(() => {
      abriuSobre += 1;
    });

    const botoesNav = Array.from(el.querySelectorAll('.nav-principal button')) as HTMLButtonElement[];
    const btnCuidados = botoesNav.find((b) => b.textContent?.trim() === 'Cuidados');
    const btnSobre = botoesNav.find((b) => b.textContent?.trim() === 'Sobre nós');

    btnCuidados?.click();
    btnSobre?.click();

    expect(abriuCuidados).toBe(1);
    expect(abriuSobre).toBe(1);
  });

  it('abre e fecha o menu mobile e fecha ao selecionar um item', async () => {
    const { fixture, component } = await criarHeader();
    const el = fixture.nativeElement as HTMLElement;
    const btnMenu = el.querySelector('.btn-menu') as HTMLButtonElement;

    // Menu inicia fechado.
    expect(el.querySelector('#menu-mobile')).toBeNull();
    expect(btnMenu.getAttribute('aria-expanded')).toBe('false');

    // Abre o menu mobile.
    btnMenu.click();
    fixture.detectChanges();
    expect(el.querySelector('#menu-mobile')).toBeTruthy();
    expect(btnMenu.getAttribute('aria-expanded')).toBe('true');

    // Clicar em "Cuidados" no menu mobile emite o evento e fecha o menu.
    let abriuCuidados = false;
    component.abrirCuidados.subscribe(() => {
      abriuCuidados = true;
    });
    const btnCuidadosMobile = Array.from(
      el.querySelectorAll('#menu-mobile button'),
    ).find((b) => b.textContent?.trim() === 'Cuidados') as HTMLButtonElement;

    btnCuidadosMobile.click();
    fixture.detectChanges();

    expect(abriuCuidados).toBe(true);
    expect(el.querySelector('#menu-mobile')).toBeNull();
    expect(btnMenu.getAttribute('aria-expanded')).toBe('false');
  });
});
