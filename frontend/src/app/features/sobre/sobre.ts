import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Página institucional com a história e a equipe do projeto PlantBox. */
@Component({
  selector: 'app-sobre',
  imports: [RouterLink],
  templateUrl: './sobre.html',
  styleUrl: './sobre.css',
})
export class Sobre {
  readonly integrantes = ['Carol', 'Eric', 'Gabriel', 'Gustavo', 'Pedro'];
}
