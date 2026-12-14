import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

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

  beforeEach(async () => {
    vi.stubGlobal('localStorage', criarStorageMemoria());
    await TestBed.configureTestingModule({
      imports: [Carrinho],
      providers: [provideRouter([])],
    }).compileComponents();

    carrinhoService = TestBed.inject(CarrinhoService);
    fixture = TestBed.createComponent(Carrinho);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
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
});
