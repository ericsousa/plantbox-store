import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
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

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: RotaDummy }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const service = TestBed.inject(AuthService);
    expect(service.logado()).toBe(false);
    expect(service.ehAdmin()).toBe(false);
    expect(storage.getItem('plantbox_token')).toBeNull();
    expect(storage.getItem('plantbox_usuario')).toBeNull();
  });

  it('reconhece admin válido armazenado no localStorage e limpa tudo em sair()', () => {
    storage.setItem('plantbox_token', 'token-admin');
    storage.setItem(
      'plantbox_usuario',
      JSON.stringify({ id: 1, nome: 'Admin', email: 'a@b.com', isAdmin: true }),
    );

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: RotaDummy }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const service = TestBed.inject(AuthService);
    expect(service.logado()).toBe(true);
    expect(service.ehAdmin()).toBe(true);

    service.sair();
    expect(service.logado()).toBe(false);
    expect(service.ehAdmin()).toBe(false);
    expect(storage.getItem('plantbox_token')).toBeNull();
    expect(storage.getItem('plantbox_usuario')).toBeNull();
  });
});
