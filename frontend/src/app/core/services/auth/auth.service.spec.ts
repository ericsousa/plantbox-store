// Testa a restauração e a persistência da sessão, o login, o cadastro e a perda do acesso administrativo.

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { API_URL } from '../../config/api';
import { AuthService } from './auth.service';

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

describe('AuthService', () => {
  let storage: Storage;

  /** Usa um backend HTTP de teste para controlar a resposta da API e um Router com rotas mínimas para validar a navegação. */
  function configurar(): { service: AuthService; httpMock: HttpTestingController; router: Router } {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: RotaDummy },
          { path: 'produtos', component: RotaDummy },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    return {
      service: TestBed.inject(AuthService),
      httpMock: TestBed.inject(HttpTestingController),
      router: TestBed.inject(Router),
    };
  }

  beforeEach(() => {
    storage = criarStorageMemoria();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('descarta sessão antiga incompatível sem campo isAdmin booleano', () => {
    storage.setItem('plantbox_token', 'token-antigo');
    storage.setItem(
      'plantbox_usuario',
      JSON.stringify({ id: 1, nome: 'Admin', email: 'a@b.com', admin: true }),
    );

    const { service } = configurar();
    expect(service.logado()).toBe(false);
    expect(service.ehAdmin()).toBe(false);
    expect(storage.getItem('plantbox_token')).toBeNull();
    expect(storage.getItem('plantbox_usuario')).toBeNull();
  });

  it('descarta sessão com JSON inválido no localStorage', () => {
    storage.setItem('plantbox_token', 'token-invalido');
    storage.setItem('plantbox_usuario', '{json-quebrado');

    const { service } = configurar();
    expect(service.logado()).toBe(false);
    expect(service.token()).toBeNull();
    expect(storage.getItem('plantbox_token')).toBeNull();
  });

  it('realiza login via POST /api/auth/login e salva token e usuário', () => {
    const { service, httpMock } = configurar();
    const resposta = {
      token: 'jwt-login',
      usuario: { id: 3, nome: 'Eric', email: 'eric@plantbox.com', isAdmin: false },
    };

    service.login('eric@plantbox.com', '123456').subscribe();

    const req = httpMock.expectOne(`${API_URL}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'eric@plantbox.com', senha: '123456' });
    req.flush(resposta);

    expect(service.logado()).toBe(true);
    expect(service.ehAdmin()).toBe(false);
    expect(service.token()).toBe('jwt-login');
    expect(service.usuario()).toEqual(resposta.usuario);
    expect(storage.getItem('plantbox_token')).toBe('jwt-login');
    httpMock.verify();
  });

  it('realiza cadastro via POST /api/auth/cadastro e autentica automaticamente', () => {
    const { service, httpMock } = configurar();
    const resposta = {
      token: 'jwt-cadastro',
      usuario: { id: 4, nome: 'Carol', email: 'carol@plantbox.com', isAdmin: false },
    };

    service.cadastrar('Carol', 'carol@plantbox.com', 'senha123').subscribe();

    const req = httpMock.expectOne(`${API_URL}/auth/cadastro`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nome: 'Carol',
      email: 'carol@plantbox.com',
      senha: 'senha123',
    });
    req.flush(resposta);

    expect(service.logado()).toBe(true);
    expect(service.usuario()?.nome).toBe('Carol');
    httpMock.verify();
  });

  it('reconhece admin armazenado e navega em sair() diferenciando expiração', () => {
    storage.setItem('plantbox_token', 'token-admin');
    storage.setItem(
      'plantbox_usuario',
      JSON.stringify({ id: 1, nome: 'Admin', email: 'a@b.com', isAdmin: true }),
    );

    const { service, router } = configurar();
    const spyNavigate = vi.spyOn(router, 'navigate');

    expect(service.logado()).toBe(true);
    expect(service.ehAdmin()).toBe(true);

    service.sair();
    expect(service.logado()).toBe(false);
    expect(service.ehAdmin()).toBe(false);
    expect(storage.getItem('plantbox_token')).toBeNull();
    expect(storage.getItem('plantbox_usuario')).toBeNull();
    expect(spyNavigate).toHaveBeenCalledWith(['/login'], { queryParams: {} });

    service.sair(true);
    expect(spyNavigate).toHaveBeenCalledWith(['/login'], { queryParams: { expirada: 1 } });
  });

  it('revoga acesso admin localmente, atualiza localStorage e redireciona para /produtos', () => {
    storage.setItem('plantbox_token', 'token-admin');
    storage.setItem(
      'plantbox_usuario',
      JSON.stringify({ id: 2, nome: 'Carlos', email: 'carlos@plantbox.com', isAdmin: true }),
    );

    const { service, router } = configurar();
    const spyNavigate = vi.spyOn(router, 'navigate');

    expect(service.logado()).toBe(true);
    expect(service.ehAdmin()).toBe(true);

    service.revogarAcessoAdmin();

    expect(service.logado()).toBe(true);
    expect(service.token()).toBe('token-admin');
    expect(service.ehAdmin()).toBe(false);
    expect(service.usuario()).toEqual({
      id: 2,
      nome: 'Carlos',
      email: 'carlos@plantbox.com',
      isAdmin: false,
    });
    expect(JSON.parse(storage.getItem('plantbox_usuario') ?? '{}')).toEqual({
      id: 2,
      nome: 'Carlos',
      email: 'carlos@plantbox.com',
      isAdmin: false,
    });
    expect(spyNavigate).toHaveBeenCalledWith(['/produtos']);

    // Segunda chamada com usuário já rebaixado não deve redirecionar de novo
    spyNavigate.mockClear();
    service.revogarAcessoAdmin();
    expect(spyNavigate).not.toHaveBeenCalled();
  });
});
