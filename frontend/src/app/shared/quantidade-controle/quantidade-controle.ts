import { Component, model } from '@angular/core';
import { Produto } from '../../model/produto';

@Component({
  selector: 'app-quantidade-controle',
  imports: [],
  templateUrl: './quantidade-controle.html',
  styleUrl: './quantidade-controle.css',
})
export class QuantidadeControle {
  contador = model<number>(1);
  
  decrementar(){
    
    this.contador.set(Math.max(0,this.contador()-1));
    
  }

  incrementar(){
    this.contador.update(v => Math.min(99,v+1)); //quantidade controle é obsoleto com o layout novo.

  }
}
