import type { TipTapJSONContent, TipTapMark } from '@/lib/types';

function applyMarks(text: string, marks?: TipTapMark[]): string {
  if (!marks || marks.length === 0) {
    return text;
  }

  // Apply code first so formatting marks wrap outside inline code cleanly.
  const ordered = [...marks].sort((a, b) => {
    const priority = (type: string): number => {
      switch (type) {
        case 'code':
          return 0;
        case 'bold':
          return 1;
        case 'italic':
          return 2;
        case 'strike':
          return 3;
        case 'underline':
          return 4;
        case 'link':
          return 5;
        default:
          return 6;
      }
    };
    return priority(a.type) - priority(b.type);
  });

  let result = text;
  for (const mark of ordered) {
    switch (mark.type) {
      case 'code':
        result = `\`${result}\``;
        break;
      case 'bold':
        result = `**${result}**`;
        break;
      case 'italic':
        result = `*${result}*`;
        break;
      case 'strike':
        result = `~~${result}~~`;
        break;
      case 'underline':
        result = `<u>${result}</u>`;
        break;
      case 'link': {
        const href =
          typeof mark.attrs?.href === 'string' ? mark.attrs.href : '';
        if (href) {
          result = `[${result}](${href})`;
        }
        break;
      }
      default:
        break;
    }
  }
  return result;
}

function renderInlineNodes(nodes?: TipTapJSONContent[]): string {
  if (!nodes || nodes.length === 0) {
    return '';
  }

  return nodes
    .map((node) => {
      if (node.type === 'text') {
        return applyMarks(node.text ?? '', node.marks);
      }
      if (node.type === 'hardBreak') {
        return '  \n';
      }
      if (node.content) {
        return renderInlineNodes(node.content);
      }
      return '';
    })
    .join('');
}

function renderListItem(
  item: TipTapJSONContent,
  prefix: string,
  depth: number
): string {
  const indent = '  '.repeat(depth);
  const children = item.content ?? [];
  if (children.length === 0) {
    return `${indent}${prefix}`;
  }

  const lines: string[] = [];
  children.forEach((child, index) => {
    if (child.type === 'bulletList' || child.type === 'orderedList') {
      const nested = renderList(child, depth + 1);
      if (nested) {
        lines.push(nested);
      }
      return;
    }

    const rendered = renderBlock(child, depth + 1);
    if (index === 0) {
      lines.push(`${indent}${prefix}${rendered}`);
    } else if (rendered) {
      const childIndent = '  '.repeat(depth + 1);
      const indented = rendered
        .split('\n')
        .map((line) => (line ? `${childIndent}${line}` : ''))
        .join('\n');
      lines.push(indented);
    }
  });

  return lines.join('\n');
}

function renderList(node: TipTapJSONContent, depth: number): string {
  const items = node.content ?? [];
  const isOrdered = node.type === 'orderedList';
  const start =
    isOrdered && typeof node.attrs?.start === 'number' ? node.attrs.start : 1;

  return items
    .filter((item) => item.type === 'listItem')
    .map((item, index) => {
      const prefix = isOrdered ? `${start + index}. ` : '- ';
      return renderListItem(item, prefix, depth);
    })
    .join('\n');
}

function renderBlock(node: TipTapJSONContent, depth = 0): string {
  switch (node.type) {
    case 'paragraph':
      return renderInlineNodes(node.content);

    case 'heading': {
      const rawLevel =
        typeof node.attrs?.level === 'number' ? node.attrs.level : 1;
      const level = Math.min(Math.max(Math.trunc(rawLevel), 1), 6);
      const hashes = '#'.repeat(level);
      return `${hashes} ${renderInlineNodes(node.content)}`.trimEnd();
    }

    case 'bulletList':
    case 'orderedList':
      return renderList(node, depth);

    case 'blockquote': {
      const inner = (node.content ?? [])
        .map((child) => renderBlock(child, 0))
        .filter((part) => part.length > 0)
        .join('\n\n');

      if (!inner) {
        return '>';
      }

      return inner
        .split('\n')
        .map((line) => (line.length > 0 ? `> ${line}` : '>'))
        .join('\n');
    }

    case 'codeBlock': {
      const language =
        typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      const code = (node.content ?? [])
        .map((child) => child.text ?? '')
        .join('');
      return `\`\`\`${language}\n${code}\n\`\`\``;
    }

    case 'horizontalRule':
      return '---';

    case 'hardBreak':
      return '  \n';

    default:
      if (node.content) {
        return node.content
          .map((child) => renderBlock(child, depth))
          .filter((part) => part.length > 0)
          .join('\n\n');
      }
      return node.text ?? '';
  }
}

export function tiptapJsonToMarkdown(doc: TipTapJSONContent): string {
  if (!doc || !doc.content || doc.content.length === 0) {
    return '';
  }

  return doc.content
    .map((node) => renderBlock(node, 0))
    .filter((block) => block.length > 0)
    .join('\n\n')
    .trim();
}
