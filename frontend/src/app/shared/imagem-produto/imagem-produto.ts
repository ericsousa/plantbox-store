// Escolhe a imagem de uma planta na vitrine, no carrinho e no histórico. Recorre a uma ilustração local quando necessário.

import { Component, computed, input } from '@angular/core';

// As ilustrações acompanham a loja, inclusive quando o cadastro antigo aponta para placehold.co.
const ilustracoes: Record<string, string> = {
  samambaia: 'samambaia', suculenta: 'suculenta', jiboia: 'jiboia',
  'orquídea': 'orquidea', orquidea: 'orquidea', cacto: 'cacto',
  'espada-de-são-jorge': 'espada', 'espada-de-sao-jorge': 'espada', juniperu: 'juniperu',
};

@Component({
  selector: 'app-imagem-produto',
  template: `<img [src]="origem()" [alt]="nome()" (error)="usarIlustracao($event)" />`,
  styles: `
    :host {display:block; overflow:hidden; background: #e8eee2; border-radius:12px}
    img {width:100%;height:100%;object-fit:contain;display:block}
  `,
})
export class ImagemProduto {
  nome = input.required<string>();
  imagemUrl = input('');
  private local = computed(() => {
    const chave = this.nome().trim().toLowerCase();
    const arquivo = Object.hasOwn(ilustracoes, chave) ? ilustracoes[chave] : 'planta';
    return 'Imagens/produtos/' + arquivo + '.svg';
  });

  origem = computed(() => {
    const url = this.imagemUrl()?.trim();
    if (!url || url.includes('placehold.co/')) return this.local();
    return url;
  });

  /** Responde ao evento de erro trocando a imagem cadastrada por uma ilustração local. */
  usarIlustracao(evento: Event): void {
    const imagem = evento.target as HTMLImageElement;
    // Uma falha da própria ilustração não pode provocar uma sequência de novas tentativas.
    if (imagem.getAttribute('src') !== this.local()) imagem.src = this.local();
  }
}
