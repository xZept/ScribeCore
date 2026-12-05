import { describe, expect, it } from 'vitest';
import { tiptapJsonToMarkdown } from '@/lib/parsers/markdownExporter';
import type { TipTapJSONContent } from '@/lib/types';

describe('tiptapJsonToMarkdown', () => {
  it('returns empty string for empty or missing content', () => {
    expect(tiptapJsonToMarkdown({ type: 'doc', content: [] })).toBe('');
    expect(tiptapJsonToMarkdown({ type: 'doc' })).toBe('');
  });

  it('converts headings H1-H3 and paragraphs with inline marks', () => {
    const doc: TipTapJSONContent = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Title' }],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Section' }],
        },
        {
          type: 'heading',
          attrs: { level: 3 },
          content: [{ type: 'text', text: 'Subsection' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Plain, ' },
            { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
            { type: 'text', text: ', ' },
            { type: 'text', text: 'italic', marks: [{ type: 'italic' }] },
            { type: 'text', text: ', ' },
            { type: 'text', text: 'underlined', marks: [{ type: 'underline' }] },
            { type: 'text', text: ', ' },
            { type: 'text', text: 'inlineCode', marks: [{ type: 'code' }] },
            { type: 'text', text: ', and ' },
            { type: 'text', text: 'struck', marks: [{ type: 'strike' }] },
            { type: 'text', text: '.' },
          ],
        },
      ],
    };

    expect(tiptapJsonToMarkdown(doc)).toBe(
      [
        '# Title',
        '## Section',
        '### Subsection',
        'Plain, **bold**, *italic*, <u>underlined</u>, `inlineCode`, and ~~struck~~.',
      ].join('\n\n')
    );
  });

  it('converts bullet lists, ordered lists, and nested lists deterministically', () => {
    const doc: TipTapJSONContent = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Parent A' }],
                },
                {
                  type: 'bulletList',
                  content: [
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [{ type: 'text', text: 'Child A1' }],
                        },
                      ],
                    },
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [{ type: 'text', text: 'Child A2' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Parent B' }],
                },
              ],
            },
          ],
        },
        {
          type: 'orderedList',
          attrs: { start: 1 },
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'First' }],
                },
              ],
            },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Second' }],
                },
                {
                  type: 'orderedList',
                  attrs: { start: 3 },
                  content: [
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [{ type: 'text', text: 'Nested Three' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(tiptapJsonToMarkdown(doc)).toBe(
      [
        '- Parent A\n  - Child A1\n  - Child A2\n- Parent B',
        '1. First\n2. Second\n  3. Nested Three',
      ].join('\n\n')
    );
  });

  it('converts blockquotes, code blocks, horizontal rules, and hard breaks', () => {
    const doc: TipTapJSONContent = {
      type: 'doc',
      content: [
        {
          type: 'blockquote',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Line one' }],
            },
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Line two' }],
            },
          ],
        },
        {
          type: 'codeBlock',
          attrs: { language: 'ts' },
          content: [{ type: 'text', text: 'const x = 1;' }],
        },
        {
          type: 'horizontalRule',
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Before' },
            { type: 'hardBreak' },
            { type: 'text', text: 'After' },
          ],
        },
      ],
    };

    expect(tiptapJsonToMarkdown(doc)).toBe(
      [
        '> Line one\n>\n> Line two',
        '```ts\nconst x = 1;\n```',
        '---',
        'Before  \nAfter',
      ].join('\n\n')
    );
  });
});
