import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth/auth.service';
import { DadosProduto, Produto } from '../../model/produto';
import { ImagemProduto } from '../../shared/imagem-produto/imagem-produto';
import {
  formatarStatusPedido,
  normalizarStatusPedido,
  PedidoAdmin,
  PedidoService,
  StatusPedidoAtualizacao,
} from '../pedidos/services/pedido.service';
import { ProdutoService } from '../produtos/services/produto.service';
import {
  PapelUsuario,
  UsuarioAdmin,
  UsuarioAdminService,
} from './services/usuario-admin.service';

export type AbaAdmin = 'produtos' | 'pedidos' | 'usuarios';

@Component({
  selector: 'app-admin',
  imports: [FormsModule, CurrencyPipe, DatePipe, ImagemProduto],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin implements OnInit {
  private auth = inject(AuthService);
  private produtoService = inject(ProdutoService);
  private pedidoService = inject(PedidoService);
  private usuarioAdminService = inject(UsuarioAdminService);

  // Controle das abas do painel (sem alterar rotas do Angular)
  abaAtiva = signal<AbaAdmin>('produtos');

  // --- Aba Produtos ---
  produtos = signal<Produto[]>([]);
  carregando = signal(false);
  erroLista = signal('');

  // Formulário único (cria quando editandoId é null; edita quando tem ID)
  editandoId = signal<number | null>(null);
  salvando = signal(false);
  erroFormulario = signal('');
  mensagemSucesso = signal('');

  // Confirmação inline e bloqueio durante a exclusão de produto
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

  // --- Aba Pedidos ---
  pedidos = signal<PedidoAdmin[]>([]);
  carregandoPedidos = signal(false);
  erroPedidos = signal('');
  erroAcaoPedido = signal('');
  mensagemSucessoPedido = signal('');
  atualizandoPedidoId = signal<number | null>(null);
  confirmandoCancelamentoPedidoId = signal<number | null>(null);
  private pedidosCarregados = false;

  // --- Aba Usuários ---
  usuarios = signal<UsuarioAdmin[]>([]);
  carregandoUsuarios = signal(false);
  erroUsuarios = signal('');
  erroAcaoUsuario = signal('');
  mensagemSucessoUsuario = signal('');
  alterandoUsuarioId = signal<number | null>(null);
  confirmandoAlteracaoUsuario = signal<{ id: number; novoPapel: PapelUsuario } | null>(null);
  confirmandoExclusaoUsuarioId = signal<number | null>(null);
  excluindoUsuarioId = signal<number | null>(null);
  private usuariosCarregados = false;

  ngOnInit(): void {
    this.carregarProdutos();
  }

  selecionarAba(aba: AbaAdmin): void {
    this.abaAtiva.set(aba);

    if (aba === 'pedidos' && !this.pedidosCarregados && !this.carregandoPedidos()) {
      this.carregarPedidos();
    } else if (aba === 'usuarios' && !this.usuariosCarregados && !this.carregandoUsuarios()) {
      this.carregarUsuarios();
    }
  }

  // =========================================================================
  // Aba Produtos (CRUD preservado — exibe todos os produtos, inclusive estoque 0)
  // =========================================================================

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
          this.extrairMensagemErro(err, 'Não foi possível carregar os produtos.'),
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
            this.extrairMensagemErro(err, 'Não foi possível cadastrar o produto.'),
          );
          this.salvando.set(false);
          this.tratarSessaoAdminRevogada(err);
        },
      });
    } else {
      this.produtoService.atualizar(idAtual, payload, this.estoqueOriginal).subscribe({
        next: (atualizado) => {
          this.produtos.update((lista) =>
            lista.map((item) => (item.id === atualizado.id ? atualizado : item)),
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
                'O estoque deste produto foi alterado durante a edição. Confira a lista atualizada e abra a edição novamente.',
              ),
            );
            this.carregarProdutos();
          } else {
            this.erroFormulario.set(
              this.extrairMensagemErro(err, 'Não foi possível atualizar o produto.'),
            );
          }
          this.salvando.set(false);
          this.tratarSessaoAdminRevogada(err);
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
              'Este produto já foi vendido e não pode ser excluído. Edite o produto e zere o estoque.',
          );
        } else {
          this.erroAcao.set(
            this.extrairMensagemErro(err, 'Não foi possível excluir o produto.'),
          );
        }
        this.confirmandoExclusaoId.set(null);
        this.excluindoId.set(null);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  // =========================================================================
  // Aba Pedidos (PENDENTE -> ENVIADO -> ENTREGUE ou PENDENTE -> CANCELADO)
  // =========================================================================

  carregarPedidos(): void {
    this.carregandoPedidos.set(true);
    this.erroPedidos.set('');
    this.erroAcaoPedido.set('');
    this.confirmandoCancelamentoPedidoId.set(null);

    this.pedidoService.listarTodosAdmin().subscribe({
      next: (lista) => {
        this.pedidos.set(lista);
        this.pedidosCarregados = true;
        this.carregandoPedidos.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.erroPedidos.set(
          this.extrairMensagemErro(err, 'Não foi possível carregar os pedidos.'),
        );
        this.carregandoPedidos.set(false);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  statusPedidoFormatado(status: string): string {
    return formatarStatusPedido(status);
  }

  statusPedidoNormalizado(status: string): string {
    return normalizarStatusPedido(status);
  }

  pedirConfirmacaoCancelamentoPedido(id: number): void {
    this.erroAcaoPedido.set('');
    this.mensagemSucessoPedido.set('');
    this.confirmandoCancelamentoPedidoId.set(id);
  }

  desistirCancelamentoPedido(): void {
    this.confirmandoCancelamentoPedidoId.set(null);
  }

  atualizarStatusPedido(pedido: PedidoAdmin, novoStatus: StatusPedidoAtualizacao): void {
    if (this.atualizandoPedidoId() !== null) return;

    this.atualizandoPedidoId.set(pedido.id);
    this.erroAcaoPedido.set('');
    this.mensagemSucessoPedido.set('');

    if (novoStatus !== 'CANCELADO') {
      this.confirmandoCancelamentoPedidoId.set(null);
    }

    this.pedidoService.atualizarStatus(pedido.id, novoStatus).subscribe({
      next: (resposta) => {
        this.pedidos.update((lista) =>
          lista.map((item) =>
            item.id === resposta.id ? { ...item, status: resposta.status } : item,
          ),
        );
        this.confirmandoCancelamentoPedidoId.set(null);
        this.atualizandoPedidoId.set(null);

        if (normalizarStatusPedido(resposta.status) === 'CANCELADO') {
          this.mensagemSucessoPedido.set(
            `Pedido #${resposta.id} cancelado. O estoque dos produtos foi atualizado pelo estorno.`,
          );
          // Recarrega a lista de produtos para refletir o estoque estornado
          this.carregarProdutos();
        } else {
          this.mensagemSucessoPedido.set(
            `Status do pedido #${resposta.id} atualizado para ${formatarStatusPedido(resposta.status)}.`,
          );
        }
      },
      error: (err: HttpErrorResponse) => {
        this.erroAcaoPedido.set(
          this.extrairMensagemErro(err, 'Não foi possível atualizar o status do pedido.'),
        );
        this.confirmandoCancelamentoPedidoId.set(null);
        this.atualizandoPedidoId.set(null);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  // =========================================================================
  // Aba Usuários (listar, promover cliente para admin e rebaixar outro admin)
  // =========================================================================

  carregarUsuarios(): void {
    this.carregandoUsuarios.set(true);
    this.erroUsuarios.set('');
    this.erroAcaoUsuario.set('');
    this.confirmandoAlteracaoUsuario.set(null);
    this.confirmandoExclusaoUsuarioId.set(null);

    this.usuarioAdminService.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.usuariosCarregados = true;
        this.carregandoUsuarios.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.erroUsuarios.set(
          this.extrairMensagemErro(err, 'Não foi possível carregar os usuários.'),
        );
        this.carregandoUsuarios.set(false);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  ehUsuarioLogado(usuario: UsuarioAdmin): boolean {
    const atual = this.auth.usuario();
    return atual !== null && atual.id === usuario.id;
  }

  ehCliente(usuario: UsuarioAdmin): boolean {
    return usuario.role.trim().toLowerCase() === 'cliente';
  }

  ehAdmin(usuario: UsuarioAdmin): boolean {
    return usuario.role.trim().toLowerCase() === 'admin';
  }

  papelFormatado(role: string): string {
    const normalizado = role.trim().toLowerCase();
    if (normalizado === 'admin') return 'Administrador';
    if (normalizado === 'cliente') return 'Cliente';
    return role;
  }

  estaConfirmandoUsuario(id: number, novoPapel: PapelUsuario): boolean {
    const pendente = this.confirmandoAlteracaoUsuario();
    return pendente !== null && pendente.id === id && pendente.novoPapel === novoPapel;
  }

  pedirConfirmacaoAlteracaoPapel(usuario: UsuarioAdmin, novoPapel: PapelUsuario): void {
    if (this.ehUsuarioLogado(usuario)) return;
    this.erroAcaoUsuario.set('');
    this.mensagemSucessoUsuario.set('');
    this.confirmandoExclusaoUsuarioId.set(null);
    this.confirmandoAlteracaoUsuario.set({ id: usuario.id, novoPapel });
  }

  cancelarAlteracaoPapel(): void {
    this.confirmandoAlteracaoUsuario.set(null);
  }

  confirmarAlteracaoPapel(usuario: UsuarioAdmin, novoPapel: PapelUsuario): void {
    if (
      this.alterandoUsuarioId() !== null ||
      this.excluindoUsuarioId() !== null ||
      this.ehUsuarioLogado(usuario)
    ) {
      return;
    }
    if (novoPapel === 'admin' && !this.ehCliente(usuario)) return;
    if (novoPapel === 'cliente' && !this.ehAdmin(usuario)) return;

    this.alterandoUsuarioId.set(usuario.id);
    this.erroAcaoUsuario.set('');
    this.mensagemSucessoUsuario.set('');

    this.usuarioAdminService.alterarPapel(usuario.id, novoPapel).subscribe({
      next: (atualizado) => {
        this.usuarios.update((lista) =>
          lista.map((item) => (item.id === atualizado.id ? atualizado : item)),
        );
        this.confirmandoAlteracaoUsuario.set(null);
        this.alterandoUsuarioId.set(null);

        if (novoPapel === 'admin') {
          this.mensagemSucessoUsuario.set(
            `${atualizado.nome} foi promovido para administrador. Avise que o usuário precisa fazer login novamente para usar as novas permissões.`,
          );
        } else {
          this.mensagemSucessoUsuario.set(
            `${atualizado.nome} foi rebaixado para cliente. O acesso administrativo será revogado na próxima solicitação.`,
          );
        }
      },
      error: (err: HttpErrorResponse) => {
        const mensagemPadrao =
          novoPapel === 'admin'
            ? 'Não foi possível promover o usuário.'
            : 'Não foi possível rebaixar o administrador.';
        this.erroAcaoUsuario.set(this.extrairMensagemErro(err, mensagemPadrao));
        this.confirmandoAlteracaoUsuario.set(null);
        this.alterandoUsuarioId.set(null);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  pedirConfirmacaoExclusaoUsuario(usuario: UsuarioAdmin): void {
    if (this.ehUsuarioLogado(usuario)) return;
    this.erroAcaoUsuario.set('');
    this.mensagemSucessoUsuario.set('');
    this.confirmandoAlteracaoUsuario.set(null);
    this.confirmandoExclusaoUsuarioId.set(usuario.id);
  }

  cancelarExclusaoUsuario(): void {
    this.confirmandoExclusaoUsuarioId.set(null);
  }

  confirmarExclusaoUsuario(usuario: UsuarioAdmin): void {
    if (
      this.excluindoUsuarioId() !== null ||
      this.alterandoUsuarioId() !== null ||
      this.ehUsuarioLogado(usuario)
    ) {
      return;
    }

    this.excluindoUsuarioId.set(usuario.id);
    this.erroAcaoUsuario.set('');
    this.mensagemSucessoUsuario.set('');

    this.usuarioAdminService.excluir(usuario.id).subscribe({
      next: () => {
        this.usuarios.update((lista) => lista.filter((item) => item.id !== usuario.id));
        this.confirmandoExclusaoUsuarioId.set(null);
        this.excluindoUsuarioId.set(null);
        this.mensagemSucessoUsuario.set(`Usuário ${usuario.nome} excluído com sucesso.`);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 409) {
          this.erroAcaoUsuario.set(
            err.error?.erro ?? 'Este usuário possui pedidos e não pode ser excluído.',
          );
        } else {
          this.erroAcaoUsuario.set(
            this.extrairMensagemErro(err, 'Não foi possível excluir o usuário.'),
          );
        }
        this.confirmandoExclusaoUsuarioId.set(null);
        this.excluindoUsuarioId.set(null);
        this.tratarSessaoAdminRevogada(err);
      },
    });
  }

  // =========================================================================
  // Helpers privados
  // =========================================================================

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

  private tratarSessaoAdminRevogada(err: HttpErrorResponse): void {
    if (err.status !== 403) return;

    // Limpa dados administrativos em memória e revoga o acesso local para não manter /admin aberto.
    this.pedidos.set([]);
    this.usuarios.set([]);
    this.pedidosCarregados = false;
    this.usuariosCarregados = false;
    this.confirmandoCancelamentoPedidoId.set(null);
    this.confirmandoAlteracaoUsuario.set(null);
    this.confirmandoExclusaoUsuarioId.set(null);

    if (this.auth.ehAdmin()) {
      this.auth.revogarAcessoAdmin();
    }
  }
}
