import { TestBed } from '@angular/core/testing';
import { BlockInfoComponent } from './block-info.component';

describe('BlockInfoComponent', () => {
  function render(type: string) {
    const fixture = TestBed.createComponent(BlockInfoComponent);
    fixture.componentRef.setInput('type', type);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('links to the documentation in a new tab and summarizes the transform on hover', () => {
    const { fixture, element } = render('lower');
    const link = element.querySelector('[data-testid="block-info"]') as HTMLAnchorElement;
    expect(link.href).toBe('https://developer.sailpoint.com/docs/extensibility/transforms/operations/lower');
    expect(link.target).toBe('_blank');
    expect(element.querySelector('[data-testid="block-info-popup"]')).toBeNull();

    link.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    const popup = element.querySelector('[data-testid="block-info-popup"]');
    expect(popup?.textContent).toContain('Lower');
    expect(popup?.textContent).toContain('input');

    link.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(element.querySelector('[data-testid="block-info-popup"]')).toBeNull();
  });

  it('shows nothing for an unknown type', () => {
    expect(render('nope').element.querySelector('[data-testid="block-info"]')).toBeNull();
  });
});
