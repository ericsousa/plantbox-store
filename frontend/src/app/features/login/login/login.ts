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
    const email = this.dadosLogin.email.trim();
    const senha = this.dadosLogin.senha;
    if (!email || !senha) {
      this.erroLogin.set('Informe e-mail e senha.');
      return;
    }

    this.erroLogin.set('');
    this.auth.login(email, senha).subscribe({
      next: () => this.router.navigate(['/produtos']),
      error: (e) => this.erroLogin.set(e.error?.erro ?? 'Não foi possível entrar.'),
    });
  }

  cadastrar(form: NgForm): void {
    if (form.invalid) return;
    const nome = this.dadosCadastro.nome.trim();
    const email = this.dadosCadastro.email.trim();
    const senha = this.dadosCadastro.senha;
    if (!nome || !email || !senha.trim()) {
      this.erroCadastro.set('Preencha nome, e-mail e senha.');
      return;
    }

    this.erroCadastro.set('');
    this.auth.cadastrar(nome, email, senha).subscribe({
      next: () => this.router.navigate(['/produtos']),
      error: (e) => this.erroCadastro.set(e.error?.erro ?? 'Não foi possível cadastrar.'),
    });
  }
}