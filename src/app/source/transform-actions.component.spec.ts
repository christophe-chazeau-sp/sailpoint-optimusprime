import { TestBed } from '@angular/core/testing';
import { TenantSession } from '../tenant/tenant-session';
import { TransformMeta } from '../transform/workspace/workspace';
import { copyName, TransformActionsComponent } from './transform-actions.component';

const API = 'https://acme.api.identitynow.com';

function render(document: Record<string, unknown> | null, name: string) {
  const fixture = TestBed.createComponent(TransformActionsComponent);
  const changes: TransformMeta[] = [];
  fixture.componentInstance.metaChange.subscribe((meta) => changes.push(meta));
  fixture.componentRef.setInput('document', document);
  fixture.componentRef.setInput('name', name);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const button = (testId: string) => element.querySelector(`[data-testid="${testId}"]`) as HTMLButtonElement | null;
  return { fixture, changes, element, button };
}

function connect(transforms: { id: string; name: string; type: string; document: unknown }[]) {
  const session = TestBed.inject(TenantSession);
  session.hosted.set(true);
  session.host(API, 'token', async () => 'token');
  session.transforms.set(transforms);
  return session;
}

describe('TransformActionsComponent', () => {
  afterEach(() => vi.restoreAllMocks());

  it('picks a copy name that is not taken', () => {
    expect(copyName('Full name', [])).toBe('Full name copy');
    expect(copyName('Full name', ['full name COPY', 'Full name copy 2'])).toBe('Full name copy 3');
  });

  it('renames on Enter or blur, and duplicates as a new transform', () => {
    const { changes, element, button } = render({ id: 't1', name: 'Mine', type: 'lower', attributes: {} }, 'Mine');
    const input = element.querySelector('[data-testid="transform-name"]') as HTMLInputElement;
    input.value = ' Yours ';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    button('duplicate')!.click();
    expect(changes).toEqual([{ name: 'Yours' }, { name: 'Mine copy', id: null }]);
  });

  it('renames a tenant transform by creating the new name and deleting the old one', async () => {
    const original = { id: 't1', name: 'Old', type: 'lower', attributes: {} };
    const session = connect([{ id: 't1', name: 'Old', type: 'lower', document: original }]);
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      calls.push(`${init?.method} ${String(url).replace(API, '')}`);
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ...JSON.parse(String(init?.body)), id: 't2' }), { status: 201 });
    });
    const { fixture, changes, element, button } = render({ ...original, name: 'New' }, 'New');

    expect(button('tenant-create')?.textContent).toContain('Save as a copy');
    button('tenant-rename')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Rename “Old” to “New”?');
    button('tenant-rename-confirm')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(calls).toEqual(['POST /v3/transforms', 'DELETE /v3/transforms/t1']);
    expect(session.transforms().map((item) => [item.id, item.name])).toEqual([['t2', 'New']]);
    expect(changes).toEqual([{ id: 't2' }]);
    expect(element.textContent).toContain('Renamed “Old” to “New”.');
  });
});
