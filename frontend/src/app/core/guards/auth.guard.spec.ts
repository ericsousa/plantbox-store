import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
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

  function configurar(token?: string, usuario?: object) {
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

  it('visitante é redirecionado para /login por autenticadoGuard e adminGuard', () => {
    const router = configurar();
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(router.serializeUrl(resAuth as UrlTree)).toBe('/login');
    expect(router.serializeUrl(resAdmin as UrlTree)).toBe('/login');
  });

  it('cliente comum passa em autenticadoGuard e vai para /produtos em adminGuard', () => {
    const router = configurar('tok-cli', { id: 2, nome: 'João', email: 'j@t.com', isAdmin: false });
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(resAuth).toBe(true);
    expect(router.serializeUrl(resAdmin as UrlTree)).toBe('/produtos');
  });

  it('admin passa em autenticadoGuard e adminGuard', () => {
    configurar('tok-adm', { id: 1, nome: 'Admin', email: 'a@t.com', isAdmin: true });
    const resAuth = TestBed.runInInjectionContext(() => autenticadoGuard(route, state));
    const resAdmin = TestBed.runInInjectionContext(() => adminGuard(route, state));

    expect(resAuth).toBe(true);
    expect(resAdmin).toBe(true);
  });
});
