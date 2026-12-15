// Testa a seleção local do carrinho, os limites do estoque, os cálculos em centavos e a recuperação de dados persistidos.

import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CarrinhoService } from './carrinho.service';
import { Produto } from '../../../model/produto';

const CHAVE_CARRINHO = 'plantbox_carrinho';
const CHAVE_CARRINHO_ANTIGA = 'lojatp1_carrinho';

// Armazenamento em memória para isolar o localStorage em cada teste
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
  imagemUrl: '/img/samambaia.jpg',
  estoque: 2,
};

const plantaEsgotada: Produto = {
  id: 2,
  nome: 'Cacto Raro',
  preco: 35,
  imagemUrl: '/img/cacto.jpg',
  estoque: 0,
};

const plantaDecimal: Produto = {
  id: 3,
  nome: 'Suculenta Mini',
  preco: 29.9,
  imagemUrl: '/img/suculenta.jpg',
  estoque: 5,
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
    service.adicionar(plantaEstoque2, 1); // 3º clique não deve ultrapassar o estoque (2)
    TestBed.flushEffects();

    expect(service.itens().length).toBe(1);
    expect(service.qtdItens()).toBe(2);
    expect(service.valorTotal()).toBe(100);

    const salvo = JSON.parse(storage.getItem(CHAVE_CARRINHO) ?? '[]');
    expect(Array.isArray(salvo)).toBe(true);
    expect(salvo[0].quantidade).toBe(2);
    expect(salvo[0].produto.id).toBe(1);
  });

  it('calcula valorTotal em centavos sem erro de ponto flutuante', () => {
    const service = TestBed.inject(CarrinhoService);
    const produtoCentavos: Produto = {
      id: 4,
      nome: 'Semente',
      preco: 0.1,
      imagemUrl: '',
      estoque: 10,
    };

    // Em ponto flutuante puro, 29.9 * 3 dá 89.69999999999999 e 0.1 * 3 dá 0.30000000000000004
    service.adicionar(plantaDecimal, 3);
    service.adicionar(produtoCentavos, 3);

    expect(service.valorTotal()).toBe(90);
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

  it('migra o carrinho salvo na chave antiga e o campo antigo imageUrl para o formato atual', () => {
    const itensAntigos = [
      {
        produto: {
          id: 1,
          nome: 'Samambaia',
          preco: 50,
          imageUrl: '/img/samambaia-antiga.jpg',
          estoque: 2,
        },
        quantidade: 2,
      },
    ];
    storage.setItem(CHAVE_CARRINHO_ANTIGA, JSON.stringify(itensAntigos));

    const service = TestBed.inject(CarrinhoService);
    const esperado = [
      {
        produto: {
          id: 1,
          nome: 'Samambaia',
          preco: 50,
          imagemUrl: '/img/samambaia-antiga.jpg',
          estoque: 2,
        },
        quantidade: 2,
      },
    ];

    expect(service.itens()).toEqual(esperado);

    TestBed.tick();
    expect(JSON.parse(storage.getItem(CHAVE_CARRINHO) ?? 'null')).toEqual(esperado);
    expect(storage.getItem(CHAVE_CARRINHO_ANTIGA)).toBeNull();
  });

  it('prioriza o carrinho PlantBox salvo, inclusive quando está vazio', () => {
    storage.setItem(
      CHAVE_CARRINHO_ANTIGA,
      JSON.stringify([{ produto: plantaEstoque2, quantidade: 2 }]),
    );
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

  it('sincronizar remove produto excluído ou esgotado do catálogo e retorna aviso', () => {
    const service = TestBed.inject(CarrinhoService);
    service.adicionar(plantaEstoque2, 1);
    service.adicionar(plantaDecimal, 2);

    // Catálogo sem a Samambaia (removida) e com a Suculenta Mini zerada (esgotada)
    const avisos = service.sincronizar([
      { ...plantaDecimal, estoque: 0 },
    ]);

    expect(service.itens()).toEqual([]);
    expect(avisos).toEqual([
      'Samambaia ficou indisponível e saiu do carrinho.',
      'Suculenta Mini ficou indisponível e saiu do carrinho.',
    ]);
  });

  it('sincronizar atualiza preço alterado e gera aviso para o cliente', () => {
    const service = TestBed.inject(CarrinhoService);
    service.adicionar(plantaEstoque2, 2);

    const avisos = service.sincronizar([
      { ...plantaEstoque2, preco: 65 },
    ]);

    expect(service.itens().length).toBe(1);
    expect(service.itens()[0].produto.preco).toBe(65);
    expect(service.valorTotal()).toBe(130);
    expect(avisos).toEqual([
      'O preço de Samambaia mudou. Confira o novo total antes de finalizar.',
    ]);
  });

  it('sincronizar reduz quantidade quando o estoque no catálogo diminuiu', () => {
    const service = TestBed.inject(CarrinhoService);
    service.adicionar(plantaDecimal, 4);

    const avisos = service.sincronizar([
      { ...plantaDecimal, estoque: 2 },
    ]);

    expect(service.itens().length).toBe(1);
    expect(service.itens()[0].quantidade).toBe(2);
    expect(service.itens()[0].produto.estoque).toBe(2);
    expect(avisos).toEqual([
      'Suculenta Mini: quantidade ajustada para 2 por falta de estoque.',
    ]);
  });

  it('sincronizar mantém o carrinho sem avisos quando preço e estoque não mudaram', () => {
    const service = TestBed.inject(CarrinhoService);
    service.adicionar(plantaEstoque2, 2);

    const avisos = service.sincronizar([plantaEstoque2]);

    expect(avisos).toEqual([]);
    expect(service.qtdItens()).toBe(2);
    expect(service.valorTotal()).toBe(100);
  });
});
