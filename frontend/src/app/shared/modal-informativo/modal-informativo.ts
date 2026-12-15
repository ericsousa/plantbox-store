// Diálogo compartilhado pelo cabeçalho e rodapé. O componente raiz escolhe o conteúdo e recebe a solicitação de fechamento.

import { Component, ElementRef, effect, inject, input, output, viewChild } from '@angular/core';
import { Router } from '@angular/router';

export type TipoModalInformativo = 'cuidados' | 'sobre';

/**
 * Modal nativo (<dialog>) para exibir o "Guia de cuidados" ou "Sobre a PlantBox"
 * a partir do cabeçalho ou do rodapé sem tirar o cliente da página atual.
 */
@Component({
  selector: 'app-modal-informativo',
  template: `
    <dialog
      #dialogo
      class="modal-info"
      [attr.aria-labelledby]="aberto() ? 'titulo-modal-info' : null"
      (click)="aoClicarFundo($event)"
      (cancel)="aoCancelar($event)"
    >
      <div class="conteudo-modal">
        <button
          type="button"
          class="btn-fechar"
          aria-label="Fechar"
          (click)="fecharModal()"
        >
          &times;
        </button>

        @if (aberto() === 'cuidados') {
          <h2 id="titulo-modal-info">Guia de cuidados</h2>
          <p>
            Comece observando por quanto tempo o sol bate no lugar escolhido. Depois, toque a terra
            antes de regar.
          </p>

          <h3>Samambaia e jiboia</h3>
          <p>
            Prefira luz indireta. Mantenha a terra da samambaia levemente úmida. Para a jiboia,
            espere a superfície secar entre as regas.
          </p>

          <h3>Cacto e suculenta</h3>
          <p>
            Escolha um canto bem iluminado e um vaso com furos. Espere a terra secar por completo
            antes da próxima rega.
          </p>

          <h3>Orquídea</h3>
          <p>
            Observe o substrato entre as raízes. Se ainda estiver úmido, espere. Ao regar, deixe a
            água escorrer e esvazie o pratinho.
          </p>

          <h3>Espada-de-São-Jorge</h3>
          <p>
            Ela tolera meia-sombra. Regue quando o solo estiver seco e evite deixar água acumulada na
            base das folhas.
          </p>
        } @else if (aberto() === 'sobre') {
          <h2 id="titulo-modal-info">Sobre a PlantBox</h2>
          <p>
            Uma samambaia no alto da estante muda o desenho da sala. Uma pequena suculenta já dá
            outra cara à mesa de trabalho. A PlantBox nasceu da ideia de ajudar você a encontrar uma
            planta para o espaço que tem.
          </p>

          <h3>Da sala de aula à vitrine</h3>
          <p>
            Somos cinco estudantes do IFSP. Criamos a PlantBox na disciplina de Técnicas de
            Programação I para explorar o caminho de uma compra, desde a escolha da planta até o
            registro do pedido.
          </p>

          <h3>Quem fez</h3>
          <p>Carol, Eric, Gabriel, Gustavo e Pedro.</p>

          <button
            type="button"
            class="btn btn-primario btn-largo acao-modal"
            (click)="conhecerPlantas()"
          >
            Conhecer as plantas
          </button>
        }
      </div>
    </dialog>
  `,
  styles: `
    .modal-info {
      width: min(440px, 92vw);
      max-height: 90vh;
      overflow: auto;
      padding: 0;
      border: none;
      border-radius: 20px;
      background: var(--fundo);
      color: var(--texto);
      box-shadow: 0 20px 50px rgba(18, 39, 27, 0.22);
    }

    .modal-info::backdrop {
      background: rgba(18, 39, 27, 0.42);
    }

    .conteudo-modal {
      position: relative;
      padding: 26px 24px 24px;
    }

    .btn-fechar {
      position: absolute;
      top: 12px;
      right: 12px;
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: 50%;
      background: var(--fundo);
      color: var(--verde-escuro);
      font-size: 24px;
      line-height: 1;
      cursor: pointer;
    }

    .btn-fechar:hover {
      background: #e2ebdf;
    }

    h2 {
      margin: 4px 36px 12px 0;
      font-size: 28px;
    }

    h3 {
      margin: 18px 0 6px;
      font-size: 1rem;
      font-weight: 600;
      color: var(--verde-escuro);
    }

    p {
      margin: 10px 0;
      font-size: 0.92rem;
      line-height: 1.55;
      color: var(--texto-suave);
    }

    .acao-modal {
      margin-top: 20px;
    }
  `,
})
export class ModalInformativo {
  aberto = input<TipoModalInformativo | null>(null);
  fechar = output<void>();

  // viewChild acompanha a referência do template para o elemento nativo que abre e fecha o diálogo.
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly router = inject(Router);

  constructor() {
    // Mantém o elemento <dialog> sincronizado com o valor recebido pelo input "aberto".
    effect(() => {
      const tipo = this.aberto();
      const elemento = this.dialogo()?.nativeElement;
      if (!elemento) return;

      if (tipo) {
        if (!elemento.open) {
          // Verifica se showModal existe para evitar erro em testes (JSDOM/Vitest).
          if (typeof elemento.showModal === 'function') {
            elemento.showModal();
          } else {
            elemento.setAttribute('open', '');
          }
        }
        elemento.scrollTop = 0;
      } else if (elemento.open || elemento.hasAttribute('open')) {
        if (typeof elemento.close === 'function') {
          elemento.close();
        } else {
          elemento.removeAttribute('open');
        }
      }
    });
  }

  /** Emite a solicitação de fechamento para o componente que controla o estado do modal. */
  protected fecharModal(): void {
    this.fechar.emit();
  }

  /** Distingue um clique no fundo do diálogo de um clique que veio de um de seus elementos internos. */
  protected aoClicarFundo(evento: MouseEvent): void {
    const elemento = this.dialogo()?.nativeElement;
    // Só fecha quando o clique acontece diretamente no fundo (backdrop) do <dialog>.
    if (elemento && evento.target === elemento) {
      this.fechar.emit();
    }
  }

  /** Trata a tecla Escape pelo evento cancel do diálogo e mantém o estado sincronizado com o componente pai. */
  protected aoCancelar(evento: Event): void {
    // Evita o fechamento fora do controle do Angular quando o usuário aperta Escape.
    evento.preventDefault();
    this.fechar.emit();
  }

  /** Solicita o fechamento do diálogo e navega até o catálogo. */
  protected conhecerPlantas(): void {
    this.fechar.emit();
    this.router.navigate(['/produtos']);
  }
}
