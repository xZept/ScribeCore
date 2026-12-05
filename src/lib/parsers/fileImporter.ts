import mammoth from 'mammoth';
import { marked } from 'marked';

export const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type SupportedImportExtension = '.txt' | '.md' | '.docx';

const SUPPORTED_EXTENSIONS: ReadonlySet<SupportedImportExtension> = new Set([
  '.txt',
  '.md',
  '.docx',
]);

export type ImportValidationResult =
  | { valid: true; extension: SupportedImportExtension }
  | { valid: false; error: string; status: 400 | 413 };

export interface ParsedImportResult {
  html: string;
  plainText: string;
}

export function getImportFileExtension(
  filename: string
): SupportedImportExtension | null {
  const trimmed = filename.trim();
  const dotIndex = trimmed.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return null;
  }
  const ext = trimmed.slice(dotIndex).toLowerCase();
  if (SUPPORTED_EXTENSIONS.has(ext as SupportedImportExtension)) {
    return ext as SupportedImportExtension;
  }
  return null;
}

export function validateImportFile(file: {
  name: string;
  size: number;
  type?: string;
}): ImportValidationResult {
  const extension = getImportFileExtension(file.name);
  if (!extension) {
    return {
      valid: false,
      error:
        'Unsupported file type. Only .txt, .md, and .docx files are allowed.',
      status: 400,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'File is empty.',
      status: 400,
    };
  }

  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the maximum allowed size of 5 MB.',
      status: 413,
    };
  }

  return { valid: true, extension };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripDangerousHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/?>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<style\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parsePlainText(rawText: string): ParsedImportResult {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const paragraphs = normalized
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  const html = paragraphs
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph).replace(/\n/g, '<br />');
      return `<p>${escaped}</p>`;
    })
    .join('\n');

  return {
    html,
    plainText: normalized.trim(),
  };
}

function parseMarkdown(rawText: string): ParsedImportResult {
  const rendered = marked.parse(rawText, {
    gfm: true,
    breaks: false,
    async: false,
  });
  const html = stripDangerousHtml(rendered).trim();
  const plainText = htmlToPlainText(html);
  return { html, plainText };
}

async function parseDocx(buffer: Buffer): Promise<ParsedImportResult> {
  const [htmlResult, rawTextResult] = await Promise.all([
    mammoth.convertToHtml({ buffer }),
    mammoth.extractRawText({ buffer }),
  ]);

  const html = stripDangerousHtml(htmlResult.value).trim();
  const plainText = rawTextResult.value.replace(/\r\n/g, '\n').trim();

  return { html, plainText };
}

export async function parseImportedBuffer(
  buffer: ArrayBuffer | Buffer,
  filename: string
): Promise<ParsedImportResult> {
  const extension = getImportFileExtension(filename);
  if (!extension) {
    throw new Error(
      'Unsupported file type. Only .txt, .md, and .docx files are allowed.'
    );
  }

  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

  switch (extension) {
    case '.txt':
      return parsePlainText(nodeBuffer.toString('utf-8'));
    case '.md':
      return parseMarkdown(nodeBuffer.toString('utf-8'));
    case '.docx':
      return parseDocx(nodeBuffer);
  }
}
