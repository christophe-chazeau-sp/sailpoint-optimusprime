import { TestBed } from '@angular/core/testing';
import { ListedTransform } from './isc-client';
import { backupFileName, deletedName, TenantDeleteComponent, TransformRemoval } from './tenant-delete.component';
import { TenantSession } from './tenant-session';
import { profileUses, transformUses } from './transform-uses';

const API = 'https://acme.api.identitynow.com';
const reference = (id: string) => ({ type: 'reference', attributes: { id } });

function listed(id: string, document: Record<string, unknown>): ListedTransform {
  return { id, name: String(document['name']), type: String(document['type']), document };
}

const TARGET = listed('t1', { id: 't1', name: 'Dept', type: 'lower', attributes: {} });
const USER = listed('t2', { id: 't2', name: 'Uses dept', type: 'upper', attributes: { input: reference('Dept') } });
const PROFILES = [
  {
    name: 'Employees',
    identityAttributeConfig: {
      attributeTransforms: [{ identityAttributeName: 'department', transformDefinition: reference('Dept') }],
    },
  },
];

describe('transform uses', () => {
  it('finds the transforms and identity profile mappings that reference a transform', () => {
    expect(transformUses('Dept', [TARGET, USER])).toEqual([{ kind: 'transform', name: 'Uses dept' }]);
    expect(profileUses('Dept', PROFILES)).toEqual([
      { kind: 'identityProfile', name: 'Employees', attribute: 'department' },
    ]);
    expect(profileUses('Other', PROFILES)).toEqual([]);
  });

  it('names the backups', () => {
    const today = new Date('2026-12-10T12:00:00Z');
    expect(deletedName('Dept', [], today)).toBe('Dept (deleted 2026-12-10)');
    expect(deletedName('Dept', ['dept (DELETED 2026-12-10)'], today)).toBe('Dept (deleted 2026-12-10) 2');
    expect(backupFileName('HR: dept/code')).toBe('HR_ dept_code.json');
  });
});

describe('TenantDeleteComponent', () => {
  let calls: string[];

  beforeEach(() => {
    calls = [];
    const session = TestBed.inject(TenantSession);
    session.hosted.set(true);
    session.host(API, 'token', async () => 'token');
    session.transforms.set([TARGET, USER]);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${String(url).replace(API, '').split('?')[0]}`);
      if (method === 'GET') {
        return new Response(JSON.stringify(PROFILES), { status: 200 });
      }
      if (method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ...JSON.parse(String(init?.body)), id: 't9' }), { status: 201 });
    });
  });

  afterEach(() => vi.restoreAllMocks());

  async function openPanel() {
    const fixture = TestBed.createComponent(TenantDeleteComponent);
    const removals: TransformRemoval[] = [];
    fixture.componentInstance.removed.subscribe((removal) => removals.push(removal));
    fixture.componentRef.setInput('transform', TARGET);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = (testId: string) => element.querySelector(`[data-testid="${testId}"]`) as HTMLButtonElement;
    button('tenant-delete').click();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, removals, element, button };
  }

  it('lists the uses and deletes only once the name is typed', async () => {
    const { fixture, removals, element, button } = await openPanel();
    const uses = (element.querySelector('[data-testid="tenant-delete-uses"]')?.textContent ?? '').replace(/\s+/g, ' ');
    expect(uses).toContain('Identity profile Employees › department');
    expect(uses).toContain('Transform Uses dept');

    expect(button('tenant-delete-confirm').disabled).toBe(true);
    const input = element.querySelector('[data-testid="tenant-delete-name"]') as HTMLInputElement;
    input.value = 'Dept';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button('tenant-delete-confirm').click();
    await fixture.whenStable();

    expect(calls).toEqual(['GET /v3/identity-profiles', 'DELETE /v3/transforms/t1']);
    expect(removals).toEqual([{ name: 'Dept', keptAs: null }]);
    expect(TestBed.inject(TenantSession).transforms().map((item) => item.name)).toEqual(['Uses dept']);
  });

  it('keeps the tenant copy under a deleted name instead', async () => {
    const { fixture, removals, button } = await openPanel();
    button('tenant-delete-keep').click();
    await fixture.whenStable();

    expect(calls.slice(1)).toEqual(['POST /v3/transforms', 'DELETE /v3/transforms/t1']);
    expect(removals[0].keptAs).toMatch(/^Dept \(deleted \d{4}-\d{2}-\d{2}\)$/);
    expect(TestBed.inject(TenantSession).transforms().map((item) => item.id)).toEqual(['t9', 't2']);
  });
});
