// Componente da página institucional. Fornece ao template a lista de integrantes exibida em /sobre.

import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-sobre',
  imports: [RouterLink],
  templateUrl: './sobre.html',
  styleUrl: './sobre.css',
})
export class Sobre {
  readonly integrantes = ['Carol', 'Eric', 'Gabriel', 'Gustavo', 'Pedro'];
}
