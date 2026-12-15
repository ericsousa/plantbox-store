// Componente de login e cadastro. Usa o AuthService e conduz o usuário ao catálogo ou de volta ao carrinho.

import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth/auth.service';

// Os dois formulários têm validações independentes e usam o mesmo serviço de sessão.
@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private rota = inject(ActivatedRoute);

  dadosLogin = { email: '', senha: '' };
  dadosCadastro = { nome: '', email: '', senha: '' };
  erroLogin = signal('');
  erroCadastro = signal('');

  // Evita que dois pedidos de autenticação concorram pela mesma sessão.
  enviando = signal<'login' | 'cadastro' | null>(null);

  get sessaoExpirada(): boolean {
    return this.rota.snapshot.queryParamMap.get('expirada') === '1';
  }

  get voltarAoCarrinho(): boolean {
    return this.rota.snapshot.queryParamMap.get('retorno') === 'carrinho';
  }

  /** Envia credenciais válidas ao AuthService, apresenta falhas no formulário de login e redireciona em caso de sucesso. */
  entrar(form: NgForm): void {
    if (this.enviando()) return;
    this.erroLogin.set('');
    if (form.invalid) return;

    this.enviando.set('login');
    this.auth.login(this.dadosLogin.email.trim(), this.dadosLogin.senha).subscribe({
      next: () => this.continuar(),
      error: (resposta) => {
        this.erroLogin.set(resposta.error?.erro ?? 'Não foi possível entrar. Tente novamente.');
        this.enviando.set(null);
      },
    });
  }

  /** Valida o formulário e os campos após remover espaços das extremidades. Em caso de sucesso, continua com a sessão criada pela API. */
  cadastrar(form: NgForm): void {
    if (this.enviando()) return;
    this.erroCadastro.set('');
    if (form.invalid) return;

    const nome = this.dadosCadastro.nome.trim();
    const email = this.dadosCadastro.email.trim();
    const senha = this.dadosCadastro.senha;
    if (nome.length < 2 || !senha.trim()) {
      this.erroCadastro.set('Confira seu nome e senha. Os campos não podem ter apenas espaços.');
      return;
    }

    this.enviando.set('cadastro');
    this.auth.cadastrar(nome, email, senha).subscribe({
      next: () => this.continuar(),
      error: (resposta) => {
        this.erroCadastro.set(resposta.error?.erro ?? 'Não foi possível criar a conta. Tente novamente.');
        this.enviando.set(null);
      },
    });
  }

  /** Escolhe a rota após a autenticação com base no parâmetro de retorno, limitado a carrinho ou catálogo. */
  private continuar(): void {
    // Voltar ao carrinho preserva a etapa em que o cliente precisa confirmar a compra.
    const destino = this.voltarAoCarrinho ? '/carrinho' : '/produtos';
    this.router.navigate([destino]);
  }
}
