// Testa as decisões de navegação dos guards para visitante, cliente, administrador e sessão inválida.

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { vi } from 'vitest';
import { adminGuard, autenticadoGuard } from './auth.guard';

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

describe('auth guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Alimenta o armazenamento antes de instanciar o AuthService para exercitar a restauração da sessão. */
  function configurar(token?: string, usuario?: object): Router {
    const storage = criarStorageMemoria();
    if (token) storage.setItem('plantbox_token', token);
    if (usuario) storage.setItem('plantbox_usuario', JSON.stringify(usuario));
    vi.stubGlobal('localStorage', storage);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    return TestBed.inject(Router);
  }

  it('redireciona visitante para /login em autenticadoGuard e adminGuard', () => {
    const router = configurar();
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(router.serializeUrl(resAuth as UrlTree)).toBe('/login');
    expect(router.serializeUrl(resAdmin as UrlTree)).toBe('/login');
  });

  it('permite cliente comum em autenticadoGuard e redireciona para /produtos em adminGuard', () => {
    const router = configurar('tok-cli', {
      id: 2,
      nome: 'João',
      email: 'joao@plantbox.com',
      isAdmin: false,
    });
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(resAuth).toBe(true);
    expect(router.serializeUrl(resAdmin as UrlTree)).toBe('/produtos');
  });

  it('permite administrador em autenticadoGuard e adminGuard', () => {
    configurar('tok-adm', {
      id: 1,
      nome: 'Admin',
      email: 'admin@plantbox.com',
      isAdmin: true,
    });
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(resAuth).toBe(true);
    expect(resAdmin).toBe(true);
  });

  it('redireciona para /login quando há sessão corrompida no armazenamento', () => {
    const router = configurar('tok-velho', { id: 1, nome: 'SemFlag', email: 'a@b.com' });
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(router.serializeUrl(resAuth as UrlTree)).toBe('/login');
    expect(router.serializeUrl(resAdmin as UrlTree)).toBe('/login');
  });
});
