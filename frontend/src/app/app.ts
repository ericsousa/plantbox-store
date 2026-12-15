// Componente raiz. Mantém cabeçalho e rodapé entre navegações e centraliza o estado dos modais informativos.

import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './core/header/header';
import { Footer } from './core/footer/footer';
import {
  ModalInformativo,
  TipoModalInformativo,
} from './shared/modal-informativo/modal-informativo';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, ModalInformativo],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('PlantBox');

  // Controla qual modal informativo está aberto no momento (ou null quando fechado).
  protected readonly modalAberto = signal<TipoModalInformativo | null>(null);
}
