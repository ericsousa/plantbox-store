// Testa o conteúdo institucional, a lista de integrantes e o link de volta ao catálogo.

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sobre } from './sobre';

describe('Sobre', () => {
  let component: Sobre;
  let fixture: ComponentFixture<Sobre>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sobre],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Sobre);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('cria a página Sobre', () => {
    expect(component).toBeTruthy();
  });

  it('exibe a história do projeto e todos os integrantes da equipe', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Sobre a PlantBox');
    expect(el.textContent).toContain('Técnicas de Programação');

    const itensEquipe = Array.from(el.querySelectorAll('.equipe li')).map((li) =>
      li.textContent?.trim(),
    );
    expect(itensEquipe).toEqual(['Carol', 'Eric', 'Gabriel', 'Gustavo', 'Pedro']);
  });

  it('exibe o link "Conhecer as plantas" apontando para /produtos', () => {
    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector('a.btn-conhecer') as HTMLAnchorElement | null;

    expect(link).toBeTruthy();
    expect(link?.textContent?.trim()).toBe('Conhecer as plantas');
    expect(link?.getAttribute('href')).toBe('/produtos');
  });
});
