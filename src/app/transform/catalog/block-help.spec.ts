import { blockHelp, docUrl } from './block-help';
import { allBlocks } from './blocks';

describe('blockHelp', () => {
  it('links every block of the palette to its documentation page', () => {
    const missing = allBlocks().filter((block) => !docUrl(block.type)).map((block) => block.type);
    expect(missing).toEqual([]);
    expect(docUrl('concat')).toBe('https://developer.sailpoint.com/docs/extensibility/transforms/operations/concatenation');
  });

  it('describes a transform with its arguments', () => {
    const help = blockHelp('dateFormat');
    expect(help?.label).toBe('Date Format');
    expect(help?.description).toContain('Convert datetime strings');
    expect(help?.arguments.map((argument) => argument.name)).toContain('input');
    expect(help?.arguments.find((argument) => argument.name === 'input')?.text).toContain('implicit input');
  });

  it('mentions variables on blocks that declare them', () => {
    expect(blockHelp('static')?.variables).toBe(true);
    expect(blockHelp('lower')?.variables).toBe(false);
  });

  it('knows nothing about an unknown type', () => {
    expect(blockHelp('nope')).toBeNull();
  });
});
