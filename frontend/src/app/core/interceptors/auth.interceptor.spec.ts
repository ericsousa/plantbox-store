import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_URL } from '../config/api';
import { AuthService } from '../services/auth/auth.service';
import { authInterceptor } from './auth.interceptor';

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

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: AuthService;
  let storage: Storage;

  beforeEach(() => {
    storage = criarStorageMemoria();
    storage.setItem('plantbox_token', 'token-teste');
    storage.setItem(
      'plantbox_usuario',
      JSON.stringify({ id: 1, nome: 'Ana', email: 'ana@teste.com', isAdmin: false }),
    );
    vi.stubGlobal('localStorage', storage);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: RotaDummy }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  it('envia Bearer apenas para requisições da API da PlantBox', () => {
    http.get(`${API_URL}/pedidos/meus`).subscribe();
    const reqApi = httpMock.expectOne(`${API_URL}/pedidos/meus`);
    expect(reqApi.request.headers.get('Authorization')).toBe('Bearer token-teste');
    reqApi.flush([]);

    http.get('https://outro-dominio.example.com/api/pedidos').subscribe();
    const reqExterno = httpMock.expectOne('https://outro-dominio.example.com/api/pedidos');
    expect(reqExterno.request.headers.has('Authorization')).toBe(false);
    reqExterno.flush([]);

    const apiOrigin = new URL(API_URL).origin;
    http.get(`${apiOrigin}/api-falso/dados`).subscribe();
    const reqPrefixoFalso = httpMock.expectOne(`${apiOrigin}/api-falso/dados`);
    expect(reqPrefixoFalso.request.headers.has('Authorization')).toBe(false);
    reqPrefixoFalso.flush([]);
  });

  it('não envia token nem chama sair() quando /auth/login devolve 401', () => {
    let statusRecebido = 0;
    http.post(`${API_URL}/auth/login`, { email: 'a@b.com', senha: 'x' }).subscribe({
      error: (err) => {
        statusRecebido = err.status;
      },
    });

    const req = httpMock.expectOne(`${API_URL}/auth/login`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ erro: 'E-mail ou senha incorretos' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusRecebido).toBe(401);
    expect(auth.logado()).toBe(true);
  });

  it('limpa a sessão quando uma rota protegida devolve 401', () => {
    let statusRecebido = 0;
    http.get(`${API_URL}/pedidos/meus`).subscribe({
      error: (err) => {
        statusRecebido = err.status;
      },
    });

    const req = httpMock.expectOne(`${API_URL}/pedidos/meus`);
    req.flush({ erro: 'Sessão expirada' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusRecebido).toBe(401);
    expect(auth.logado()).toBe(false);
    expect(auth.token()).toBeNull();
    expect(auth.usuario()).toBeNull();
  });
});
