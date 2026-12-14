import { CurrencyPipe, registerLocaleData } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { Component, inject, LOCALE_ID, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminProdutoService,
  ProdutoAdmin,
  ProdutoAdminPayload,
} from './admin-produto.service';

// Registra o formato brasileiro (R$ 29,90) para o CurrencyPipe
registerLocaleData(localePt);

@Component({
  selector: 'app-admin',
  imports: [FormsModule, CurrencyPipe],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
})
export class Admin implements OnInit {
  private adminService = inject(AdminProdutoService);

  // Estado da listagem (carregando, lista, erro)
  produtos = signal<ProdutoAdmin[]>([]);
  carregando = signal(false);
  erroLista = signal('');

  // Estado do formulário único (criar quando editandoId é null, editar quando tem ID)
  editandoId = signal<number | null>(null);
  salvando = signal(false);
  erroFormulario = signal('');
  mensagemSucesso = signal('');

  // Estado de confirmação e bloqueio da exclusão
  confirmandoExclusaoId = signal<number | null>(null);
  excluindoId = signal<number | null>(null);
  erroAcao = signal('');

  // Campos ligados ao formulário com [(ngModel)]
  form = {
    nome: '',
    preco: null as number | null,
    imagemUrl: '',
    estoque: null as number | null,
  };

  ngOnInit(): void {
    this.carregarProdutos();
  }

  carregarProdutos(): void {
    this.carregando.set(true);
    this.erroLista.set('');

    this.adminService.listar().subscribe({
      next: (lista) => {
        this.produtos.set(lista);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.erroLista.set(
          this.extrairMensagemErro(err, 'Não foi possível carregar os produtos.')
        );
        this.carregando.set(false);
      },
    });
  }

  iniciarEdicao(produto: ProdutoAdmin): void {
    this.editandoId.set(produto.id);
    this.form = {
      nome: produto.nome,
      preco: produto.preco,
      imagemUrl: produto.imagemUrl ?? '',
      estoque: produto.estoque,
    };
    this.erroFormulario.set('');
    this.erroAcao.set('');
    this.mensagemSucesso.set('');
    this.confirmandoExclusaoId.set(null);
  }

  cancelarEdicao(): void {
    this.editandoId.set(null);
    this.limparFormulario();
    this.erroFormulario.set('');
  }

  salvar(): void {
    // Evita envios duplicados enquanto uma requisição já está em andamento
    if (this.salvando()) return;

    this.erroFormulario.set('');
    this.erroAcao.set('');
    this.mensagemSucesso.set('');

    const payload = this.montarPayloadValidado();
    if (!payload) return;

    this.salvando.set(true);
    const idAtual = this.editandoId();

    if (idAtual === null) {
      this.adminService.criar(payload).subscribe({
        next: (criado) => {
          this.produtos.update((lista) => [...lista, criado]);
          this.limparFormulario();
          this.mensagemSucesso.set('Produto cadastrado com sucesso.');
          this.salvando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.erroFormulario.set(
            this.extrairMensagemErro(err, 'Não foi possível cadastrar o produto.')
          );
          this.salvando.set(false);
        },
      });
    } else {
      this.adminService.atualizar(idAtual, payload).subscribe({
        next: (atualizado) => {
          this.produtos.update((lista) =>
            lista.map((item) => (item.id === atualizado.id ? atualizado : item))
          );
          this.editandoId.set(null);
          this.limparFormulario();
          this.mensagemSucesso.set('Produto atualizado com sucesso.');
          this.salvando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.erroFormulario.set(
            this.extrairMensagemErro(err, 'Não foi possível atualizar o produto.')
          );
          this.salvando.set(false);
        },
      });
    }
  }

  pedirConfirmacaoExclusao(id: number): void {
    this.erroAcao.set('');
    this.mensagemSucesso.set('');
    this.confirmandoExclusaoId.set(id);
  }

  cancelarExclusao(): void {
    this.confirmandoExclusaoId.set(null);
  }

  confirmarExclusao(produto: ProdutoAdmin): void {
    if (this.excluindoId() !== null) return;

    this.excluindoId.set(produto.id);
    this.erroAcao.set('');
    this.mensagemSucesso.set('');

    this.adminService.excluir(produto.id).subscribe({
      next: () => {
        // 204 No Content: remove o item da tabela e limpa edição se era o mesmo produto
        this.produtos.update((lista) => lista.filter((item) => item.id !== produto.id));
        if (this.editandoId() === produto.id) {
          this.cancelarEdicao();
        }
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
        this.mensagemSucesso.set('Produto excluído com sucesso.');
      },
      error: (err: HttpErrorResponse) => {
        // 409 Conflict: mantém a linha na tabela e orienta zerar o estoque
        if (err.status === 409) {
          this.erroAcao.set(
            err.error?.erro ??
              'Este produto já foi vendido e não pode ser excluído. Edite o produto e zere o estoque.'
          );
        } else {
          this.erroAcao.set(
            this.extrairMensagemErro(err, 'Não foi possível excluir o produto.')
          );
        }
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
      },
    });
  }

  // Valida todos os campos antes de chamar a API e retorna o DTO pronto
  private montarPayloadValidado(): ProdutoAdminPayload | null {
    const nome = this.form.nome.trim();
    if (!nome) {
      this.erroFormulario.set('Informe o nome do produto.');
      return null;
    }

    if (this.form.preco === null || (this.form.preco as unknown) === '') {
      this.erroFormulario.set('Informe um preço válido.');
      return null;
    }
    const preco = Number(this.form.preco);
    if (!Number.isFinite(preco) || preco < 0) {
      this.erroFormulario.set('O preço deve ser um número maior ou igual a zero.');
      return null;
    }

    if (this.form.estoque === null || (this.form.estoque as unknown) === '') {
      this.erroFormulario.set('Informe um estoque válido.');
      return null;
    }
    const estoque = Number(this.form.estoque);
    if (!Number.isInteger(estoque) || estoque < 0) {
      this.erroFormulario.set('O estoque deve ser um número inteiro maior ou igual a zero.');
      return null;
    }

    return {
      nome,
      preco,
      imagemUrl: this.form.imagemUrl.trim(),
      estoque,
    };
  }

  private limparFormulario(): void {
    this.form = {
      nome: '',
      preco: null,
      imagemUrl: '',
      estoque: null,
    };
  }

  private extrairMensagemErro(err: HttpErrorResponse, padrao: string): string {
    if (err.error?.erro) return err.error.erro;
    if (err.status === 401) return 'Sessão expirada. Faça login novamente.';
    if (err.status === 403) return 'Acesso permitido apenas para administradores.';
    return padrao;
  }
}
