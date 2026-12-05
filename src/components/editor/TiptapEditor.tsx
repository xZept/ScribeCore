'use client';

import { useEffect, useRef } from 'react';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import type { EditorMode } from '@/components/editor/EditorToolbar';
import type { TipTapJSONContent } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface TiptapEditorUpdatePayload {
  contentJson: TipTapJSONContent;
  contentText: string;
}

export interface TiptapEditorProps {
  initialContent: TipTapJSONContent;
  canEdit: boolean;
  editorMode: EditorMode;
  pendingInsertHtml?: string | null;
  onInsertedHtml?: () => void;
  externalContent?: TipTapJSONContent | null;
  onAppliedExternalContent?: () => void;
  onUpdate?: (payload: TiptapEditorUpdatePayload) => void;
  onSelectionQuote?: (selectedText: string) => void;
  onEditorReady?: (editor: Editor | null) => void;
  className?: string;
}

export function TiptapEditor({
  initialContent,
  canEdit,
  editorMode,
  pendingInsertHtml = null,
  onInsertedHtml,
  externalContent = null,
  onAppliedExternalContent,
  onUpdate,
  onSelectionQuote,
  onEditorReady,
  className,
}: TiptapEditorProps) {
  const isEditable = canEdit && editorMode === 'editing';

  const onUpdateRef = useRef(onUpdate);
  const onSelectionQuoteRef = useRef(onSelectionQuote);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    onSelectionQuoteRef.current = onSelectionQuote;
  }, [onSelectionQuote]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({
        placeholder: 'Start writing your document...',
      }),
    ],
    content: initialContent,
    editable: isEditable,
    editorProps: {
      attributes: {
        class: 'focus:outline-none min-h-[60vh]',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onUpdateRef.current?.({
        contentJson: currentEditor.getJSON() as TipTapJSONContent,
        contentText: currentEditor.getText(),
      });
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      const { from, to, empty } = currentEditor.state.selection;
      if (empty || from === to) {
        return;
      }
      const selectedText = currentEditor.state.doc
        .textBetween(from, to, ' ')
        .trim();
      if (selectedText.length > 0) {
        onSelectionQuoteRef.current?.(selectedText);
      }
    },
  });

  useEffect(() => {
    onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    if (editor.isEditable !== isEditable) {
      editor.setEditable(isEditable, false);
    }
  }, [editor, isEditable]);

  useEffect(() => {
    if (!editor || !pendingInsertHtml) {
      return;
    }
    editor.chain().focus().insertContent(pendingInsertHtml).run();
    onInsertedHtml?.();
  }, [editor, pendingInsertHtml, onInsertedHtml]);

  useEffect(() => {
    if (!editor || !externalContent) {
      return;
    }
    editor.commands.setContent(externalContent, false);
    onAppliedExternalContent?.();
  }, [editor, externalContent, onAppliedExternalContent]);

  return (
    <div
      className={cn(
        'print-paper nb-card min-h-[65vh] rounded-lg bg-white p-6 sm:p-10',
        !isEditable && 'cursor-default',
        className
      )}
    >
      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div
          className="min-h-[60vh] animate-pulse space-y-3"
          aria-hidden="true"
        >
          <div className="h-6 w-2/5 rounded bg-[#E0F2FE]" />
          <div className="h-4 w-full rounded bg-[#F1F5F9]" />
          <div className="h-4 w-5/6 rounded bg-[#F1F5F9]" />
        </div>
      )}
    </div>
  );
}
