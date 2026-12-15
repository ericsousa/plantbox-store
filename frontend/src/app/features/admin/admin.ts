import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DadosProduto, Produto } from '../../model/produto';
import { ImagemProduto } from '../../shared/imagem-produto/imagem-produto';
import { ProdutoService } from '../produtos/services/produto.service';

@Component({
  selector: 'app-admin',
  imports: [FormsModule, CurrencyPipe, ImagemProduto],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin implements OnInit {
  private produtoService = inject(ProdutoService);

  // Estado da listagem de produtos (carregando, lista e erro)
  produtos = signal<Produto[]>([]);
  carregando = signal(false);
  erroLista = signal('');

  // Estado do formulário único (cria quando editandoId é null; edita quando tem ID)
  editandoId = signal<number | null>(null);
  salvando = signal(false);
  erroFormulario = signal('');
  mensagemSucesso = signal('');

  // Estado de confirmação inline e bloqueio durante a exclusão
  confirmandoExclusaoId = signal<number | null>(null);
  excluindoId = signal<number | null>(null);
  erroAcao = signal('');

  // Estoque visto ao abrir a edição para evitar sobrescrever vendas simultâneas
  private estoqueOriginal = 0;

  // Campos ligados ao formulário via [(ngModel)]
  form = {
    nome: '',
    preco: null as number | null,
    estoque: null as number | null,
    imagemUrl: '',
  };

  ngOnInit(): void {
    this.carregarProdutos();
  }

  carregarProdutos(): void {
    this.carregando.set(true);
    this.erroLista.set('');

    this.produtoService.listar().subscribe({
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

  iniciarEdicao(produto: Produto): void {
    this.editandoId.set(produto.id);
    this.estoqueOriginal = produto.estoque;
    this.form = {
      nome: produto.nome,
      preco: produto.preco,
      estoque: produto.estoque,
      imagemUrl: produto.imagemUrl ?? '',
    };
    this.erroFormulario.set('');
    this.erroAcao.set('');
    this.mensagemSucesso.set('');
    this.confirmandoExclusaoId.set(null);
  }

  cancelarEdicao(): void {
    this.editandoId.set(null);
    this.estoqueOriginal = 0;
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
      this.produtoService.criar(payload).subscribe({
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
      this.produtoService.atualizar(idAtual, payload, this.estoqueOriginal).subscribe({
        next: (atualizado) => {
          this.produtos.update((lista) =>
            lista.map((item) => (item.id === atualizado.id ? atualizado : item))
          );
          this.editandoId.set(null);
          this.estoqueOriginal = 0;
          this.limparFormulario();
          this.mensagemSucesso.set('Produto atualizado com sucesso.');
          this.salvando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          // 409 com ESTOQUE_ALTERADO: alguém comprou ou alterou o estoque durante a edição.
          // Encerramos o modo de edição e recarregamos a lista para evitar reenviar o estoque antigo.
          if (err.status === 409 && err.error?.codigo === 'ESTOQUE_ALTERADO') {
            this.editandoId.set(null);
            this.estoqueOriginal = 0;
            this.limparFormulario();
            this.erroFormulario.set(
              this.extrairMensagemErro(
                err,
                'O estoque deste produto foi alterado durante a edição. Confira a lista atualizada e abra a edição novamente.'
              )
            );
            this.carregarProdutos();
          } else {
            this.erroFormulario.set(
              this.extrairMensagemErro(err, 'Não foi possível atualizar o produto.')
            );
          }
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

  confirmarExclusao(produto: Produto): void {
    if (this.excluindoId() !== null) return;

    this.excluindoId.set(produto.id);
    this.erroAcao.set('');
    this.mensagemSucesso.set('');

    this.produtoService.excluir(produto.id).subscribe({
      next: () => {
        // 204 No Content: remove o item da tabela e limpa a edição se era o mesmo produto
        this.produtos.update((lista) => lista.filter((item) => item.id !== produto.id));
        if (this.editandoId() === produto.id) {
          this.cancelarEdicao();
        }
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
        this.mensagemSucesso.set('Produto excluído com sucesso.');
      },
      error: (err: HttpErrorResponse) => {
        // 409 Conflict: mantém o produto na tabela e orienta zerar o estoque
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

  // Valida todos os campos do formulário antes de enviar a requisição à API
  private montarPayloadValidado(): DadosProduto | null {
    const nome = this.form.nome.trim();
    if (!nome) {
      this.erroFormulario.set('Informe o nome do produto.');
      return null;
    }
    if (nome.length > 150) {
      this.erroFormulario.set('O nome do produto deve ter no máximo 150 caracteres.');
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
    if (Math.round(preco * 100) / 100 !== preco) {
      this.erroFormulario.set('O preço deve ter no máximo 2 casas decimais.');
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
      estoque: null,
      imagemUrl: '',
    };
  }

  private extrairMensagemErro(err: HttpErrorResponse, padrao: string): string {
    if (typeof err.error?.erro === 'string' && err.error.erro.trim()) {
      return err.error.erro;
    }
    if (err.status === 0) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
    if (err.status === 401) return 'Sessão expirada. Faça login novamente.';
    if (err.status === 403) return 'Acesso permitido apenas para administradores.';
    return padrao;
  }
}
