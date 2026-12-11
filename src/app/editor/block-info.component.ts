import { Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { blockHelp } from '../transform/catalog/block-help';

const POPUP_WIDTH = 320;
const GAP = 8;

/** An (i) link to a transform type's documentation; hovering or focusing it shows a summary. */
@Component({
  selector: 'app-block-info',
  template: `
    @if (help(); as help) {
      <a
        #icon
        class="icon"
        data-testid="block-info"
        draggable="false"
        target="_blank"
        rel="noopener noreferrer"
        [attr.href]="help.url"
        [attr.aria-label]="help.label + ' documentation'"
        (mouseenter)="show()"
        (mouseleave)="hide()"
        (focus)="show()"
        (blur)="hide()"
        (click)="$event.stopPropagation()"
        (dblclick)="$event.stopPropagation()"
        (pointerdown)="$event.stopPropagation()"
        (dragstart)="$event.preventDefault(); $event.stopPropagation()"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.2v4M8 4.9v.1" />
        </svg>
      </a>
      @if (position(); as at) {
        <div class="popup" role="tooltip" data-testid="block-info-popup" [style.left.px]="at.x" [style.top.px]="at.y">
          <p class="title">{{ help.label }}</p>
          <p class="description">{{ help.description }}</p>
          @if (help.arguments.length) {
            <dl>
              @for (argument of help.arguments; track argument.name) {
                <dt>
                  <code>{{ argument.name }}</code>
                  @if (argument.required) {
                    <span class="required">required</span>
                  }
                </dt>
                <dd>{{ argument.text }}</dd>
              }
            </dl>
          }
          @if (help.variables) {
            <p class="note">Any other attribute is a variable, read as <code>$name</code> in its templates.</p>
          }
          @if (help.url) {
            <p class="link">Click the (i) for the full documentation.</p>
          }
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    .icon {
      display: inline-grid;
      place-items: center;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      color: #98a2b3;
      cursor: help;
    }

    .icon:hover,
    .icon:focus-visible {
      color: #0033a1;
      background: #eef4ff;
      outline: none;
    }

    svg {
      width: 15px;
      height: 15px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.4;
      stroke-linecap: round;
    }

    .popup {
      position: fixed;
      z-index: 1000;
      box-sizing: border-box;
      width: ${POPUP_WIDTH}px;
      max-height: calc(100vh - 16px);
      padding: 10px 12px;
      overflow: auto;
      border: 1px solid #d0d5dd;
      border-radius: 8px;
      background: #fff;
      box-shadow: 0 8px 24px rgb(16 24 40 / 16%);
      color: #344054;
      font-family: Inter, 'Segoe UI', system-ui, sans-serif;
      font-size: 12px;
      font-weight: 400;
      line-height: 1.45;
      text-align: left;
      white-space: normal;
      pointer-events: none;
    }

    p {
      margin: 0;
    }

    .title {
      color: #1d2939;
      font-size: 13px;
      font-weight: 600;
    }

    .description {
      margin-top: 2px;
    }

    dl {
      display: grid;
      gap: 2px;
      margin: 8px 0 0;
    }

    dt {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 4px;
    }

    dd {
      margin: 0;
      color: #667085;
    }

    code {
      color: #0033a1;
      font-family: Consolas, 'Courier New', monospace;
      font-size: 12px;
    }

    .required {
      color: #b54708;
      font-size: 11px;
    }

    .note,
    .link {
      margin-top: 8px;
      color: #667085;
    }

    .link {
      font-style: italic;
    }
  `,
})
export class BlockInfoComponent {
  readonly type = input.required<string>();

  protected readonly help = computed(() => blockHelp(this.type()));
  protected readonly position = signal<{ x: number; y: number } | null>(null);
  private readonly icon = viewChild<ElementRef<HTMLElement>>('icon');

  protected show(): void {
    const rect = this.icon()?.nativeElement.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const width = globalThis.innerWidth || POPUP_WIDTH * 2;
    const height = globalThis.innerHeight || 600;
    const right = rect.right + GAP;
    const x = right + POPUP_WIDTH <= width - GAP ? right : Math.max(GAP, rect.left - GAP - POPUP_WIDTH);
    const y = Math.min(Math.max(GAP, rect.top - 12), Math.max(GAP, height - 320));
    this.position.set({ x, y });
  }

  protected hide(): void {
    this.position.set(null);
  }
}
