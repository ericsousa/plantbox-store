import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  dadosLogin = { email: '', senha: '' };
  dadosCadastro = { nome: '', email: '', senha: '' };

  erroLogin = signal('');
  erroCadastro = signal('');

  entrar(form: NgForm): void {
    if (form.invalid) return;
    this.erroLogin.set('');
    this.auth.login(this.dadosLogin.email, this.dadosLogin.senha).subscribe({
      next: () => this.router.navigate(['/produtos']),
      error: (e) => this.erroLogin.set(e.error?.erro ?? 'Não foi possível entrar.'),
    });
  }

  cadastrar(form: NgForm): void {
    if (form.invalid) return;
    this.erroCadastro.set('');
    const d = this.dadosCadastro;
    this.auth.cadastrar(d.nome, d.email, d.senha).subscribe({
      next: () => this.router.navigate(['/produtos']),
      error: (e) => this.erroCadastro.set(e.error?.erro ?? 'Não foi possível cadastrar.'),
    });
  }
}