// Testa o envio do token, as exceções para URLs públicas ou externas e a reação a falhas de sessão e permissão.

import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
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
  let router: Router;
  let storage: Storage;

  /** Monta o interceptor com o AuthService real e um controlador HTTP que permite responder manualmente a cada chamada. */
  function configurar(comSessao = true, isAdmin = false): void {
    storage = criarStorageMemoria();
    if (comSessao) {
      storage.setItem('plantbox_token', 'token-teste');
      storage.setItem(
        'plantbox_usuario',
        JSON.stringify({ id: 1, nome: 'Ana', email: 'ana@teste.com', isAdmin }),
      );
    }
    vi.stubGlobal('localStorage', storage);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: RotaDummy },
          { path: 'produtos', component: RotaDummy },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  }

  beforeEach(() => {
    configurar(true);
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

  it('não envia token nem chama sair() quando rotas públicas de auth devolvem 401', () => {
    const spySair = vi.spyOn(auth, 'sair');
    let statusLogin = 0;

    http.post(`${API_URL}/auth/login`, { email: 'a@b.com', senha: 'x' }).subscribe({
      error: (err) => {
        statusLogin = err.status;
      },
    });
    const reqLogin = httpMock.expectOne(`${API_URL}/auth/login`);
    expect(reqLogin.request.headers.has('Authorization')).toBe(false);
    reqLogin.flush(
      { erro: 'E-mail ou senha incorretos' },
      { status: 401, statusText: 'Unauthorized' },
    );

    http.post(`${API_URL}/auth/cadastro`, { nome: 'Ana', email: 'a@b.com', senha: 'x' }).subscribe({
      error: () => {
        // Erro esperado no teste.
      },
    });
    const reqCadastro = httpMock.expectOne(`${API_URL}/auth/cadastro`);
    expect(reqCadastro.request.headers.has('Authorization')).toBe(false);
    reqCadastro.flush({ erro: 'Não autorizado' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusLogin).toBe(401);
    expect(spySair).not.toHaveBeenCalled();
    expect(auth.logado()).toBe(true);
  });

  it('chama auth.sair(true) com expirada=1 quando o token ativo é recusado com 401', () => {
    const spySair = vi.spyOn(auth, 'sair');
    const spyNavigate = vi.spyOn(router, 'navigate');
    let statusRecebido = 0;

    http.get(`${API_URL}/pedidos/meus`).subscribe({
      error: (err) => {
        statusRecebido = err.status;
      },
    });

    const req = httpMock.expectOne(`${API_URL}/pedidos/meus`);
    req.flush({ erro: 'Sessão expirada' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusRecebido).toBe(401);
    expect(spySair).toHaveBeenCalledWith(true);
    expect(spyNavigate).toHaveBeenCalledWith(['/login'], { queryParams: { expirada: 1 } });
    expect(auth.logado()).toBe(false);
    expect(auth.token()).toBeNull();
    expect(auth.usuario()).toBeNull();
  });

  it('não chama auth.sair() nem revogarAcessoAdmin() em 403 de cliente comum ou 500', () => {
    const spySair = vi.spyOn(auth, 'sair');
    const spyRevogar = vi.spyOn(auth, 'revogarAcessoAdmin');

    http.get(`${API_URL}/pedidos`).subscribe({ error: () => {} });
    const req403 = httpMock.expectOne(`${API_URL}/pedidos`);
    req403.flush({ erro: 'Acesso negado' }, { status: 403, statusText: 'Forbidden' });

    http.get(`${API_URL}/produtos`).subscribe({ error: () => {} });
    const req500 = httpMock.expectOne(`${API_URL}/produtos`);
    req500.flush({ erro: 'Erro interno' }, { status: 500, statusText: 'Server Error' });

    expect(spySair).not.toHaveBeenCalled();
    expect(spyRevogar).not.toHaveBeenCalled();
    expect(auth.logado()).toBe(true);
  });

  it('revoga acesso admin e redireciona para /produtos quando sessão admin recebe 403', () => {
    configurar(true, true);
    const spySair = vi.spyOn(auth, 'sair');
    const spyRevogar = vi.spyOn(auth, 'revogarAcessoAdmin');
    const spyNavigate = vi.spyOn(router, 'navigate');

    http.get(`${API_URL}/usuarios`).subscribe({ error: () => {} });
    const req1 = httpMock.expectOne(`${API_URL}/usuarios`);
    http.get(`${API_URL}/pedidos`).subscribe({ error: () => {} });
    const req2 = httpMock.expectOne(`${API_URL}/pedidos`);

    req1.flush(
      { erro: 'Acesso permitido só para administradores' },
      { status: 403, statusText: 'Forbidden' },
    );
    req2.flush(
      { erro: 'Acesso permitido só para administradores' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(spySair).not.toHaveBeenCalled();
    expect(spyRevogar).toHaveBeenCalledTimes(1);
    expect(spyNavigate).toHaveBeenCalledWith(['/produtos']);
    expect(auth.logado()).toBe(true);
    expect(auth.ehAdmin()).toBe(false);
    expect(JSON.parse(storage.getItem('plantbox_usuario') ?? '{}').isAdmin).toBe(false);
  });

  it('não chama auth.sair(true) quando visitante recebe 401 sem token ativo', () => {
    configurar(false);
    const spySair = vi.spyOn(auth, 'sair');

    http.get(`${API_URL}/pedidos/meus`).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${API_URL}/pedidos/meus`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ erro: 'Token ausente' }, { status: 401, statusText: 'Unauthorized' });

    expect(spySair).not.toHaveBeenCalled();
  });

  // A resposta é entregue depois da saída para verificar se um erro antigo é ignorado pelo controle de sessão.
  it('não chama auth.sair(true) se o usuário já saiu antes da resposta 401 chegar', () => {
    const spySair = vi.spyOn(auth, 'sair');

    http.get(`${API_URL}/pedidos/meus`).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${API_URL}/pedidos/meus`);

    // Usuário encerra a sessão manualmente antes da resposta 401 retornar.
    auth.sair();
    spySair.mockClear();

    req.flush({ erro: 'Sessão expirada' }, { status: 401, statusText: 'Unauthorized' });

    expect(spySair).not.toHaveBeenCalled();
  });
});
