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
import { Carrinho } from './carrinho';
import { CarrinhoService } from '../services/carrinho.service';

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

describe('Carrinho', () => {
  let component: Carrinho;
  let fixture: ComponentFixture<Carrinho>;
  let carrinhoService: CarrinhoService;
  let httpMock: HttpTestingController;
  let router: Router;
  let logado: ReturnType<typeof signal<boolean>>;
  const pedidosUrl = `${API_URL}/pedidos`;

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

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('atualiza quantidade pelo input e limpa carrinho ao clicar em limpar()', () => {
    carrinhoService.adicionar(
      { id: 1, nome: 'Jiboia', preco: 40, descricao: '', estoque: 3 },
      1,
    );
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    input.value = '2';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(carrinhoService.qtdItens()).toBe(2);
    expect(carrinhoService.valorTotal()).toBe(80);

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

  it('redireciona visitante para /login mantendo os itens no carrinho', () => {
    logado.set(false);
    carrinhoService.adicionar(
      { id: 1, nome: 'Jiboia', preco: 40, descricao: '', estoque: 3 },
      2,
    );
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
    expect(carrinhoService.qtdItens()).toBe(2);
    httpMock.expectNone(pedidosUrl);
  });

  it('finaliza pedido com sucesso: envia POST /api/pedidos, limpa carrinho e navega para /pedidos', () => {
    carrinhoService.adicionar(
      { id: 1, nome: 'Jiboia', preco: 40, descricao: '', estoque: 5 },
      2,
    );
    carrinhoService.adicionar(
      { id: 3, nome: 'Samambaia', preco: 25, descricao: '', estoque: 4 },
      1,
    );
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
    // Enquanto aguarda resposta, carrinho ainda não foi limpo
    expect(carrinhoService.qtdItens()).toBe(3);

    const req = httpMock.expectOne(pedidosUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      itens: [
        { produtoId: 1, quantidade: 2 },
        { produtoId: 3, quantidade: 1 },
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

  it('mantém carrinho intacto e exibe erro amigável em conflito de estoque (409)', () => {
    carrinhoService.adicionar(
      { id: 1, nome: 'Jiboia', preco: 40, descricao: '', estoque: 5 },
      4,
    );
    fixture.detectChanges();

    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.checkout();

    const req = httpMock.expectOne(pedidosUrl);
    req.flush(
      { erro: 'Estoque insuficiente de Jiboia', produtoId: 1, disponivel: 2 },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.finalizando()).toBe(false);
    expect(carrinhoService.qtdItens()).toBe(4);
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(component.erroCheckout()).toContain('Estoque insuficiente de Jiboia');
    expect(component.erroCheckout()).toContain('2');
    expect(fixture.nativeElement.textContent).toContain('Estoque insuficiente de Jiboia');
  });

  it('mantém carrinho intacto e exibe erro amigável em falha de rede', () => {
    carrinhoService.adicionar(
      { id: 2, nome: 'Cacto', preco: 15, descricao: '', estoque: 3 },
      1,
    );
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
    carrinhoService.adicionar(
      { id: 1, nome: 'Jiboia', preco: 40, descricao: '', estoque: 3 },
      1,
    );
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
