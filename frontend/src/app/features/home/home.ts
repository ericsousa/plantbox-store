// Componente da rota inicial. Delega a vitrine ao ListaProdutos, também usado na rota /produtos.

import { Component } from '@angular/core';
import { ListaProdutos } from '../produtos/lista-produtos/lista-produtos';

@Component({
  selector: 'app-home',
  imports: [ListaProdutos],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}
