// Testa a escolha entre imagem cadastrada, ilustração da planta e ilustração genérica, incluindo a recuperação após erro.

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ImagemProduto } from './imagem-produto';

describe('ImagemProduto', () => {
  let fixture: ComponentFixture<ImagemProduto>;
  let component: ImagemProduto;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImagemProduto],
    }).compileComponents();

    fixture = TestBed.createComponent(ImagemProduto);
    component = fixture.componentInstance;
  });

  it('usa a URL válida informada em imagemUrl', () => {
    fixture.componentRef.setInput('nome', 'Samambaia');
    fixture.componentRef.setInput('imagemUrl', 'https://cdn.plantbox.com/samambaia.webp');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(component.origem()).toBe('https://cdn.plantbox.com/samambaia.webp');
    expect(img.getAttribute('src')).toBe('https://cdn.plantbox.com/samambaia.webp');
    expect(img.getAttribute('alt')).toBe('Samambaia');
  });

  it('troca URL antiga de placehold.co/ pela ilustração local da planta', () => {
    fixture.componentRef.setInput('nome', '  Orquídea  ');
    fixture.componentRef.setInput('imagemUrl', 'https://placehold.co/400x400?text=Orquidea');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(component.origem()).toBe('Imagens/produtos/orquidea.svg');
    expect(img.getAttribute('src')).toBe('Imagens/produtos/orquidea.svg');
  });

  it('usa planta.svg como fallback para planta desconhecida sem URL válida', () => {
    fixture.componentRef.setInput('nome', 'Costela de Adão');
    fixture.componentRef.setInput('imagemUrl', '');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(component.origem()).toBe('Imagens/produtos/planta.svg');
    expect(img.getAttribute('src')).toBe('Imagens/produtos/planta.svg');
  });

  it('aplica a ilustração local quando a imagem dispara o evento (error) sem entrar em loop', () => {
    fixture.componentRef.setInput('nome', 'Suculenta');
    fixture.componentRef.setInput('imagemUrl', 'https://exemplo.invalido/foto-quebrada.jpg');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://exemplo.invalido/foto-quebrada.jpg');

    // Primeira falha troca a imagem pela ilustração local da planta.
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('Imagens/produtos/suculenta.svg');

    // Segunda falha já na ilustração local não reatribui o src (evita loop infinito).
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('Imagens/produtos/suculenta.svg');
  });
});
