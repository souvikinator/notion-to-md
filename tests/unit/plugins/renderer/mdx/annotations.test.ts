import { describe, expect, it } from 'vitest';
import { MDXRenderer } from '../../../../../src/plugins/renderer/mdx';
import { NotionBlock } from '../../../../../src/types/notion';
import { annotationTransformers } from '../../../../../src/plugins/renderer/mdx/transformers/annotations';

describe('MDX annotations', () => {
  it.each([
    [['a', 'b'], '`a`<wbr />`b`'],
    [['a', '', 'b', 'c'], '`a`<wbr />`b`<wbr />`c`'],
    [['a ', ' b'], '`a`  `b`'],
  ] as const)(
    'keeps adjacent code spans distinct for %j',
    async (runs, expected) => {
      const block = {
        type: 'paragraph',
        parent: { type: 'page_id', page_id: 'page' },
        paragraph: {
          rich_text: runs.map((plain_text) => ({
            type: 'text',
            plain_text,
            text: { content: plain_text, link: null },
            annotations: { code: true },
            href: null,
          })),
        },
      } as NotionBlock;
      const { content } = await new MDXRenderer().process({
        pageId: 'page',
        manifests: {},
        content: '',
        blockTree: { blocks: [block], properties: {}, comments: [] },
      });

      expect(content.trim()).toBe(expected);
    },
  );

  it('keeps a bold initial next to the rest of the word', async () => {
    const bold = annotationTransformers.bold!;
    const acronym = await bold.transform({ text: 'NIST', manifest: {} });
    const initial = await bold.transform({ text: 'N', manifest: {} });

    expect(`${acronym} stands for ${initial}ational`).toBe(
      '**NIST** stands for **N**ational',
    );
  });

  it.each([
    ['bold', '**'],
    ['italic', '*'],
    ['strikethrough', '~~'],
    ['code', '`'],
    ['equation', '$'],
  ] as const)(
    'preserves whitespace outside %s markers',
    async (name, marker) => {
      const { transform } = annotationTransformers[name]!;

      expect(await transform({ text: '\t a b  \n', manifest: {} })).toBe(
        `\t ${marker}a b${marker}  \n`,
      );
      expect(await transform({ text: ' \t', manifest: {} })).toBe(' \t');
    },
  );

  it('keeps whitespace inside HTML tags', async () => {
    const html = await annotationTransformers.bold!.transform({
      text: ' N ',
      metadata: { html: true },
      manifest: {},
    });

    expect(html).toBe('<strong> N </strong>');
  });
});
