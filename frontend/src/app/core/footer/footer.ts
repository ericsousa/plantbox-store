// Rodapé da loja. Solicita a abertura dos modais ao componente raiz e consulta a sessão para exibir o link administrativo.

import { Component, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class Footer {
  protected readonly auth = inject(AuthService);

  abrirCuidados = output<void>();
  abrirSobre = output<void>();
}
