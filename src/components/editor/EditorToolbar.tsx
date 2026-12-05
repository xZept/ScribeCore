'use client';

import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Bold,
  Eye,
  FileDown,
  FileUp,
  Italic,
  List,
  ListOrdered,
  MessageSquarePlus,
  Pencil,
  Printer,
  Redo2,
  Save,
  Underline,
  Undo2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { canEditDocument, canSuggest } from '@/lib/permissions';
import type { DocRole } from '@/lib/types';
import { cn } from '@/lib/utils';

export type EditorMode = 'editing' | 'suggesting' | 'viewing';

export interface EditorToolbarProps {
  editor: Editor | null;
  role: DocRole;
  editorMode: EditorMode;
  onChangeMode: (mode: EditorMode) => void;
  onOpenImport: () => void;
  onSaveSnapshot: () => void;
  onExportMarkdown: () => void;
  onExportPdf?: () => void;
  isSavingSnapshot?: boolean;
  className?: string;
}

const MODE_LABELS: Record<EditorMode, string> = {
  editing: 'Editing',
  suggesting: 'Suggesting',
  viewing: 'Viewing',
};

const MODE_BADGE_VARIANT: Record<EditorMode, 'sky' | 'warning' | 'default'> = {
  editing: 'sky',
  suggesting: 'warning',
  viewing: 'default',
};

export function EditorToolbar({
  editor,
  role,
  editorMode,
  onChangeMode,
  onOpenImport,
  onSaveSnapshot,
  onExportMarkdown,
  onExportPdf,
  isSavingSnapshot = false,
  className,
}: EditorToolbarProps) {
  const [, setRenderTick] = useState(0);

  useEffect(() => {
    if (!editor) {
      return;
    }

    const handleSync = () => {
      setRenderTick((tick) => (tick + 1) % 1_000_000);
    };

    editor.on('transaction', handleSync);
    editor.on('selectionUpdate', handleSync);

    return () => {
      editor.off('transaction', handleSync);
      editor.off('selectionUpdate', handleSync);
    };
  }, [editor]);

  const canEdit = canEditDocument(role);
  const allowSuggest = canSuggest(role);
  const isFormattingDisabled =
    !editor || !canEdit || editorMode !== 'editing';

  const handleExportPdf = () => {
    if (onExportPdf) {
      onExportPdf();
      return;
    }
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const isBold = editor?.isActive('bold') ?? false;
  const isItalic = editor?.isActive('italic') ?? false;
  const isUnderline = editor?.isActive('underline') ?? false;
  const isH1 = editor?.isActive('heading', { level: 1 }) ?? false;
  const isH2 = editor?.isActive('heading', { level: 2 }) ?? false;
  const isH3 = editor?.isActive('heading', { level: 3 }) ?? false;
  const isParagraph = editor?.isActive('paragraph') ?? false;
  const isBulletList = editor?.isActive('bulletList') ?? false;
  const isOrderedList = editor?.isActive('orderedList') ?? false;
  const canUndo = !isFormattingDisabled && (editor?.can().undo() ?? false);
  const canRedo = !isFormattingDisabled && (editor?.can().redo() ?? false);

  return (
    <div
      role="toolbar"
      aria-label="Document formatting and actions"
      className={cn(
        'no-print nb-card-sm flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2',
        className
      )}
    >
      {/* Formatting controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1 border-r-2 border-[#0F172A] pr-2">
          <Button
            type="button"
            size="sm"
            variant={isBold ? 'primary' : 'secondary'}
            className="h-8 w-8 px-0"
            disabled={isFormattingDisabled}
            aria-label="Bold"
            aria-pressed={isBold}
            title="Bold"
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isItalic ? 'primary' : 'secondary'}
            className="h-8 w-8 px-0"
            disabled={isFormattingDisabled}
            aria-label="Italic"
            aria-pressed={isItalic}
            title="Italic"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isUnderline ? 'primary' : 'secondary'}
            className="h-8 w-8 px-0"
            disabled={isFormattingDisabled}
            aria-label="Underline"
            aria-pressed={isUnderline}
            title="Underline"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <Underline className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1 border-r-2 border-[#0F172A] pr-2">
          <Button
            type="button"
            size="sm"
            variant={isH1 ? 'primary' : 'secondary'}
            className="h-8 px-2 font-bold"
            disabled={isFormattingDisabled}
            aria-label="Heading 1"
            aria-pressed={isH1}
            title="Heading 1"
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            H1
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isH2 ? 'primary' : 'secondary'}
            className="h-8 px-2 font-bold"
            disabled={isFormattingDisabled}
            aria-label="Heading 2"
            aria-pressed={isH2}
            title="Heading 2"
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            H2
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isH3 ? 'primary' : 'secondary'}
            className="h-8 px-2 font-bold"
            disabled={isFormattingDisabled}
            aria-label="Heading 3"
            aria-pressed={isH3}
            title="Heading 3"
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            H3
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isParagraph ? 'primary' : 'secondary'}
            className="h-8 px-2 font-bold"
            disabled={isFormattingDisabled}
            aria-label="Paragraph"
            aria-pressed={isParagraph}
            title="Paragraph"
            onClick={() => editor?.chain().focus().setParagraph().run()}
          >
            P
          </Button>
        </div>

        <div className="flex items-center gap-1 border-r-2 border-[#0F172A] pr-2">
          <Button
            type="button"
            size="sm"
            variant={isBulletList ? 'primary' : 'secondary'}
            className="h-8 w-8 px-0"
            disabled={isFormattingDisabled}
            aria-label="Bulleted List"
            aria-pressed={isBulletList}
            title="Bulleted List"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isOrderedList ? 'primary' : 'secondary'}
            className="h-8 w-8 px-0"
            disabled={isFormattingDisabled}
            aria-label="Numbered List"
            aria-pressed={isOrderedList}
            title="Numbered List"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 w-8 px-0"
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 w-8 px-0"
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Mode switcher & utility actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex items-center gap-1 border-r-2 border-[#0F172A] pr-2"
          aria-label="Editor mode"
        >
          <Badge variant={MODE_BADGE_VARIANT[editorMode]} className="mr-1">
            {MODE_LABELS[editorMode]}
          </Badge>
          {canEdit && (
            <Button
              type="button"
              size="sm"
              variant={editorMode === 'editing' ? 'primary' : 'secondary'}
              aria-pressed={editorMode === 'editing'}
              onClick={() => onChangeMode('editing')}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editing
            </Button>
          )}
          {allowSuggest && (
            <Button
              type="button"
              size="sm"
              variant={editorMode === 'suggesting' ? 'primary' : 'secondary'}
              aria-pressed={editorMode === 'suggesting'}
              onClick={() => onChangeMode('suggesting')}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Suggesting
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant={editorMode === 'viewing' ? 'primary' : 'secondary'}
            aria-pressed={editorMode === 'viewing'}
            onClick={() => onChangeMode('viewing')}
          >
            <Eye className="h-3.5 w-3.5" />
            Viewing
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canEdit && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onOpenImport}
            >
              <FileUp className="h-3.5 w-3.5" />
              Insert from File
            </Button>
          )}
          {canEdit && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isSavingSnapshot}
              onClick={onSaveSnapshot}
            >
              <Save className="h-3.5 w-3.5" />
              {isSavingSnapshot ? 'Saving...' : 'Save Snapshot'}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onExportMarkdown}
          >
            <FileDown className="h-3.5 w-3.5" />
            Export .md
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={handleExportPdf}
          >
            <Printer className="h-3.5 w-3.5" />
            Export .pdf
          </Button>
        </div>
      </div>
    </div>
  );
}
