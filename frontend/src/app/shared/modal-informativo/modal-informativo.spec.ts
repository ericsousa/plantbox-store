// Testa a abertura e o fechamento do diálogo, seus eventos e a navegação para o catálogo a partir do conteúdo institucional.

import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { ModalInformativo } from './modal-informativo';

@Component({ template: '' })
class RotaDummy {}

describe('ModalInformativo', () => {
  let fixture: ComponentFixture<ModalInformativo>;
  let component: ModalInformativo;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalInformativo],
      providers: [provideRouter([{ path: 'produtos', component: RotaDummy }])],
    }).compileComponents();

    fixture = TestBed.createComponent(ModalInformativo);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  });

  it('inicia fechado quando aberto é null', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('dialog') as HTMLDialogElement;

    expect(dialog.hasAttribute('open')).toBe(false);
    expect(el.querySelector('#titulo-modal-info')).toBeNull();
  });

  it('exibe o conteúdo de cuidados quando aberto é "cuidados"', () => {
    fixture.componentRef.setInput('aberto', 'cuidados');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('dialog') as HTMLDialogElement;

    expect(dialog.hasAttribute('open') || dialog.open).toBe(true);
    expect(el.querySelector('#titulo-modal-info')?.textContent?.trim()).toBe('Guia de cuidados');
    expect(el.textContent).toContain('Samambaia e jiboia');
    expect(el.textContent).toContain('Cacto e suculenta');
    expect(el.textContent).toContain('Orquídea');
  });

  it('exibe o conteúdo institucional quando aberto é "sobre" e navega ao clicar em Conhecer as plantas', () => {
    fixture.componentRef.setInput('aberto', 'sobre');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#titulo-modal-info')?.textContent?.trim()).toBe('Sobre a PlantBox');
    expect(el.textContent).toContain('Carol, Eric, Gabriel, Gustavo e Pedro.');

    let fechou = 0;
    component.fechar.subscribe(() => {
      fechou += 1;
    });
    const spyNavigate = vi.spyOn(router, 'navigate');

    const btnConhecer = el.querySelector('.acao-modal') as HTMLButtonElement;
    btnConhecer.click();

    expect(fechou).toBe(1);
    expect(spyNavigate).toHaveBeenCalledWith(['/produtos']);
  });

  it('emite fechar ao clicar no botão X, no fundo do dialog e no evento cancel', () => {
    fixture.componentRef.setInput('aberto', 'cuidados');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('dialog') as HTMLDialogElement;
    const conteudo = el.querySelector('.conteudo-modal') as HTMLElement;
    const btnFechar = el.querySelector('.btn-fechar') as HTMLButtonElement;

    let fechamentos = 0;
    component.fechar.subscribe(() => {
      fechamentos += 1;
    });

    // Clique dentro do conteúdo não fecha o modal.
    conteudo.click();
    expect(fechamentos).toBe(0);

    // Clique no botão X fecha o modal.
    btnFechar.click();
    expect(fechamentos).toBe(1);

    // Clique direto no fundo (<dialog>) fecha o modal.
    dialog.dispatchEvent(new MouseEvent('click'));
    expect(fechamentos).toBe(2);

    // Evento cancel (Escape) chama preventDefault e emite fechar.
    const eventoCancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(eventoCancel);
    expect(eventoCancel.defaultPrevented).toBe(true);
    expect(fechamentos).toBe(3);
  });

  it('fecha o elemento dialog quando aberto volta para null', () => {
    fixture.componentRef.setInput('aberto', 'cuidados');
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.hasAttribute('open') || dialog.open).toBe(true);

    fixture.componentRef.setInput('aberto', null);
    fixture.detectChanges();

    expect(dialog.hasAttribute('open')).toBe(false);
    expect(fixture.nativeElement.querySelector('#titulo-modal-info')).toBeNull();
  });
});
