import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { deleteTransform, ListedTransform, saveTransform } from '../tenant/isc-client';
import { TenantDeleteComponent, TransformRemoval } from '../tenant/tenant-delete.component';
import { TenantSession } from '../tenant/tenant-session';
import { TransformMeta } from '../transform/workspace/workspace';

type Confirming = 'replace' | 'rename' | null;
type SaveKind = 'replace' | 'create' | 'rename';

function field(transform: ListedTransform, key: string): unknown {
  const document = transform.document;
  return typeof document === 'object' && document !== null ? (document as Record<string, unknown>)[key] : undefined;
}

/** `base copy`, or `base copy 2` and so on, avoiding the names in `taken`. */
export function copyName(base: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((name) => name.toLowerCase()));
  const stem = `${base.trim() || 'Transform'} copy`;
  let candidate = stem;
  for (let index = 2; used.has(candidate.toLowerCase()); index += 1) {
    candidate = `${stem} ${index}`;
  }
  return candidate;
}

/**
 * Names, duplicates and saves the transform. ISC cannot rename a transform, so renaming one opened
 * from the tenant creates it under the new name and deletes the old one. Confirmations are shown in
 * place, since the plugin sandbox blocks `confirm()`.
 */
@Component({
  selector: 'app-transform-actions',
  imports: [TenantDeleteComponent],
  template: `
    <div class="row">
      <label class="name">
        <span>Name</span>
        <input
          type="text"
          data-testid="transform-name"
          spellcheck="false"
          [value]="draft()"
          (input)="draft.set($any($event.target).value)"
          (change)="commitName()"
        />
      </label>
      <button type="button" data-testid="duplicate" [disabled]="busy()" (click)="duplicate()">Duplicate</button>
    </div>

    @if (session.connection()) {
      <div class="row" data-testid="tenant-save">
        @if (blocked(); as reason) {
          <span class="hint">{{ reason }}</span>
        } @else if (confirming() === 'replace') {
          <span class="question">Replace “{{ name() }}” in the tenant?</span>
          <button type="button" class="primary" data-testid="tenant-save-confirm" (click)="save('replace')">Replace</button>
          <button type="button" (click)="confirming.set(null)">Cancel</button>
        } @else if (confirming() === 'rename') {
          <span class="question">
            Rename “{{ origin()?.name }}” to “{{ name() }}”? Identity profiles and transforms that use the old name will
            stop working.
          </span>
          <button type="button" class="primary" data-testid="tenant-rename-confirm" (click)="save('rename')">Rename</button>
          <button type="button" (click)="confirming.set(null)">Cancel</button>
        } @else if (existing()) {
          <button
            type="button"
            class="primary"
            data-testid="tenant-save-button"
            [disabled]="busy() || unchanged()"
            (click)="confirming.set('replace')"
          >
            {{ busy() ? 'Saving…' : 'Save to tenant' }}
          </button>
        } @else if (renamable()) {
          <button type="button" class="primary" data-testid="tenant-rename" [disabled]="busy()" (click)="confirming.set('rename')">
            {{ busy() ? 'Saving…' : 'Rename in tenant' }}
          </button>
          <button type="button" data-testid="tenant-create" [disabled]="busy()" (click)="save('create')">Save as a copy</button>
        } @else {
          <button type="button" class="primary" data-testid="tenant-create" [disabled]="busy()" (click)="save('create')">
            {{ busy() ? 'Saving…' : 'Create in tenant' }}
          </button>
        }
        @if (!confirming()) {
          @if (status(); as message) {
            <span class="hint" role="status">{{ message }}</span>
          } @else if (!blocked() && unchanged()) {
            <span class="hint">Same as in the tenant.</span>
          }
        }
      </div>
      @if (renamable()) {
        <app-tenant-delete [transform]="origin()!" (removed)="onRemoved($event)" />
      }
    } @else if (status(); as message) {
      <p class="hint" role="status">{{ message }}</p>
    }
    @if (error(); as message) {
      <p class="error" role="alert">{{ message }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13px;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .name {
      display: flex;
      flex: 1;
      align-items: center;
      gap: 6px;
      min-width: 0;
      color: #5b6b7f;
    }

    .name input {
      flex: 1;
      min-width: 0;
      padding: 4px 6px;
      border: 1px solid #c4cdd8;
      border-radius: 4px;
      color: #1d2733;
      font: inherit;
    }

    button {
      padding: 4px 10px;
      border: 1px solid #c4cdd8;
      border-radius: 4px;
      background: #fff;
      color: #1d2733;
      font: inherit;
      cursor: pointer;
    }

    button.primary {
      border-color: #0033a1;
      background: #0033a1;
      color: #fff;
    }

    button:disabled {
      opacity: 0.5;
      cursor: default;
    }

    p {
      margin: 0;
    }

    .hint {
      color: #5b6b7f;
    }

    .question {
      font-weight: 600;
    }

    .error {
      color: #b42318;
    }
  `,
})
export class TransformActionsComponent {
  /** The connected transform; null when no block is connected to the output or the JSON is not a transform. */
  readonly document = input<Record<string, unknown> | null>(null);
  readonly name = input('');
  readonly metaChange = output<TransformMeta>();

  protected readonly session = inject(TenantSession);
  protected readonly draft = signal('');
  protected readonly confirming = signal<Confirming>(null);
  protected readonly busy = signal(false);
  protected readonly status = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Set while this component changes the document, so the change keeps the message it shows. */
  private keepMessages = false;

  private readonly trimmed = computed(() => this.name().trim());
  /** The tenant transform the document was opened from or last saved as. */
  protected readonly origin = computed<ListedTransform | null>(() => {
    const id = this.document()?.['id'];
    return typeof id === 'string' ? (this.session.transforms().find((item) => item.id === id) ?? null) : null;
  });
  protected readonly existing = computed<ListedTransform | null>(() => {
    const name = this.trimmed().toLowerCase();
    return this.session.transforms().find((item) => item.name.toLowerCase() === name) ?? null;
  });
  protected readonly renamable = computed(() => {
    const origin = this.origin();
    return !!origin && field(origin, 'internal') !== true;
  });
  protected readonly blocked = computed(() => {
    const document = this.document();
    const existing = this.existing();
    if (!document) {
      return 'Connect a block to out to save the transform in the tenant.';
    }
    if (!this.trimmed()) {
      return 'Give the transform a name to save it in the tenant.';
    }
    if (existing && field(existing, 'internal') === true) {
      return `“${existing.name}” is built into Identity Security Cloud and cannot be changed. Duplicate it to save a copy.`;
    }
    if (existing && existing.type !== document['type']) {
      return `“${existing.name}” is a ${existing.type} transform in the tenant, and its type cannot change. Rename or duplicate it to save a new one.`;
    }
    return null;
  });
  protected readonly unchanged = computed(() => {
    const existing = this.existing();
    return (
      !!existing &&
      JSON.stringify(field(existing, 'attributes') ?? {}) === JSON.stringify(this.document()?.['attributes'] ?? {})
    );
  });

  constructor() {
    effect(() => {
      const name = this.name();
      untracked(() => this.draft.set(name));
    });
    effect(() => {
      this.document();
      this.name();
      untracked(() => {
        this.confirming.set(null);
        if (this.keepMessages) {
          this.keepMessages = false;
          return;
        }
        this.error.set(null);
        this.status.set(null);
      });
    });
  }

  protected commitName(): void {
    const name = this.draft().trim();
    if (!name) {
      this.draft.set(this.name());
      return;
    }
    if (name !== this.name()) {
      this.metaChange.emit({ name });
    }
  }

  protected duplicate(): void {
    const name = copyName(this.trimmed(), this.session.transforms().map((item) => item.name));
    this.change({ name, id: null });
    this.status.set(
      this.session.connection()
        ? `This is now a copy named “${name}”. Create it in the tenant to save it.`
        : `This is now a copy named “${name}”.`,
    );
  }

  protected async save(kind: SaveKind): Promise<void> {
    const document = this.document();
    if (!document || this.blocked()) {
      return;
    }
    const existing = this.existing();
    const origin = this.origin();
    this.confirming.set(null);
    this.busy.set(true);
    this.error.set(null);
    this.status.set(null);
    try {
      const connection = await this.session.current();
      if (!connection) {
        throw new Error('The tenant is no longer connected.');
      }
      const transport = this.session.transport();
      const body = { ...document, name: this.trimmed() };
      const targetId = kind === 'replace' ? (existing?.id ?? null) : null;
      const saved = await saveTransform(connection.apiBase, connection.token, body, targetId, transport);
      this.remember(saved, null);
      let message = kind === 'replace' ? `Saved “${saved.name}”.` : `Created “${saved.name}”.`;
      if (kind === 'rename' && origin) {
        try {
          await deleteTransform(connection.apiBase, connection.token, origin.id, transport);
          this.remember(null, origin.id);
          message = `Renamed “${origin.name}” to “${saved.name}”.`;
        } catch (failure) {
          this.error.set(`Created “${saved.name}”, but “${origin.name}” was kept: ${messageOf(failure)}`);
          message = '';
        }
      }
      this.change({ id: saved.id });
      this.status.set(message || null);
    } catch (failure) {
      this.error.set(messageOf(failure));
    } finally {
      this.busy.set(false);
    }
  }

  /** The editor keeps the transform, now unsaved, so it can be created again. */
  protected onRemoved(removal: TransformRemoval): void {
    this.change({ id: null });
    this.status.set(
      removal.keptAs
        ? `“${removal.name}” is now “${removal.keptAs}” in the tenant. The editor still has it, unsaved.`
        : `Deleted “${removal.name}” from the tenant. The editor still has it: Create in tenant would restore it.`,
    );
  }

  private change(meta: TransformMeta): void {
    const id = this.document()?.['id'];
    const renamed = meta.name !== undefined && meta.name !== this.name();
    const reassigned = meta.id !== undefined && (meta.id ?? undefined) !== id;
    if (renamed || reassigned) {
      this.keepMessages = true;
      this.metaChange.emit(meta);
    }
  }

  /** Keeps the session's list of tenant transforms in step with a save or a deletion. */
  private remember(saved: ListedTransform | null, deletedId: string | null): void {
    this.session.transforms.update((items) =>
      [...items.filter((item) => item.id !== saved?.id && item.id !== deletedId), ...(saved ? [saved] : [])].sort(
        (left, right) => left.name.localeCompare(right.name),
      ),
    );
  }
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}
