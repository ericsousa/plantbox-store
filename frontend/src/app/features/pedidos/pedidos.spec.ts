// Testa a apresentação do histórico, os estados de consulta, a confirmação pós-compra e a troca da conta ativa.

import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { routes } from '../../app.routes';
import { API_URL } from '../../core/config/api';
import { autenticadoGuard } from '../../core/guards/auth.guard';
import { AuthService, Usuario } from '../../core/services/auth/auth.service';
import { Pedidos } from './pedidos';
import { PedidoHistorico } from './services/pedido.service';

// Substitui espaços não separáveis usados pelo CurrencyPipe em pt-BR para facilitar comparações
function normalizarEspacos(texto: string | null): string {
  return (texto ?? '').replace(/\u00a0/g, ' ');
}

describe('Pedidos', () => {
  let fixture: ComponentFixture<Pedidos>;
  let component: Pedidos;
  let httpMock: HttpTestingController;
  let usuario: ReturnType<typeof signal<Usuario | null>>;
  const meusPedidosUrl = `${API_URL}/pedidos/meus`;

  const pedidosExemplo: PedidoHistorico[] = [
    {
      id: 12,
      total: 109.8,
      status: 'FINALIZADO',
      criadoEm: '2026-04-19T14:30:00.000Z',
      itens: [
        {
          produtoId: 1,
          nome: 'Samambaia',
          imagemUrl: 'https://placehold.co/300x200?text=Samambaia',
          quantidade: 2,
          precoUnitario: 29.9,
        },
        {
          produtoId: 2,
          nome: 'Jiboia',
          imagemUrl: '',
          quantidade: 1,
          precoUnitario: 50,
        },
      ],
    },
  ];

  beforeEach(async () => {
    usuario = signal<Usuario | null>({
      id: 1,
      nome: 'Maria',
      email: 'maria@plantbox.com',
      isAdmin: false,
    });

    await TestBed.configureTestingModule({
      imports: [Pedidos],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            usuario: usuario.asReadonly(),
            logado: signal(true).asReadonly(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Pedidos);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('exibe carregamento e depois lista pedidos com status formatado, itens e valores em reais', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Carregando seus pedidos...');

    const req = httpMock.expectOne(meusPedidosUrl);
    expect(req.request.method).toBe('GET');
    req.flush(pedidosExemplo);
    fixture.detectChanges();

    const texto = normalizarEspacos(fixture.nativeElement.textContent);
    expect(texto).toContain('Pedido #12');
    expect(texto).toContain('Finalizado');
    expect(texto).toContain('Samambaia');
    expect(texto).toContain('2 × R$ 29,90');
    expect(texto).toContain('59,80');
    expect(texto).toContain('Jiboia');
    expect(texto).toContain('1 × R$ 50,00');
    expect(texto).toContain('50,00');
    expect(texto).toContain('109,80');
  });

  it('exibe rótulos amigáveis para todos os status (PENDENTE, ENVIADO, ENTREGUE, CANCELADO e FINALIZADO)', () => {
    fixture.detectChanges();

    const pedidosStatus: PedidoHistorico[] = [
      { id: 1, total: 10, status: 'PENDENTE', criadoEm: '2026-04-19T14:30:00.000Z', itens: [] },
      { id: 2, total: 20, status: 'ENVIADO', criadoEm: '2026-04-19T14:30:00.000Z', itens: [] },
      { id: 3, total: 30, status: 'ENTREGUE', criadoEm: '2026-04-19T14:30:00.000Z', itens: [] },
      { id: 4, total: 40, status: 'CANCELADO', criadoEm: '2026-04-19T14:30:00.000Z', itens: [] },
      { id: 5, total: 50, status: 'FINALIZADO', criadoEm: '2026-04-19T14:30:00.000Z', itens: [] },
    ];

    httpMock.expectOne(meusPedidosUrl).flush(pedidosStatus);
    fixture.detectChanges();

    const pills = Array.from(
      fixture.nativeElement.querySelectorAll('.pill') as NodeListOf<HTMLElement>,
    );
    expect(pills.map((p) => p.textContent?.trim())).toEqual([
      'Pendente',
      'Enviado',
      'Entregue',
      'Cancelado',
      'Finalizado',
    ]);
    expect(pills.map((p) => p.getAttribute('data-status'))).toEqual([
      'PENDENTE',
      'ENVIADO',
      'ENTREGUE',
      'CANCELADO',
      'FINALIZADO',
    ]);
  });

  it('exibe estado vazio com link para /produtos quando não há pedidos', () => {
    fixture.detectChanges();
    httpMock.expectOne(meusPedidosUrl).flush([]);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Você ainda não fez pedidos.');
    const link = fixture.nativeElement.querySelector('a[href="/produtos"]');
    expect(link).toBeTruthy();
  });

  it('exibe erro diferenciado do estado vazio e recarrega ao clicar em Tentar novamente', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(meusPedidosUrl)
      .flush({ erro: 'Falha ao consultar pedidos' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Falha ao consultar pedidos');
    expect(texto).not.toContain('Você ainda não fez pedidos.');

    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.textContent).toContain('Tentar novamente');
    botao.click();
    fixture.detectChanges();

    expect(component.carregando()).toBe(true);
    httpMock.expectOne(meusPedidosUrl).flush(pedidosExemplo);
    fixture.detectChanges();

    expect(component.pedidos().length).toBe(1);
    expect(component.erro()).toBe('');
  });

  it('limpa pedidos anteriores e recarrega ao trocar de usuário logado ou deslogar', () => {
    fixture.detectChanges();
    httpMock.expectOne(meusPedidosUrl).flush(pedidosExemplo);
    fixture.detectChanges();
    expect(component.pedidos().length).toBe(1);

    // Troca para outro usuário: nunca deve manter pedidos da conta anterior
    usuario.set({
      id: 2,
      nome: 'João',
      email: 'joao@plantbox.com',
      isAdmin: false,
    });
    fixture.detectChanges();

    expect(component.pedidos()).toEqual([]);
    const reqNovoUsuario = httpMock.expectOne(meusPedidosUrl);
    reqNovoUsuario.flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Você ainda não fez pedidos.');
    expect(fixture.nativeElement.textContent).not.toContain('Samambaia');

    // Deslogar também garante lista limpa sem disparar requisição
    usuario.set(null);
    fixture.detectChanges();
    expect(component.pedidos()).toEqual([]);
    httpMock.expectNone(meusPedidosUrl);
  });

  it('preserva o banner de pedido recém-criado na primeira carga e só limpa ao trocar de usuário', () => {
    // Descarta a instância criada no beforeEach para isolar este cenário
    fixture.destroy();

    const estadoOriginal = window.history.state;
    window.history.replaceState({ pedidoCriadoId: 15 }, '');

    try {
      const novaFixture = TestBed.createComponent(Pedidos);
      const novoComp = novaFixture.componentInstance;

      // Mesmo que os effects rodem antes do ngOnInit, o banner inicial não pode ser apagado
      TestBed.tick();
      novaFixture.detectChanges();

      expect(novoComp.pedidoCriadoId()).toBe(15);
      expect(novaFixture.nativeElement.textContent).toContain('Pedido #15 realizado com sucesso!');

      const req = httpMock.expectOne(meusPedidosUrl);
      req.flush(pedidosExemplo);
      novaFixture.detectChanges();

      expect(novoComp.pedidoCriadoId()).toBe(15);

      // Ao trocar de conta, o banner do usuário anterior deve sumir
      usuario.set({
        id: 2,
        nome: 'João',
        email: 'joao@plantbox.com',
        isAdmin: false,
      });
      novaFixture.detectChanges();

      expect(novoComp.pedidoCriadoId()).toBeNull();
      httpMock.expectOne(meusPedidosUrl).flush([]);
      novaFixture.destroy();
    } finally {
      window.history.replaceState(estadoOriginal, '');
    }
  });
});

describe('Rota /pedidos e autenticadoGuard', () => {
  it('registra /pedidos antes do curinga ** com autenticadoGuard', () => {
    const idxPedidos = routes.findIndex((r) => r.path === 'pedidos');
    const idxWildcard = routes.findIndex((r) => r.path === '**');

    expect(idxPedidos).toBeGreaterThan(-1);
    expect(idxPedidos).toBeLessThan(idxWildcard);
    expect(routes[idxPedidos].canActivate).toContain(autenticadoGuard);
  });

  it('redireciona visitante para /login e libera usuário autenticado', () => {
    const logado = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: { logado },
        },
      ],
    });

    const router = TestBed.inject(Router);
    const executarGuard = () =>
      TestBed.runInInjectionContext(() =>
        autenticadoGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      );

    const resVisitante = executarGuard();
    expect(router.serializeUrl(resVisitante as UrlTree)).toBe('/login');

    logado.set(true);
    expect(executarGuard()).toBe(true);
  });
});
