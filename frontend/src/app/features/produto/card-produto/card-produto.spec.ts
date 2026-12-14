import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { CardProduto } from './card-produto';
import { CarrinhoService } from '../../carrinho/services/carrinho.service';

describe('CardProduto', () => {
  let component: CardProduto;
  let fixture: ComponentFixture<CardProduto>;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      length: 0,
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {},
    });

    await TestBed.configureTestingModule({
      imports: [CardProduto],
    }).compileComponents();

    fixture = TestBed.createComponent(CardProduto);
    fixture.componentRef.setInput('produto', {
      id: 1,
      nome: 'Samambaia',
      preco: 45,
      descricao: '',
      imageUrl: '/img/samambaia.jpg',
      estado: 'novo',
      estoque: 3,
    });
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('adiciona produto ao carrinho ao chamar onAdd()', () => {
    const carrinho = TestBed.inject(CarrinhoService);
    component.onAdd();
    expect(carrinho.qtdItens()).toBe(1);
  });
});
