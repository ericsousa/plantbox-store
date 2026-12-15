// Testa a reconciliação do carrinho com o catálogo, a edição de itens e a finalização da compra com respostas HTTP controladas.

import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { API_URL } from '../../../core/config/api';
import { AuthService } from '../../../core/services/auth/auth.service';
import { Produto } from '../../../model/produto';
import { Carrinho } from './carrinho';
import { CarrinhoService } from '../services/carrinho.service';

// Armazenamento em memória para evitar vazamento do localStorage entre testes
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

const jiboia: Produto = {
  id: 1,
  nome: 'Jiboia',
  preco: 40,
  imagemUrl: '/img/jiboia.jpg',
  estoque: 5,
};

const samambaia: Produto = {
  id: 3,
  nome: 'Samambaia',
  preco: 25,
  imagemUrl: '/img/samambaia.jpg',
  estoque: 4,
};

const cacto: Produto = {
  id: 2,
  nome: 'Cacto',
  preco: 15,
  imagemUrl: '/img/cacto.jpg',
  estoque: 3,
};

describe('Carrinho', () => {
  let component: Carrinho;
  let fixture: ComponentFixture<Carrinho>;
  let carrinhoService: CarrinhoService;
  let httpMock: HttpTestingController;
  let router: Router;
  let logado: ReturnType<typeof signal<boolean>>;
  const pedidosUrl = `${API_URL}/pedidos`;
  const produtosUrl = `${API_URL}/produtos`;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());
    logado = signal(true);

    await TestBed.configureTestingModule({
      imports: [Carrinho],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { logado: logado.asReadonly() },
        },
      ],
    }).compileComponents();

    carrinhoService = TestBed.inject(CarrinhoService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(Carrinho);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  it('cria o componente sem consultar produtos quando o carrinho está vazio', () => {
    expect(component).toBeTruthy();
    httpMock.expectNone(produtosUrl);
  });

  it('confere produtos via GET /api/produtos no ngOnInit quando já há itens no carrinho', () => {
    // Descarta a fixture inicial vazia e cria uma nova com itens já no carrinho
    fixture.destroy();
    carrinhoService.adicionar(jiboia, 2);

    const novaFixture = TestBed.createComponent(Carrinho);
    const novoComp = novaFixture.componentInstance;
    novaFixture.detectChanges();

    expect(novoComp.verificando()).toBe(true);
    expect(novaFixture.nativeElement.textContent).toContain('Conferindo itens...');

    const req = httpMock.expectOne(produtosUrl);
    expect(req.request.method).toBe('GET');
    req.flush([{ ...jiboia, preco: 45 }]);
    novaFixture.detectChanges();

    expect(novoComp.verificando()).toBe(false);
    expect(carrinhoService.valorTotal()).toBe(90);
    expect(novoComp.avisos().length).toBe(1);
    expect(novaFixture.nativeElement.textContent).toContain('O preço de Jiboia mudou');
    novaFixture.destroy();
  });

  it('exibe botão Tentar novamente quando falha a consulta de produtos e permite reconferir', () => {
    fixture.destroy();
    carrinhoService.adicionar(jiboia, 1);

    const novaFixture = TestBed.createComponent(Carrinho);
    const novoComp = novaFixture.componentInstance;
    novaFixture.detectChanges();

    // Simula falha na conferência inicial do catálogo
    httpMock.expectOne(produtosUrl).error(new ProgressEvent('error'));
    novaFixture.detectChanges();

    expect(novoComp.falhaConsulta()).toBe(true);
    expect(novaFixture.nativeElement.textContent).toContain('Tentar novamente');

    // Enquanto houver falha na consulta, checkout não pode ser disparado
    novoComp.checkout();
    httpMock.expectNone(pedidosUrl);

    // Clicar em Tentar novamente refaz GET /api/produtos e libera o pedido
    const botaoTentar = novaFixture.nativeElement.querySelector(
      '.resumo button.btn-contorno',
    ) as HTMLButtonElement;
    botaoTentar.click();
    novaFixture.detectChanges();

    httpMock.expectOne(produtosUrl).flush([jiboia]);
    novaFixture.detectChanges();

    expect(novoComp.falhaConsulta()).toBe(false);
    expect(novaFixture.nativeElement.textContent).toContain('Finalizar pedido');
    novaFixture.destroy();
  });

  it('atualiza quantidade pelo input e limpa carrinho ao clicar em limpar()', () => {
    carrinhoService.adicionar(jiboia, 1);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    input.value = '2';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(carrinhoService.qtdItens()).toBe(2);
    expect(carrinhoService.valorTotal()).toBe(80);

    // Deixar campo vazio durante a digitação não remove o item; blur restaura o valor atual
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(carrinhoService.qtdItens()).toBe(2);

    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('2');

    component.limpar();
    fixture.detectChanges();

    expect(carrinhoService.itens()).toEqual([]);
    expect(carrinhoService.qtdItens()).toBe(0);
  });

  it('redireciona visitante para /login com retorno=carrinho mantendo os itens', () => {
    logado.set(false);
    carrinhoService.adicionar(jiboia, 2);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();

    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { retorno: 'carrinho' },
    });
    expect(carrinhoService.qtdItens()).toBe(2);
    httpMock.expectNone(pedidosUrl);
  });

  it('finaliza pedido com sucesso: envia POST /api/pedidos com precoEsperado, limpa carrinho e navega', () => {
    carrinhoService.adicionar(jiboia, 2);
    carrinhoService.adicionar(samambaia, 1);
    fixture.detectChanges();

    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();
    fixture.detectChanges();

    const btnCheckout = fixture.nativeElement.querySelector(
      '.resumo button.btn-primario',
    ) as HTMLButtonElement;
    expect(component.finalizando()).toBe(true);
    expect(btnCheckout).toBeTruthy();
    expect(btnCheckout.disabled).toBe(true);
    expect(btnCheckout.textContent?.trim()).toBe('Finalizando...');
    // Enquanto aguarda resposta, o carrinho ainda não foi limpo
    expect(carrinhoService.qtdItens()).toBe(3);

    const req = httpMock.expectOne(pedidosUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      itens: [
        { produtoId: 1, quantidade: 2, precoEsperado: 40 },
        { produtoId: 3, quantidade: 1, precoEsperado: 25 },
      ],
    });

    req.flush(
      {
        id: 15,
        total: 105,
        status: 'FINALIZADO',
        criadoEm: '2026-04-19T14:30:00.000Z',
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();

    expect(component.finalizando()).toBe(false);
    expect(carrinhoService.itens()).toEqual([]);
    expect(navigateSpy).toHaveBeenCalledWith(['/pedidos'], {
      state: { pedidoCriadoId: 15 },
    });
  });

  it('trata conflito 409 PRECO_ALTERADO orientando revisar o carrinho e reconferindo o catálogo', () => {
    carrinhoService.adicionar(jiboia, 2);
    fixture.detectChanges();

    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();

    const reqPedido = httpMock.expectOne(pedidosUrl);
    reqPedido.flush(
      {
        codigo: 'PRECO_ALTERADO',
        erro: 'O preço de Jiboia foi atualizado.',
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.finalizando()).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(carrinhoService.qtdItens()).toBe(2);
    expect(component.erroCheckout()).toContain('O preço mudou');
    expect(component.erroCheckout()).toContain('Revise o carrinho');
    expect(fixture.nativeElement.textContent).toContain('Revise o carrinho');

    // Conflito 409 dispara nova consulta do catálogo para atualizar o preço exibido
    const reqCatalogo = httpMock.expectOne(produtosUrl);
    expect(reqCatalogo.request.method).toBe('GET');
    reqCatalogo.flush([{ ...jiboia, preco: 48 }]);
    fixture.detectChanges();

    expect(carrinhoService.valorTotal()).toBe(96);
    expect(component.avisos().length).toBe(1);
  });

  it('mantém carrinho, exibe erro amigável em conflito de estoque (409) e reconferência atualiza estoque', () => {
    carrinhoService.adicionar(jiboia, 4);
    fixture.detectChanges();

    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();

    const reqPedido = httpMock.expectOne(pedidosUrl);
    reqPedido.flush(
      { erro: 'Estoque insuficiente de Jiboia', produtoId: 1, disponivel: 2 },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.finalizando()).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(component.erroCheckout()).toContain('Estoque insuficiente de Jiboia');
    expect(component.erroCheckout()).toContain('2');
    expect(fixture.nativeElement.textContent).toContain('Estoque insuficiente de Jiboia');

    // Após 409, o carrinho consulta o catálogo para refletir o estoque atual
    const reqCatalogo = httpMock.expectOne(produtosUrl);
    reqCatalogo.flush([{ ...jiboia, estoque: 2 }]);
    fixture.detectChanges();

    expect(carrinhoService.qtdItens()).toBe(2);
  });

  it('mantém carrinho intacto e exibe erro amigável em falha de rede', () => {
    carrinhoService.adicionar(cacto, 1);
    fixture.detectChanges();

    component.checkout();

    const req = httpMock.expectOne(pedidosUrl);
    req.error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(component.finalizando()).toBe(false);
    expect(carrinhoService.qtdItens()).toBe(1);
    expect(component.erroCheckout()).toContain('Não foi possível conectar ao servidor');
  });

  it('bloqueia clique duplo enquanto finalizando() estiver ativo', () => {
    carrinhoService.adicionar(jiboia, 1);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();
    // Segunda chamada enquanto a primeira ainda está pendente deve ser ignorada
    component.checkout();

    const reqs = httpMock.match(pedidosUrl);
    expect(reqs.length).toBe(1);

    reqs[0].flush(
      { id: 7, total: 40, status: 'FINALIZADO', criadoEm: '2026-04-19T15:00:00.000Z' },
      { status: 201, statusText: 'Created' },
    );

    expect(navigateSpy).toHaveBeenCalledWith(['/pedidos'], {
      state: { pedidoCriadoId: 7 },
    });
  });
});
