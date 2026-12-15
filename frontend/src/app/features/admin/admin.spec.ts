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
import { adminGuard } from '../../core/guards/auth.guard';
import { AuthService } from '../../core/services/auth/auth.service';
import { Produto } from '../../model/produto';
import { Admin } from './admin';

describe('Admin', () => {
  let fixture: ComponentFixture<Admin>;
  let component: Admin;
  let httpMock: HttpTestingController;
  const baseUrl = `${API_URL}/produtos`;

  const produtosExemplo: Produto[] = [
    {
      id: 1,
      nome: 'Samambaia',
      preco: 29.9,
      imagemUrl: 'https://placehold.co/300x200?text=Samambaia',
      estoque: 12,
    },
    {
      id: 2,
      nome: 'Cacto',
      preco: 15,
      imagemUrl: '',
      estoque: 0,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Admin],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Admin);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('mostra carregamento, depois lista produtos com preço em reais e estoque', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Carregando produtos...');

    const req = httpMock.expectOne(baseUrl);
    req.flush(produtosExemplo);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Samambaia');
    expect(texto).toContain('29,90');
    expect(texto).toContain('12');
    expect(texto).toContain('Cacto');
  });

  it('mostra estado vazio quando a API devolve lista sem itens', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Nenhum produto cadastrado.');
  });

  it('mostra erro diferente de estado vazio quando falha ao carregar', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(baseUrl)
      .flush({ erro: 'Servidor indisponível' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Servidor indisponível');
    expect(texto).not.toContain('Nenhum produto cadastrado.');
  });

  it('valida nome, limite de 150 caracteres, preço com até 2 casas decimais e estoque inteiro antes do HTTP', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush([]);

    component.form = { nome: '   ', preco: 10, imagemUrl: '', estoque: 5 };
    component.salvar();
    expect(component.erroFormulario()).toContain('nome');

    component.form = { nome: 'A'.repeat(151), preco: 10, imagemUrl: '', estoque: 5 };
    component.salvar();
    expect(component.erroFormulario()).toContain('150');

    component.form = { nome: 'Planta', preco: -1, imagemUrl: '', estoque: 5 };
    component.salvar();
    expect(component.erroFormulario()).toContain('preço');

    component.form = { nome: 'Planta', preco: 10.123, imagemUrl: '', estoque: 5 };
    component.salvar();
    expect(component.erroFormulario()).toContain('2 casas decimais');

    component.form = { nome: 'Planta', preco: 10, imagemUrl: '', estoque: 1.5 };
    component.salvar();
    expect(component.erroFormulario()).toContain('inteiro');

    component.form = { nome: 'Planta', preco: 10, imagemUrl: '', estoque: -2 };
    component.salvar();
    expect(component.erroFormulario()).toContain('inteiro');

    httpMock.expectNone(baseUrl);
  });

  it('cria produto com payload limpo e bloqueia envio repetido', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush([]);

    component.form = {
      nome: '  Espada de São Jorge  ',
      preco: 49.9,
      imagemUrl: '  https://img/espada.jpg  ',
      estoque: 7,
    };

    component.salvar();
    // Segunda chamada enquanto a primeira está pendente deve ser ignorada
    component.salvar();

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nome: 'Espada de São Jorge',
      preco: 49.9,
      imagemUrl: 'https://img/espada.jpg',
      estoque: 7,
    });

    req.flush(
      {
        id: 3,
        nome: 'Espada de São Jorge',
        preco: 49.9,
        imagemUrl: 'https://img/espada.jpg',
        estoque: 7,
      },
      { status: 201, statusText: 'Created' },
    );

    expect(component.produtos().length).toBe(1);
    expect(component.produtos()[0].nome).toBe('Espada de São Jorge');
    expect(component.salvando()).toBe(false);
    expect(component.mensagemSucesso()).toContain('cadastrado');
  });

  it('edita produto existente enviando estoqueEsperado e permite cancelar edição', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.iniciarEdicao(produtosExemplo[0]);
    expect(component.editandoId()).toBe(1);
    expect(component.form.nome).toBe('Samambaia');

    component.cancelarEdicao();
    expect(component.editandoId()).toBeNull();
    expect(component.form.nome).toBe('');

    // Inicia edição novamente: o estoque visto ao abrir (12) será enviado como estoqueEsperado
    component.iniciarEdicao(produtosExemplo[0]);
    component.form.preco = 34.5;
    component.form.estoque = 0;
    component.salvar();

    const req = httpMock.expectOne(`${baseUrl}/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      nome: 'Samambaia',
      preco: 34.5,
      imagemUrl: 'https://placehold.co/300x200?text=Samambaia',
      estoque: 0,
      estoqueEsperado: 12,
    });

    req.flush({
      id: 1,
      nome: 'Samambaia',
      preco: 34.5,
      imagemUrl: 'https://placehold.co/300x200?text=Samambaia',
      estoque: 0,
    });

    expect(component.editandoId()).toBeNull();
    expect(component.produtos()[0].preco).toBe(34.5);
    expect(component.produtos()[0].estoque).toBe(0);
  });

  it('trata conflito 409 ESTOQUE_ALTERADO na edição exibindo erro e recarregando a lista', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.iniciarEdicao(produtosExemplo[0]);
    component.form.estoque = 20;
    component.salvar();

    const reqPut = httpMock.expectOne(`${baseUrl}/1`);
    expect(reqPut.request.method).toBe('PUT');
    expect(reqPut.request.body.estoqueEsperado).toBe(12);

    reqPut.flush(
      {
        codigo: 'ESTOQUE_ALTERADO',
        erro: 'O estoque mudou durante a edição. Atualize os dados.',
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.salvando()).toBe(false);
    expect(component.editandoId()).toBeNull();
    expect(component.erroFormulario()).toContain('O estoque mudou durante a edição');
    expect(fixture.nativeElement.textContent).toContain('O estoque mudou durante a edição');

    // Conflito de estoque deve disparar nova leitura GET /api/produtos
    const reqRecarga = httpMock.expectOne(baseUrl);
    expect(reqRecarga.request.method).toBe('GET');
    reqRecarga.flush([{ ...produtosExemplo[0], estoque: 9 }, produtosExemplo[1]]);
    fixture.detectChanges();

    expect(component.produtos()[0].estoque).toBe(9);
  });

  it('exclui produto com confirmação inline (Confirmar exclusão) tratando resposta 204', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);
    fixture.detectChanges();

    // Clica no botão "Excluir" da segunda linha (Cacto, id 2)
    const linhas = fixture.nativeElement.querySelectorAll('tbody tr');
    const botaoExcluir = linhas[1].querySelector('button.perigo') as HTMLButtonElement;
    expect(botaoExcluir.textContent?.trim()).toBe('Excluir');
    botaoExcluir.click();
    fixture.detectChanges();

    expect(component.confirmandoExclusaoId()).toBe(2);
    const botaoConfirmar = linhas[1].querySelector('button.perigo') as HTMLButtonElement;
    expect(botaoConfirmar.textContent?.trim()).toBe('Confirmar exclusão');

    botaoConfirmar.click();

    const req = httpMock.expectOne(`${baseUrl}/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(component.produtos().map((p) => p.id)).toEqual([1]);
    expect(component.confirmandoExclusaoId()).toBeNull();
    expect(component.mensagemSucesso()).toContain('excluído');
  });

  it('mantém a linha e orienta zerar estoque quando DELETE retorna 409 para produto já vendido', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);
    fixture.detectChanges();

    component.pedirConfirmacaoExclusao(1);
    component.confirmarExclusao(produtosExemplo[0]);

    const req = httpMock.expectOne(`${baseUrl}/1`);
    req.flush(
      { erro: 'Este produto já foi vendido e não pode ser excluído. Zere o estoque.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.produtos().length).toBe(2);
    expect(component.erroAcao().toLowerCase()).toContain('zere o estoque');
    expect(fixture.nativeElement.textContent.toLowerCase()).toContain('zere o estoque');
    expect(component.confirmandoExclusaoId()).toBeNull();
  });
});

describe('Rota /admin e adminGuard', () => {
  it('registra /admin antes do curinga ** com adminGuard', () => {
    const idxAdmin = routes.findIndex((r) => r.path === 'admin');
    const idxWildcard = routes.findIndex((r) => r.path === '**');

    expect(idxAdmin).toBeGreaterThan(-1);
    expect(idxAdmin).toBeLessThan(idxWildcard);
    expect(routes[idxAdmin].canActivate).toContain(adminGuard);
  });

  it('redireciona visitante para /login, cliente para /produtos e libera admin', () => {
    const logado = signal(false);
    const ehAdmin = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: { logado, ehAdmin },
        },
      ],
    });

    const router = TestBed.inject(Router);
    const executarGuard = () =>
      TestBed.runInInjectionContext(() =>
        adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      );

    // Visitante (não logado) -> /login
    const resVisitante = executarGuard();
    expect(router.serializeUrl(resVisitante as UrlTree)).toBe('/login');

    // Cliente comum (logado, não admin) -> /produtos
    logado.set(true);
    ehAdmin.set(false);
    const resCliente = executarGuard();
    expect(router.serializeUrl(resCliente as UrlTree)).toBe('/produtos');

    // Administrador -> liberado
    ehAdmin.set(true);
    expect(executarGuard()).toBe(true);
  });
});
