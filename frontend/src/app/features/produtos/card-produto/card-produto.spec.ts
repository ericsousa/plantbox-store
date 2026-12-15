// Testa a exibição do cartão, os limites do carrinho e a duração do feedback temporário de inclusão.

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Produto } from '../../../model/produto';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';
import { CardProduto } from './card-produto';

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

describe('CardProduto', () => {
  let component: CardProduto;
  let fixture: ComponentFixture<CardProduto>;
  let carrinho: CarrinhoService;

  const produtoPadrao: Produto = {
    id: 1,
    nome: 'Samambaia',
    preco: 45,
    imagemUrl: '/img/samambaia.jpg',
    estoque: 2,
  };

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());

    await TestBed.configureTestingModule({
      imports: [CardProduto],
      providers: [provideRouter([])],
    }).compileComponents();

    carrinho = TestBed.inject(CarrinhoService);
    fixture = TestBed.createComponent(CardProduto);
    fixture.componentRef.setInput('produto', produtoPadrao);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renderiza nome, preço formatado em reais, estoque e cor de fundo da planta', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(component).toBeTruthy();
    expect(el.querySelector('.titulo a')?.textContent?.trim()).toBe('Samambaia');
    expect(el.querySelector('.titulo a')?.getAttribute('href')).toBe('/produtos/1');
    expect(el.querySelector('.preco')?.textContent).toContain('45,00');
    expect(el.querySelector('.estoque')?.textContent?.trim()).toBe('Estoque: 2');
    expect(component.corDeFundo()).toBe('#e7eddf');
  });

  it('adiciona ao carrinho e exibe feedback "Adicionado ✓" por 750ms', () => {
    // O relógio controlado permite observar o feedback antes e depois dos 750 ms sem esperar em tempo real.
    vi.useFakeTimers();
    const el = fixture.nativeElement as HTMLElement;
    const botao = el.querySelector('.btn-comprar') as HTMLButtonElement;

    expect(botao.disabled).toBe(false);
    expect(botao.textContent).toContain('Adicionar ao carrinho');

    botao.click();
    fixture.detectChanges();

    expect(carrinho.qtdItens()).toBe(1);
    expect(component.adicionado()).toBe(true);
    expect(botao.disabled).toBe(true);
    expect(botao.textContent?.trim()).toBe('Adicionado ✓');

    // Após 750ms o botão volta ao estado normal.
    vi.advanceTimersByTime(750);
    fixture.detectChanges();

    expect(component.adicionado()).toBe(false);
    expect(botao.disabled).toBe(false);
    expect(botao.textContent).toContain('Adicionar ao carrinho');
  });

  it('exibe "Esgotado" e bloqueia adição quando o estoque é 0', () => {
    fixture.componentRef.setInput('produto', { ...produtoPadrao, estoque: 0 });
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector('.btn-comprar') as HTMLButtonElement;
    expect(component.esgotado()).toBe(true);
    expect(botao.disabled).toBe(true);
    expect(botao.textContent?.trim()).toBe('Esgotado');

    component.adicionar();
    expect(carrinho.qtdItens()).toBe(0);
  });

  it('exibe "Limite atingido" quando a quantidade no carrinho alcança o estoque', () => {
    carrinho.adicionar(produtoPadrao, 2);
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector('.btn-comprar') as HTMLButtonElement;
    expect(component.qtdNoCarrinho()).toBe(2);
    expect(component.limiteAtingido()).toBe(true);
    expect(botao.disabled).toBe(true);
    expect(botao.textContent?.trim()).toBe('Limite atingido');

    component.adicionar();
    expect(carrinho.qtdItens()).toBe(2);
  });
});
