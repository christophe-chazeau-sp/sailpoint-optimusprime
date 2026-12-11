import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { deleteTransform, listIdentityProfiles, ListedTransform, saveTransform } from './isc-client';
import { TenantSession } from './tenant-session';
import { profileUses, TransformUse, transformUses } from './transform-uses';

/** How the tenant transform went away: deleted, or kept under another name. */
export interface TransformRemoval {
  name: string;
  keptAs: string | null;
}

/** `name (deleted 2026-12-10)`, numbered when that name is taken. */
export function deletedName(name: string, taken: Iterable<string>, today = new Date()): string {
  const used = new Set([...taken].map((item) => item.toLowerCase()));
  const stem = `${name} (deleted ${today.toISOString().slice(0, 10)})`;
  let candidate = stem;
  for (let index = 2; used.has(candidate.toLowerCase()); index += 1) {
    candidate = `${stem} ${index}`;
  }
  return candidate;
}

/** A file name for the transform, without characters that file systems refuse. */
export function backupFileName(name: string): string {
  return `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'transform'}.json`;
}

/**
 * Deletes a tenant transform from a dialog that lists what still uses it. It offers to download
 * the tenant's copy first, or to keep it under a "deleted" name instead, and asks for the name to be
 * typed before deleting for good.
 */
@Component({
  selector: 'app-tenant-delete',
  templateUrl: './tenant-delete.component.html',
  styleUrl: './tenant-delete.component.scss',
})
export class TenantDeleteComponent {
  readonly transform = input.required<ListedTransform>();
  readonly removed = output<TransformRemoval>();

  private readonly session = inject(TenantSession);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly open = signal(false);
  protected readonly checking = signal(false);
  protected readonly uses = signal<TransformUse[]>([]);
  protected readonly profileError = signal<string | null>(null);
  protected readonly profilesChecked = computed(() => this.profileError() === null);
  protected readonly downloaded = signal(false);
  protected readonly typed = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly fileName = computed(() => backupFileName(this.transform().name));
  protected readonly keptName = computed(() =>
    deletedName(this.transform().name, this.session.transforms().map((item) => item.name)),
  );

  protected async start(): Promise<void> {
    this.open.set(true);
    this.downloaded.set(false);
    this.typed.set('');
    this.error.set(null);
    this.profileError.set(null);
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLInputElement>('[data-testid="tenant-delete-name"]')?.focus(),
      { injector: this.injector },
    );
    const name = this.transform().name;
    const found = transformUses(name, this.session.transforms());
    this.uses.set(found);
    this.checking.set(true);
    try {
      const connection = await this.tenant();
      const profiles = await listIdentityProfiles(connection.apiBase, connection.token, this.session.transport());
      this.uses.set([...profileUses(name, profiles), ...found]);
    } catch (failure) {
      this.profileError.set(messageOf(failure));
    } finally {
      this.checking.set(false);
    }
  }

  protected close(): void {
    if (!this.busy()) {
      this.open.set(false);
    }
  }

  /** Saves the tenant's copy, not the one being edited, since that is what deleting loses. */
  protected download(): void {
    const blob = new Blob([JSON.stringify(this.transform().document, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.fileName();
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
    this.downloaded.set(true);
  }

  /** Recreates the tenant's copy under the "deleted" name, then deletes the original. */
  protected async keep(): Promise<void> {
    const original = this.transform();
    const keptAs = this.keptName();
    await this.run(async (connection) => {
      const copy = { ...(original.document as Record<string, unknown>), name: keptAs };
      const saved = await saveTransform(connection.apiBase, connection.token, copy, null, this.session.transport());
      this.session.transforms.update((items) => [...items, saved]);
      try {
        await deleteTransform(connection.apiBase, connection.token, original.id, this.session.transport());
      } catch (failure) {
        throw new Error(`Created “${keptAs}”, but “${original.name}” was not deleted: ${messageOf(failure)}`);
      }
      return keptAs;
    });
  }

  protected async remove(): Promise<void> {
    const original = this.transform();
    await this.run(async (connection) => {
      await deleteTransform(connection.apiBase, connection.token, original.id, this.session.transport());
      return null;
    });
  }

  private async run(action: (connection: { apiBase: string; token: string }) => Promise<string | null>): Promise<void> {
    const original = this.transform();
    this.busy.set(true);
    this.error.set(null);
    try {
      const keptAs = await action(await this.tenant());
      this.session.transforms.update((items) =>
        items.filter((item) => item.id !== original.id).sort((left, right) => left.name.localeCompare(right.name)),
      );
      this.open.set(false);
      this.removed.emit({ name: original.name, keptAs });
    } catch (failure) {
      this.error.set(messageOf(failure));
    } finally {
      this.busy.set(false);
    }
  }

  private async tenant(): Promise<{ apiBase: string; token: string }> {
    const connection = await this.session.current();
    if (!connection) {
      throw new Error('The tenant is no longer connected.');
    }
    return connection;
  }
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}
