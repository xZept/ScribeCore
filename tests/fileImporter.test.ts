import { describe, expect, it, vi, beforeEach } from 'vitest';
import mammoth from 'mammoth';
import {
  MAX_IMPORT_FILE_SIZE_BYTES,
  parseImportedBuffer,
  validateImportFile,
} from '@/lib/parsers/fileImporter';

describe('validateImportFile', () => {
  it('accepts .txt, .md, and .docx files (case-insensitive)', () => {
    expect(validateImportFile({ name: 'notes.txt', size: 120 })).toEqual({
      valid: true,
      extension: '.txt',
    });
    expect(validateImportFile({ name: 'README.MD', size: 512 })).toEqual({
      valid: true,
      extension: '.md',
    });
    expect(validateImportFile({ name: 'Proposal.Docx', size: 2048 })).toEqual({
      valid: true,
      extension: '.docx',
    });
  });

  it('accepts a file at the exact 5 MB limit', () => {
    expect(
      validateImportFile({
        name: 'exact.txt',
        size: MAX_IMPORT_FILE_SIZE_BYTES,
      })
    ).toEqual({
      valid: true,
      extension: '.txt',
    });
  });

  it('rejects unsupported extensions like .pdf', () => {
    const result = validateImportFile({ name: 'report.pdf', size: 1024 });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.status).toBe(400);
      expect(result.error).toMatch(/unsupported/i);
    }
  });

  it('rejects files without an extension', () => {
    const result = validateImportFile({ name: 'README', size: 1024 });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.status).toBe(400);
    }
  });

  it('rejects empty files', () => {
    const result = validateImportFile({ name: 'empty.txt', size: 0 });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.status).toBe(400);
      expect(result.error).toMatch(/empty/i);
    }
  });

  it('rejects files larger than 5 MB with 413 status', () => {
    const result = validateImportFile({
      name: 'huge.docx',
      size: MAX_IMPORT_FILE_SIZE_BYTES + 1,
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.status).toBe(413);
      expect(result.error).toMatch(/5 MB/i);
    }
  });
});

describe('parseImportedBuffer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('parses .txt files into escaped paragraphs with <br /> for single newlines', async () => {
    const content =
      'Hello <script>alert(1)</script> world\nSecond line\n\nSecond paragraph & more';
    const buffer = Buffer.from(content, 'utf-8');

    const result = await parseImportedBuffer(buffer, 'notes.txt');

    expect(result.html).toBe(
      '<p>Hello &lt;script&gt;alert(1)&lt;/script&gt; world<br />Second line</p>\n<p>Second paragraph &amp; more</p>'
    );
    expect(result.plainText).toBe(content);
  });

  it('parses .md files using GFM and strips dangerous <script> tags', async () => {
    const markdown =
      '# Heading One\n\nA **bold** word and `code`.\n\n- Item 1\n- Item 2\n\n<script>alert("xss")</script>';
    const buffer = Buffer.from(markdown, 'utf-8');

    const result = await parseImportedBuffer(buffer, 'guide.md');

    expect(result.html).toContain('<h1>Heading One</h1>');
    expect(result.html).toContain('<strong>bold</strong>');
    expect(result.html).toContain('<code>code</code>');
    expect(result.html).toContain('<li>Item 1</li>');
    expect(result.html).not.toContain('<script>');
    expect(result.plainText).toContain('Heading One');
    expect(result.plainText).toContain('A bold word and code.');
  });

  it('parses .docx files via mammoth and strips <script>/<style> tags', async () => {
    const convertSpy = vi.spyOn(mammoth, 'convertToHtml').mockResolvedValue({
      value:
        '<style>body{color:red}</style><p>Imported <strong>Docx</strong></p><script>evil()</script>',
      messages: [],
    });
    const rawSpy = vi.spyOn(mammoth, 'extractRawText').mockResolvedValue({
      value: 'Imported Docx\r\n',
      messages: [],
    });

    const input = new Uint8Array([0x50, 0x4b, 0x03, 0x04]).buffer;
    const result = await parseImportedBuffer(input, 'sample.docx');

    expect(convertSpy).toHaveBeenCalledTimes(1);
    expect(rawSpy).toHaveBeenCalledTimes(1);
    expect(result.html).toBe('<p>Imported <strong>Docx</strong></p>');
    expect(result.plainText).toBe('Imported Docx');
  });

  it('throws for unsupported file extensions', async () => {
    await expect(
      parseImportedBuffer(Buffer.from('data'), 'archive.zip')
    ).rejects.toThrow(/unsupported/i);
  });
});
