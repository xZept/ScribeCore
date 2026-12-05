'use client';

import * as React from 'react';
import {
  AlertTriangle,
  FileText,
  FileUp,
  Loader2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;

export interface ImportFileResult {
  title: string;
  html: string;
  plainText: string;
}

export interface ImportFileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'insert';
  onImported: (result: ImportFileResult) => void | Promise<void>;
}

function hasAllowedExtension(filename: string): boolean {
  const trimmed = filename.trim().toLowerCase();
  const dotIndex = trimmed.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return false;
  }
  const ext = trimmed.slice(dotIndex);
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

function validateSelectedFile(file: File): string | null {
  if (!hasAllowedExtension(file.name)) {
    return 'Unsupported file type. Supported formats: .txt, .md, .docx (max 5 MB).';
  }
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File exceeds the 5 MB limit. Please choose a smaller file.';
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImportFileModal({
  open,
  onOpenChange,
  mode,
  onImported,
}: ImportFileModalProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isImporting, setIsImporting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  function resetModalState(): void {
    setSelectedFile(null);
    setIsDragging(false);
    setIsImporting(false);
    setErrorMessage(null);
  }

  function handleModalOpenChange(nextOpen: boolean): void {
    if (isImporting) {
      return;
    }
    if (!nextOpen) {
      resetModalState();
    }
    onOpenChange(nextOpen);
  }

  function handleFileSelection(file: File | null): void {
    if (!file) {
      return;
    }
    const validationError = validateSelectedFile(file);
    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      return;
    }
    setErrorMessage(null);
    setSelectedFile(file);
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    handleFileSelection(file);
    // Reset input value so re-selecting the same file triggers onChange
    event.target.value = '';
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.stopPropagation();
    if (!isImporting) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isImporting) {
      return;
    }
    const file = event.dataTransfer.files?.[0] ?? null;
    handleFileSelection(file);
  }

  async function handleImport(): Promise<void> {
    if (!selectedFile || isImporting) {
      return;
    }

    const validationError = validateSelectedFile(selectedFile);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsImporting(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/import', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { title?: unknown; html?: unknown; plainText?: unknown; error?: unknown }
        | null;

      if (!response.ok) {
        const apiError =
          payload && typeof payload.error === 'string'
            ? payload.error
            : 'Failed to import file. Please try again.';
        setErrorMessage(apiError);
        setIsImporting(false);
        return;
      }

      if (
        !payload ||
        typeof payload.title !== 'string' ||
        typeof payload.html !== 'string' ||
        typeof payload.plainText !== 'string'
      ) {
        setErrorMessage('Unexpected response from import service.');
        setIsImporting(false);
        return;
      }

      await onImported({
        title: payload.title,
        html: payload.html,
        plainText: payload.plainText,
      });

      resetModalState();
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while importing the file.'
      );
      setIsImporting(false);
    }
  }

  const titleText =
    mode === 'create' ? 'Import Document' : 'Insert File Content';
  const descriptionText =
    mode === 'create'
      ? 'Upload a file to create a new ScribeCore document.'
      : 'Upload a file to insert its content into the current document.';
  const submitLabel =
    mode === 'create' ? 'Import & Create Doc' : 'Insert Content';

  return (
    <Dialog
      open={open}
      onOpenChange={handleModalOpenChange}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{titleText}</DialogTitle>
          <DialogDescription>{descriptionText}</DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border-2 border-[#0F172A] bg-[#FEE2E2] p-3 text-sm font-semibold text-[#991B1B] shadow-[2px_2px_0px_#0F172A]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <div
            role="button"
            tabIndex={isImporting ? -1 : 0}
            aria-label="Upload file dropzone"
            onClick={() => {
              if (!isImporting) {
                fileInputRef.current?.click();
              }
            }}
            onKeyDown={(event) => {
              if (
                !isImporting &&
                (event.key === 'Enter' || event.key === ' ')
              ) {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              'flex flex-col items-center justify-center rounded-md border-2 border-dashed border-[#0F172A] p-6 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]',
              isDragging ? 'bg-[#BAE6FD]' : 'bg-[#F8FAFC] hover:bg-[#E0F2FE]',
              isImporting && 'pointer-events-none opacity-60'
            )}
          >
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-md border-2 border-[#0F172A] bg-[#38BDF8] shadow-[2px_2px_0px_#0F172A]">
              <FileUp className="h-5 w-5 text-[#0F172A]" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#0F172A]">
              Drag & drop a file here, or click to browse
            </p>
            <p className="mt-1 text-xs font-medium text-[#334155]">
              Supported formats: .txt, .md, .docx (max 5 MB)
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.docx"
              onChange={handleInputChange}
              disabled={isImporting}
              className="sr-only"
              aria-hidden="true"
              tabIndex={-1}
            />
          </div>

          {selectedFile && (
            <div className="flex items-center justify-between gap-3 rounded-md border-2 border-[#0F172A] bg-[#E0F2FE] px-3 py-2.5 shadow-[2px_2px_0px_#0F172A]">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText
                  className="h-4 w-4 shrink-0 text-[#0F172A]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs font-medium text-[#334155]">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setErrorMessage(null);
                }}
                disabled={isImporting}
                aria-label="Remove selected file"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border-2 border-[#0F172A] bg-white text-[#0F172A] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleModalOpenChange(false)}
            disabled={isImporting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => void handleImport()}
            disabled={!selectedFile || isImporting}
          >
            {isImporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Importing...</span>
              </>
            ) : (
              <span>{submitLabel}</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
