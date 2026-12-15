// Confere os contratos HTTP para listar contas, alterar perfis e excluir usuários, incluindo a propagação de erros.

import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config/api';
import { UsuarioAdmin, UsuarioAdminService } from './usuario-admin.service';

describe('UsuarioAdminService', () => {
  let service: UsuarioAdminService;
  let httpMock: HttpTestingController;
  const baseUrl = `${API_URL}/usuarios`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(UsuarioAdminService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('busca GET /api/usuarios e retorna a lista de usuários cadastrados', () => {
    const usuarios: UsuarioAdmin[] = [
      { id: 1, nome: 'Admin', email: 'admin@plantbox.com', role: 'admin' },
      { id: 2, nome: 'Maria', email: 'maria@plantbox.com', role: 'cliente' },
    ];

    let resultado: UsuarioAdmin[] | undefined;
    service.listar().subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(usuarios);

    expect(resultado).toEqual(usuarios);
  });

  it('envia PATCH /api/usuarios/:id/role com { role: "admin" } ao promover cliente', () => {
    const promovido: UsuarioAdmin = {
      id: 2,
      nome: 'Maria',
      email: 'maria@plantbox.com',
      role: 'admin',
    };

    let resultado: UsuarioAdmin | undefined;
    service.promoverParaAdmin(2).subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(`${baseUrl}/2/role`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ role: 'admin' });
    req.flush(promovido);

    expect(resultado).toEqual(promovido);
  });

  it('envia PATCH /api/usuarios/:id/role com { role: "cliente" } ao rebaixar administrador', () => {
    const rebaixado: UsuarioAdmin = {
      id: 3,
      nome: 'Carlos',
      email: 'carlos@plantbox.com',
      role: 'cliente',
    };

    let resultado: UsuarioAdmin | undefined;
    service.rebaixarParaCliente(3).subscribe((res) => {
      resultado = res;
    });

    const req = httpMock.expectOne(`${baseUrl}/3/role`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ role: 'cliente' });
    req.flush(rebaixado);

    expect(resultado).toEqual(rebaixado);
  });

  it('envia DELETE /api/usuarios/:id ao excluir um usuário', () => {
    let concluiu = false;
    service.excluir(4).subscribe(() => {
      concluiu = true;
    });

    const req = httpMock.expectOne(`${baseUrl}/4`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(concluiu).toBe(true);
  });

  it('propaga erros HTTP sem engolir', () => {
    let erroCapturado: HttpErrorResponse | undefined;
    service.alterarPapel(99, 'admin').subscribe({
      error: (err) => {
        erroCapturado = err;
      },
    });

    httpMock
      .expectOne(`${baseUrl}/99/role`)
      .flush({ erro: 'Usuário não encontrado.' }, { status: 404, statusText: 'Not Found' });

    expect(erroCapturado?.status).toBe(404);
  });
});
