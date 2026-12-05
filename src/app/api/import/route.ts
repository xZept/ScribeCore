import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  parseImportedBuffer,
  validateImportFile,
} from '@/lib/parsers/fileImporter';
import { createClient } from '@/lib/supabase/server';

const importFileMetaSchema = z.object({
  name: z.string().trim().min(1, 'Filename is required.'),
  size: z.number().int().nonnegative(),
  type: z.string().optional(),
});

function deriveTitleFromFilename(filename: string): string {
  const trimmed = filename.trim();
  const dotIndex = trimmed.lastIndexOf('.');
  const baseName = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  const cleaned = baseName.trim();
  return cleaned.length > 0 ? cleaned.slice(0, 200) : 'Untitled Document';
}

export async function POST(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Invalid multipart form data.' },
      { status: 400 }
    );
  }

  const fileEntry = formData.get('file');
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: 'Missing file field in form data.' },
      { status: 400 }
    );
  }

  const parsedMeta = importFileMetaSchema.safeParse({
    name: fileEntry.name,
    size: fileEntry.size,
    type: fileEntry.type,
  });

  if (!parsedMeta.success) {
    return NextResponse.json(
      { error: parsedMeta.error.issues[0]?.message ?? 'Invalid file metadata.' },
      { status: 400 }
    );
  }

  const validation = validateImportFile(parsedMeta.data);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error },
      { status: validation.status }
    );
  }

  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    const { html, plainText } = await parseImportedBuffer(
      arrayBuffer,
      parsedMeta.data.name
    );
    const title = deriveTitleFromFilename(parsedMeta.data.name);

    return NextResponse.json({ title, html, plainText }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to parse imported file.' },
      { status: 400 }
    );
  }
}
