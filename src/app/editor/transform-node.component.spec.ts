import { TestBed } from '@angular/core/testing';
import { ClassicPreset } from 'rete';
import { FlowNode, LITERAL_EDIT_EVENT, LiteralEditDetail, NODE_DELETE_EVENT } from './flow-node';
import { TransformNodeComponent } from './transform-node.component';

describe('TransformNodeComponent', () => {
  function render(editText?: string) {
    const node = new FlowNode(
      {
        id: 'lit',
        kind: 'literal',
        type: 'literal',
        label: 'Literal',
        summary: '"Foo"',
        attributes: [{ key: 'value', value: '"Foo"' }],
        unknownType: false,
      },
      { category: 'Literal', tone: 'neutral', title: '"Foo"' } as FlowNode['view'],
    );
    node.capsule = 'literal';
    node.caption = '"Foo"';
    node.editText = editText;
    const fixture = TestBed.createComponent(TransformNodeComponent);
    fixture.componentInstance.data = node;
    fixture.componentInstance.emit = () => undefined;
    fixture.componentInstance.ngOnChanges();
    const element = fixture.nativeElement as HTMLElement;
    const edits: LiteralEditDetail[] = [];
    element.addEventListener(LITERAL_EDIT_EVENT, (event) =>
      edits.push((event as CustomEvent<LiteralEditDetail>).detail),
    );
    return { element, edits, node };
  }

  it('shows the value as text until it is edited', () => {
    const { element } = render();
    expect(element.querySelector('[data-testid="literal-edit"]')).toBeNull();
    expect(element.querySelector('.title')?.textContent).toContain('"Foo"');
  });

  it('sends the typed text when Enter is pressed', () => {
    const { element, edits, node } = render('Foo');
    const field = element.querySelector('[data-testid="literal-edit"]') as HTMLInputElement;
    expect(field.value).toBe('Foo');
    field.value = 'Bar';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    field.dispatchEvent(new Event('blur'));
    expect(edits).toEqual([{ nodeId: node.id, text: 'Bar' }]);
  });

  it('offers a delete button on transform blocks only', () => {
    expect(render().element.querySelector('[data-testid="node-delete"]')).toBeNull();

    const block = new FlowNode(
      { id: 'b1', kind: 'operation', type: 'trim', label: 'Trim', summary: 'Trim', attributes: [], unknownType: false },
      { category: 'Text', tone: 'neutral', title: 'Trim' } as FlowNode['view'],
    );
    const fixture = TestBed.createComponent(TransformNodeComponent);
    fixture.componentInstance.data = block;
    fixture.componentInstance.emit = () => undefined;
    fixture.componentInstance.ngOnChanges();
    const element = fixture.nativeElement as HTMLElement;
    const deleted: string[] = [];
    element.addEventListener(NODE_DELETE_EVENT, (event) => deleted.push((event as CustomEvent<string>).detail));
    (element.querySelector('[data-testid="node-delete"]') as HTMLButtonElement).click();
    expect(deleted).toEqual(['b1']);
  });

  it('names open inputs beside their dot, except the plain input', () => {
    const block = new FlowNode(
      {
        id: 'c1',
        kind: 'operation',
        type: 'conditional',
        label: 'Conditional',
        summary: 'Conditional',
        attributes: [],
        unknownType: false,
        slots: [
          { key: 'test', label: 'test' },
          { key: 'input', label: 'input' },
        ],
      },
      { category: 'Logic', tone: 'operation', title: 'Conditional' } as FlowNode['view'],
    );
    const socket = new ClassicPreset.Socket('value');
    for (const [index, key] of ['termDate', 'test', 'input'].entries()) {
      const input = new ClassicPreset.Input(socket, key);
      input.index = index;
      block.addInput(key, input);
    }
    const fixture = TestBed.createComponent(TransformNodeComponent);
    fixture.componentInstance.data = block;
    fixture.componentInstance.emit = () => undefined;
    fixture.componentInstance.ngOnChanges();
    const labels = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="open-input-label"]')];
    expect(labels.map((label) => label.textContent)).toEqual(['test']);
  });

  it('cancels the edit with Escape', () => {
    const { element, edits, node } = render('Foo');
    const field = element.querySelector('[data-testid="literal-edit"]') as HTMLInputElement;
    field.value = 'Bar';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(edits).toEqual([{ nodeId: node.id, text: null }]);
  });
});
