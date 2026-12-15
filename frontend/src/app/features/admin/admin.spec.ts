// Testa os fluxos de produtos, pedidos e usuários do painel, incluindo confirmações, conflitos e respostas de acesso recusado.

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
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { API_URL } from '../../core/config/api';
import { adminGuard } from '../../core/guards/auth.guard';
import { AuthService, Usuario } from '../../core/services/auth/auth.service';
import { Produto } from '../../model/produto';
import { PedidoAdmin } from '../pedidos/services/pedido.service';
import { Admin } from './admin';
import { UsuarioAdmin } from './services/usuario-admin.service';

describe('Admin', () => {
  let fixture: ComponentFixture<Admin>;
  let component: Admin;
  let httpMock: HttpTestingController;
  let usuarioAtual: ReturnType<typeof signal<Usuario | null>>;
  let ehAdminAtual: ReturnType<typeof signal<boolean>>;
  let revogarAcessoAdminSpy: ReturnType<typeof vi.fn>;
  const baseUrl = `${API_URL}/produtos`;
  const pedidosUrl = `${API_URL}/pedidos`;
  const usuariosUrl = `${API_URL}/usuarios`;

  const pedidosAdminExemplo: PedidoAdmin[] = [
    {
      id: 101,
      total: 59.8,
      status: 'PENDENTE',
      criadoEm: '2026-04-20T15:00:00.000Z',
      cliente: { id: 2, nome: 'Maria Silva', email: 'maria@plantbox.com' },
      itens: [
        {
          produtoId: 1,
          nome: 'Samambaia',
          imagemUrl: '',
          quantidade: 2,
          precoUnitario: 29.9,
        },
      ],
    },
    {
      id: 102,
      total: 35,
      status: 'ENVIADO',
      criadoEm: '2026-04-19T10:30:00.000Z',
      cliente: { id: 3, nome: 'João Souza', email: 'joao@plantbox.com' },
      itens: [],
    },
    {
      id: 103,
      total: 42,
      status: 'FINALIZADO',
      criadoEm: '2026-04-18T09:00:00.000Z',
      cliente: { id: 4, nome: 'Ana Legado', email: 'ana@plantbox.com' },
      itens: [],
    },
  ];

  const usuariosAdminExemplo: UsuarioAdmin[] = [
    { id: 1, nome: 'Admin Chefe', email: 'admin@plantbox.com', role: 'admin' },
    { id: 2, nome: 'Maria Silva', email: 'maria@plantbox.com', role: 'cliente' },
    { id: 3, nome: 'Carlos Admin', email: 'carlos@plantbox.com', role: 'admin' },
  ];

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

  // A montagem usa serviços HTTP reais com respostas controladas pelo HttpTestingController.
  // Assim, cada cenário consegue inspecionar o caminho e o corpo da requisição antes de responder.
  beforeEach(async () => {
    usuarioAtual = signal<Usuario | null>({
      id: 1,
      nome: 'Admin Chefe',
      email: 'admin@plantbox.com',
      isAdmin: true,
    });
    ehAdminAtual = signal(true);
    revogarAcessoAdminSpy = vi.fn(() => {
      const atual = usuarioAtual();
      if (atual) {
        usuarioAtual.set({ ...atual, isAdmin: false });
      }
      ehAdminAtual.set(false);
    });

    await TestBed.configureTestingModule({
      imports: [Admin],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            usuario: usuarioAtual.asReadonly(),
            ehAdmin: ehAdminAtual.asReadonly(),
            logado: signal(true).asReadonly(),
            revogarAcessoAdmin: revogarAcessoAdminSpy,
          },
        },
      ],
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

  it('mantém visíveis produtos com estoque zero na aba Produtos do admin', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);
    fixture.detectChanges();

    const linhas = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(linhas.length).toBe(2);
    expect(linhas[1].textContent).toContain('Cacto');
    expect(linhas[1].textContent).toContain('0');
  });

  it('carrega aba Pedidos sob demanda, mostra dados do pedido e realiza transições PENDENTE -> ENVIADO -> ENTREGUE', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);
    fixture.detectChanges();

    // Clica na aba Pedidos
    const abas = fixture.nativeElement.querySelectorAll('button[role="tab"]') as NodeListOf<HTMLButtonElement>;
    abas[1].click();
    fixture.detectChanges();

    expect(component.abaAtiva()).toBe('pedidos');
    expect(fixture.nativeElement.textContent).toContain('Carregando pedidos...');

    const reqPedidos = httpMock.expectOne(pedidosUrl);
    expect(reqPedidos.request.method).toBe('GET');
    reqPedidos.flush(pedidosAdminExemplo);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('#101');
    expect(texto).toContain('Maria Silva');
    expect(texto).toContain('maria@plantbox.com');
    expect(texto).toContain('59,80');
    expect(texto).toContain('Pendente');
    expect(texto).toContain('Enviado');
    expect(texto).toContain('Finalizado');

    // Pedido FINALIZADO (legado) não deve ter botões de ação
    const linhas = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    expect(linhas[2].querySelectorAll('button').length).toBe(0);
    expect(linhas[2].textContent).toContain('Sem ações');

    // PENDENTE -> ENVIADO
    const btnEnviar = linhas[0].querySelector('button.acao-tabela') as HTMLButtonElement;
    expect(btnEnviar.textContent?.trim()).toBe('Enviar');
    btnEnviar.click();

    const reqEnviar = httpMock.expectOne(`${pedidosUrl}/101/status`);
    expect(reqEnviar.request.method).toBe('PATCH');
    expect(reqEnviar.request.body).toEqual({ status: 'ENVIADO' });
    reqEnviar.flush({ id: 101, status: 'ENVIADO' });
    fixture.detectChanges();

    expect(component.pedidos()[0].status).toBe('ENVIADO');
    expect(component.mensagemSucessoPedido()).toContain('#101');
    expect(component.mensagemSucessoPedido()).toContain('Enviado');

    // ENVIADO -> ENTREGUE
    const btnEntregar = linhas[0].querySelector('button.acao-tabela') as HTMLButtonElement;
    expect(btnEntregar.textContent?.trim()).toBe('Marcar entregue');
    btnEntregar.click();

    const reqEntregar = httpMock.expectOne(`${pedidosUrl}/101/status`);
    expect(reqEntregar.request.method).toBe('PATCH');
    expect(reqEntregar.request.body).toEqual({ status: 'ENTREGUE' });
    reqEntregar.flush({ id: 101, status: 'ENTREGUE' });
    fixture.detectChanges();

    expect(component.pedidos()[0].status).toBe('ENTREGUE');
    expect(linhas[0].querySelectorAll('button').length).toBe(0);
  });

  it('cancela pedido PENDENTE com confirmação inline e recarrega produtos pelo estorno', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('pedidos');
    httpMock.expectOne(pedidosUrl).flush(pedidosAdminExemplo);
    fixture.detectChanges();

    const linhas = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    const btnCancelar = linhas[0].querySelector('button.perigo') as HTMLButtonElement;
    expect(btnCancelar.textContent?.trim()).toBe('Cancelar');
    btnCancelar.click();
    fixture.detectChanges();

    // Ainda não enviou PATCH antes da confirmação
    httpMock.expectNone(`${pedidosUrl}/101/status`);
    expect(component.confirmandoCancelamentoPedidoId()).toBe(101);

    const btnConfirmar = linhas[0].querySelector('button.perigo') as HTMLButtonElement;
    expect(btnConfirmar.textContent?.trim()).toBe('Confirmar cancelamento');
    btnConfirmar.click();

    const reqCancelar = httpMock.expectOne(`${pedidosUrl}/101/status`);
    expect(reqCancelar.request.method).toBe('PATCH');
    expect(reqCancelar.request.body).toEqual({ status: 'CANCELADO' });
    reqCancelar.flush({ id: 101, status: 'CANCELADO' });

    // Cancelamento deve recarregar GET /api/produtos para atualizar estoque estornado
    const reqProdutosEstorno = httpMock.expectOne(baseUrl);
    expect(reqProdutosEstorno.request.method).toBe('GET');
    reqProdutosEstorno.flush([{ ...produtosExemplo[0], estoque: 14 }, produtosExemplo[1]]);
    fixture.detectChanges();

    expect(component.pedidos()[0].status).toBe('CANCELADO');
    expect(component.produtos()[0].estoque).toBe(14);
    expect(component.mensagemSucessoPedido().toLowerCase()).toContain('estorno');
    expect(linhas[0].querySelectorAll('button').length).toBe(0);
  });

  it('exibe erro na aba Pedidos quando falha ao carregar ou atualizar status', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('pedidos');
    httpMock
      .expectOne(pedidosUrl)
      .flush({ erro: 'Erro ao consultar pedidos.' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Erro ao consultar pedidos.');
  });

  it('carrega aba Usuários, identifica própria conta sem ações e promove cliente com confirmação', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);
    fixture.detectChanges();

    const abas = fixture.nativeElement.querySelectorAll('button[role="tab"]') as NodeListOf<HTMLButtonElement>;
    abas[2].click();
    fixture.detectChanges();

    expect(component.abaAtiva()).toBe('usuarios');
    const reqUsuarios = httpMock.expectOne(usuariosUrl);
    expect(reqUsuarios.request.method).toBe('GET');
    reqUsuarios.flush(usuariosAdminExemplo);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Admin Chefe');
    expect(texto).toContain('Maria Silva');
    expect(texto).toContain('Carlos Admin');
    expect(texto).toContain('maria@plantbox.com');
    expect(texto.toLowerCase()).not.toContain('fazer login novamente');

    const linhas = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    // Própria conta (id 1 via AuthService) é identificada como "Você"/"Sua conta" e não possui ações
    expect(linhas[0].textContent).toContain('Você');
    expect(linhas[0].textContent).toContain('Sua conta');
    expect(linhas[0].querySelectorAll('button').length).toBe(0);

    // Tentativa programática na própria conta não abre confirmação nem envia HTTP
    component.pedirConfirmacaoAlteracaoPapel(usuariosAdminExemplo[0], 'cliente');
    expect(component.confirmandoAlteracaoUsuario()).toBeNull();
    component.confirmarAlteracaoPapel(usuariosAdminExemplo[0], 'cliente');
    httpMock.expectNone(`${usuariosUrl}/1/role`);

    // Cliente possui botão "Promover para admin" com confirmação inline
    const btnPromover = linhas[1].querySelector('button.acao-tabela') as HTMLButtonElement;
    expect(btnPromover.textContent?.trim()).toBe('Promover para admin');
    btnPromover.click();
    fixture.detectChanges();

    httpMock.expectNone(`${usuariosUrl}/2/role`);
    expect(component.confirmandoAlteracaoUsuario()).toEqual({ id: 2, novoPapel: 'admin' });
    expect((fixture.nativeElement.textContent as string).toLowerCase()).toContain(
      'fazer login novamente',
    );

    const botoesConfirmacao = linhas[1].querySelectorAll('button.acao-tabela') as NodeListOf<HTMLButtonElement>;
    expect(botoesConfirmacao[1].textContent?.trim()).toBe('Confirmar promoção');
    botoesConfirmacao[1].click();

    const reqPromover = httpMock.expectOne(`${usuariosUrl}/2/role`);
    expect(reqPromover.request.method).toBe('PATCH');
    expect(reqPromover.request.body).toEqual({ role: 'admin' });
    reqPromover.flush({
      id: 2,
      nome: 'Maria Silva',
      email: 'maria@plantbox.com',
      role: 'admin',
    });
    fixture.detectChanges();

    expect(component.usuarios()[1].role).toBe('admin');
    expect(component.mensagemSucessoUsuario().toLowerCase()).toContain('login novamente');
    // Agora como outra conta admin, oferece rebaixamento para cliente
    const btnPosPromocao = linhas[1].querySelector('button.acao-tabela') as HTMLButtonElement;
    expect(btnPosPromocao.textContent?.trim()).toBe('Rebaixar para cliente');
  });

  it('permite rebaixar outro administrador para cliente com confirmação clara e opção de cancelar', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('usuarios');
    httpMock.expectOne(usuariosUrl).flush(usuariosAdminExemplo);
    fixture.detectChanges();

    const linhas = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    const linhaOutroAdmin = linhas[2];
    const btnRebaixar = linhaOutroAdmin.querySelector('button.perigo') as HTMLButtonElement;
    expect(btnRebaixar.textContent?.trim()).toBe('Rebaixar para cliente');

    // Abre confirmação clara e verifica que cancelar não envia PATCH
    btnRebaixar.click();
    fixture.detectChanges();

    expect(component.confirmandoAlteracaoUsuario()).toEqual({ id: 3, novoPapel: 'cliente' });
    expect(linhaOutroAdmin.textContent).toContain('Revogar acesso admin?');
    const botoesCancelamento = linhaOutroAdmin.querySelectorAll('button.acao-tabela') as NodeListOf<HTMLButtonElement>;
    expect(botoesCancelamento[0].textContent?.trim()).toBe('Cancelar');
    expect(botoesCancelamento[1].textContent?.trim()).toBe('Confirmar rebaixamento');

    botoesCancelamento[0].click();
    fixture.detectChanges();
    expect(component.confirmandoAlteracaoUsuario()).toBeNull();
    httpMock.expectNone(`${usuariosUrl}/3/role`);

    // Abre novamente e confirma o rebaixamento
    (linhaOutroAdmin.querySelector('button.perigo') as HTMLButtonElement).click();
    fixture.detectChanges();

    const btnConfirmar = linhaOutroAdmin.querySelector('button.perigo') as HTMLButtonElement;
    expect(btnConfirmar.textContent?.trim()).toBe('Confirmar rebaixamento');
    btnConfirmar.click();

    const reqRebaixar = httpMock.expectOne(`${usuariosUrl}/3/role`);
    expect(reqRebaixar.request.method).toBe('PATCH');
    expect(reqRebaixar.request.body).toEqual({ role: 'cliente' });
    reqRebaixar.flush({
      id: 3,
      nome: 'Carlos Admin',
      email: 'carlos@plantbox.com',
      role: 'cliente',
    });
    fixture.detectChanges();

    expect(component.usuarios()[2].role).toBe('cliente');
    expect(component.confirmandoAlteracaoUsuario()).toBeNull();
    expect(component.mensagemSucessoUsuario().toLowerCase()).toContain('rebaixado para cliente');
    expect(component.mensagemSucessoUsuario().toLowerCase()).toContain('próxima solicitação');

    const btnPosRebaixamento = linhaOutroAdmin.querySelector('button.acao-tabela') as HTMLButtonElement;
    expect(btnPosRebaixamento.textContent?.trim()).toBe('Promover para admin');
  });

  it('trata sessão admin revogada (403) limpando dados e chamando revogarAcessoAdmin()', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('usuarios');
    httpMock.expectOne(usuariosUrl).flush(usuariosAdminExemplo);
    fixture.detectChanges();

    // Simula outra ação administrativa retornando 403 após a conta logada ter sido rebaixada
    component.pedirConfirmacaoAlteracaoPapel(usuariosAdminExemplo[2], 'cliente');
    component.confirmarAlteracaoPapel(usuariosAdminExemplo[2], 'cliente');

    httpMock
      .expectOne(`${usuariosUrl}/3/role`)
      .flush(
        { erro: 'Acesso permitido só para administradores' },
        { status: 403, statusText: 'Forbidden' },
      );
    fixture.detectChanges();

    expect(revogarAcessoAdminSpy).toHaveBeenCalledTimes(1);
    expect(ehAdminAtual()).toBe(false);
    expect(component.usuarios()).toEqual([]);
    expect(component.pedidos()).toEqual([]);
  });

  it('exclui usuário sem pedidos com confirmação inline e impede autoexclusão', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('usuarios');
    httpMock.expectOne(usuariosUrl).flush(usuariosAdminExemplo);
    fixture.detectChanges();

    // Tentativa programática na própria conta não abre confirmação nem envia DELETE
    component.pedirConfirmacaoExclusaoUsuario(usuariosAdminExemplo[0]);
    expect(component.confirmandoExclusaoUsuarioId()).toBeNull();
    component.confirmarExclusaoUsuario(usuariosAdminExemplo[0]);
    httpMock.expectNone(`${usuariosUrl}/1`);

    const linhas = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    const linhaCliente = linhas[1];
    const btnExcluir = linhaCliente.querySelector('button.perigo') as HTMLButtonElement;
    expect(btnExcluir.textContent?.trim()).toBe('Excluir');

    // Abre confirmação inline e testa cancelar
    btnExcluir.click();
    fixture.detectChanges();
    expect(component.confirmandoExclusaoUsuarioId()).toBe(2);

    const botoesConf = linhaCliente.querySelectorAll('button.acao-tabela') as NodeListOf<HTMLButtonElement>;
    expect(botoesConf[0].textContent?.trim()).toBe('Cancelar');
    expect(botoesConf[1].textContent?.trim()).toBe('Confirmar exclusão');

    botoesConf[0].click();
    fixture.detectChanges();
    expect(component.confirmandoExclusaoUsuarioId()).toBeNull();
    httpMock.expectNone(`${usuariosUrl}/2`);

    // Abre novamente e confirma exclusão
    (linhaCliente.querySelector('button.perigo') as HTMLButtonElement).click();
    fixture.detectChanges();
    (linhaCliente.querySelector('button.perigo') as HTMLButtonElement).click();

    const req = httpMock.expectOne(`${usuariosUrl}/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(component.usuarios().map((u) => u.id)).toEqual([1, 3]);
    expect(component.mensagemSucessoUsuario()).toContain('Maria Silva');
  });

  it('exibe erro amigável e mantém usuário na tabela quando DELETE retorna 409 (possui pedidos)', () => {
    fixture.detectChanges();
    httpMock.expectOne(baseUrl).flush(produtosExemplo);

    component.selecionarAba('usuarios');
    httpMock.expectOne(usuariosUrl).flush(usuariosAdminExemplo);
    fixture.detectChanges();

    component.pedirConfirmacaoExclusaoUsuario(usuariosAdminExemplo[1]);
    component.confirmarExclusaoUsuario(usuariosAdminExemplo[1]);

    httpMock
      .expectOne(`${usuariosUrl}/2`)
      .flush(
        { erro: 'Este usuário possui pedidos e não pode ser excluído.' },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(component.usuarios().length).toBe(3);
    expect(component.erroAcaoUsuario()).toBe(
      'Este usuário possui pedidos e não pode ser excluído.',
    );
    expect(component.confirmandoExclusaoUsuarioId()).toBeNull();
    expect(component.excluindoUsuarioId()).toBeNull();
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
