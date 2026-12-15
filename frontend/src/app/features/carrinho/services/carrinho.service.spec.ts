import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CarrinhoService } from './carrinho.service';
import { Produto } from '../../../model/produto';

const CHAVE_CARRINHO = 'plantbox_carrinho';
const CHAVE_CARRINHO_ANTIGA = 'lojatp1_carrinho';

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

const plantaEstoque2: Produto = {
  id: 1,
  nome: 'Samambaia',
  preco: 50,
  descricao: '',
  imageUrl: '/img/samambaia.jpg',
  estoque: 2,
};

const plantaEsgotada: Produto = {
  id: 2,
  nome: 'Cacto Raro',
  preco: 35,
  descricao: '',
  imageUrl: '/img/cacto.jpg',
  estoque: 0,
};

describe('CarrinhoService', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = criarStorageMemoria();
    vi.stubGlobal('localStorage', storage);
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('limita adições ao estoque e atualiza qtdItens, valorTotal e localStorage', () => {
    const service = TestBed.inject(CarrinhoService);

    service.adicionar(plantaEstoque2, 1);
    service.adicionar(plantaEstoque2, 1);
    service.adicionar(plantaEstoque2, 1); // 3º clique não deve passar de 2
    TestBed.flushEffects();

    expect(service.itens().length).toBe(1);
    expect(service.qtdItens()).toBe(2);
    expect(service.valorTotal()).toBe(100);

    const salvo = JSON.parse(storage.getItem(CHAVE_CARRINHO) ?? '[]');
    expect(Array.isArray(salvo)).toBe(true);
    expect(salvo[0].quantidade).toBe(2);
    expect(salvo[0].produto.id).toBe(1);
  });

  it('rejeita produto esgotado e quantidades inválidas', () => {
    const service = TestBed.inject(CarrinhoService);

    service.adicionar(plantaEsgotada, 1);
    service.adicionar(plantaEstoque2, 0);
    service.adicionar(plantaEstoque2, -2);
    service.adicionar(plantaEstoque2, 1.5);

    expect(service.itens()).toEqual([]);
    expect(service.qtdItens()).toBe(0);
  });

  it('atualiza quantidade sem mutação in-place, respeita estoque e remove quando <= 0', () => {
    const service = TestBed.inject(CarrinhoService);

    service.adicionar(plantaEstoque2, 1);
    expect(service.valorTotal()).toBe(50);

    service.atualizarQtd(plantaEstoque2.id, 5); // acima do estoque 2
    expect(service.qtdItens()).toBe(2);
    expect(service.valorTotal()).toBe(100);

    service.atualizarQtd(plantaEstoque2.id, 1);
    expect(service.qtdItens()).toBe(1);
    expect(service.valorTotal()).toBe(50);

    service.atualizarQtd(plantaEstoque2.id, 0);
    expect(service.itens()).toEqual([]);
  });

  it('persiste remoção e limpeza e recupera itens após recarga', () => {
    const service = TestBed.inject(CarrinhoService);
    service.adicionar(plantaEstoque2, 2);
    TestBed.flushEffects();

    // Simula recarga criando um novo TestBed com o mesmo localStorage
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const recarregado = TestBed.inject(CarrinhoService);
    expect(recarregado.qtdItens()).toBe(2);

    recarregado.limpar();
    TestBed.flushEffects();
    expect(recarregado.itens()).toEqual([]);
    expect(JSON.parse(storage.getItem(CHAVE_CARRINHO) ?? 'null')).toEqual([]);
  });

  it('migra o carrinho salvo na chave antiga para a chave PlantBox', () => {
    const itens = [{ produto: plantaEstoque2, quantidade: 2 }];
    storage.setItem(CHAVE_CARRINHO_ANTIGA, JSON.stringify(itens));
    const service = TestBed.inject(CarrinhoService);
    expect(service.itens()).toEqual(itens);

    TestBed.tick();
    expect(JSON.parse(storage.getItem(CHAVE_CARRINHO) ?? 'null')).toEqual(itens);
    expect(storage.getItem(CHAVE_CARRINHO_ANTIGA)).toBeNull();
  });

  it('prioriza o carrinho PlantBox salvo, inclusive quando está vazio', () => {
    storage.setItem(CHAVE_CARRINHO_ANTIGA, JSON.stringify([{ produto: plantaEstoque2, quantidade: 2 }]));
    storage.setItem(CHAVE_CARRINHO, '[]');
    const service = TestBed.inject(CarrinhoService);

    expect(service.itens()).toEqual([]);
    TestBed.tick();
    expect(storage.getItem(CHAVE_CARRINHO)).toBe('[]');
    expect(storage.getItem(CHAVE_CARRINHO_ANTIGA)).toBeNull();
  });

  it('ignora localStorage corrompido sem lançar exceção', () => {
    storage.setItem(CHAVE_CARRINHO, '{json-invalido');
    const service = TestBed.inject(CarrinhoService);
    expect(service.itens()).toEqual([]);

    TestBed.resetTestingModule();
    storage.setItem(CHAVE_CARRINHO, JSON.stringify({ errado: true }));
    TestBed.configureTestingModule({});
    const service2 = TestBed.inject(CarrinhoService);
    expect(service2.itens()).toEqual([]);
  });
});
