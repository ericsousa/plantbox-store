// Testa os dois formulários, o feedback de autenticação e as rotas escolhidas após login ou cadastro.

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../../core/services/auth/auth.service';
import { Login } from './login';

interface AuthStub {
  login: ReturnType<typeof vi.fn>;
  cadastrar: ReturnType<typeof vi.fn>;
}

const respostaAuthExemplo = {
  token: 'token-valido',
  usuario: {
    id: 1,
    nome: 'Ana Silva',
    email: 'ana@plantbox.com',
    isAdmin: false,
  },
};

function criarFormMock(invalido = false): NgForm {
  return { invalid: invalido } as NgForm;
}

describe('Login', () => {
  let authStub: AuthStub;
  let router: Router;

  async function criarComponente(
    queryParams: Record<string, string> = {},
  ): Promise<{ fixture: ComponentFixture<Login>; component: Login }> {
    authStub = {
      login: vi.fn(),
      cadastrar: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authStub },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(queryParams) },
          },
        },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, component };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('cria o componente e realiza entrada com sucesso redirecionando para /produtos', async () => {
    const { component } = await criarComponente();
    authStub.login.mockReturnValue(of(respostaAuthExemplo));
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.dadosLogin = { email: '  ana@plantbox.com  ', senha: 'segredo123' };
    component.entrar(criarFormMock(false));

    expect(authStub.login).toHaveBeenCalledWith('ana@plantbox.com', 'segredo123');
    expect(navigateSpy).toHaveBeenCalledWith(['/produtos']);
  });

  it('exibe erro amigável quando o login falha e libera o formulário para nova tentativa', async () => {
    const { fixture, component } = await criarComponente();
    authStub.login.mockReturnValue(
      throwError(() => ({ error: { erro: 'E-mail ou senha inválidos.' } })),
    );

    component.dadosLogin = { email: 'ana@plantbox.com', senha: 'errada' };
    component.entrar(criarFormMock(false));
    fixture.detectChanges();

    expect(component.enviando()).toBeNull();
    expect(component.erroLogin()).toBe('E-mail ou senha inválidos.');
    expect(fixture.nativeElement.textContent).toContain('E-mail ou senha inválidos.');
  });

  it('realiza cadastro com sucesso e redireciona para /produtos', async () => {
    const { component } = await criarComponente();
    authStub.cadastrar.mockReturnValue(of(respostaAuthExemplo));
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.dadosCadastro = {
      nome: '  Ana Silva  ',
      email: '  ana@plantbox.com  ',
      senha: 'segredo123',
    };
    component.cadastrar(criarFormMock(false));

    expect(authStub.cadastrar).toHaveBeenCalledWith('Ana Silva', 'ana@plantbox.com', 'segredo123');
    expect(navigateSpy).toHaveBeenCalledWith(['/produtos']);
  });

  it('exibe aviso de sessão expirada quando a rota contém ?expirada=1', async () => {
    const { fixture, component } = await criarComponente({ expirada: '1' });

    expect(component.sessaoExpirada).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Sua sessão expirou. Entre novamente para continuar.',
    );
  });

  it('redireciona para /carrinho após login e cadastro quando a rota contém ?retorno=carrinho', async () => {
    const { fixture, component } = await criarComponente({ retorno: 'carrinho' });
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(component.voltarAoCarrinho).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('revisar o carrinho e finalizar o pedido');

    // Testa redirecionamento pelo fluxo de login
    authStub.login.mockReturnValue(of(respostaAuthExemplo));
    component.dadosLogin = { email: 'ana@plantbox.com', senha: 'segredo123' };
    component.entrar(criarFormMock(false));
    expect(navigateSpy).toHaveBeenCalledWith(['/carrinho']);

    // Testa redirecionamento pelo fluxo de cadastro
    component.enviando.set(null);
    navigateSpy.mockClear();
    authStub.cadastrar.mockReturnValue(of(respostaAuthExemplo));
    component.dadosCadastro = {
      nome: 'Ana Silva',
      email: 'ana@plantbox.com',
      senha: 'segredo123',
    };
    component.cadastrar(criarFormMock(false));
    expect(navigateSpy).toHaveBeenCalledWith(['/carrinho']);
  });

  it('impede cadastro quando nome ou senha contêm apenas espaços', async () => {
    const { fixture, component } = await criarComponente();

    // Nome só com espaços
    component.dadosCadastro = {
      nome: '   ',
      email: 'ana@plantbox.com',
      senha: 'segredo123',
    };
    component.cadastrar(criarFormMock(false));
    fixture.detectChanges();

    expect(authStub.cadastrar).not.toHaveBeenCalled();
    expect(component.erroCadastro()).toContain('não podem ter apenas espaços');

    // Senha só com espaços
    component.erroCadastro.set('');
    component.dadosCadastro = {
      nome: 'Ana Silva',
      email: 'ana@plantbox.com',
      senha: '      ',
    };
    component.cadastrar(criarFormMock(false));
    fixture.detectChanges();

    expect(authStub.cadastrar).not.toHaveBeenCalled();
    expect(component.erroCadastro()).toContain('não podem ter apenas espaços');
    expect(fixture.nativeElement.textContent).toContain('não podem ter apenas espaços');
  });

  it('bloqueia envios concorrentes entre login e cadastro enquanto há requisição pendente', async () => {
    const { fixture, component } = await criarComponente();
    // O teste controla quando o login responde para verificar o bloqueio de um segundo envio enquanto o primeiro está pendente.
    const loginPendente$ = new Subject<typeof respostaAuthExemplo>();
    authStub.login.mockReturnValue(loginPendente$.asObservable());
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.dadosLogin = { email: 'ana@plantbox.com', senha: 'segredo123' };
    component.dadosCadastro = {
      nome: 'Ana Silva',
      email: 'ana@plantbox.com',
      senha: 'segredo123',
    };

    component.entrar(criarFormMock(false));
    fixture.detectChanges();

    expect(component.enviando()).toBe('login');

    // Ambos os botões de envio devem ficar desabilitados enquanto uma requisição está ativa
    const botoes = Array.from(
      fixture.nativeElement.querySelectorAll('button[type="submit"]'),
    ) as HTMLButtonElement[];
    expect(botoes.length).toBe(2);
    expect(botoes.every((b) => b.disabled)).toBe(true);

    // Nova chamada de entrar() ou cadastrar() é ignorada
    component.entrar(criarFormMock(false));
    component.cadastrar(criarFormMock(false));
    expect(authStub.login).toHaveBeenCalledTimes(1);
    expect(authStub.cadastrar).not.toHaveBeenCalled();

    loginPendente$.next(respostaAuthExemplo);
    loginPendente$.complete();
    expect(navigateSpy).toHaveBeenCalledWith(['/produtos']);
  });
});
