"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SheetContextValue {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titleId: string;
  descriptionId: string;
}

const SheetContext = React.createContext<SheetContextValue | null>(null);

function useSheetContext(): SheetContextValue {
  const ctx = React.useContext(SheetContext);
  if (!ctx) {
    throw new Error("Sheet components must be used within a <Sheet>");
  }
  return ctx;
}

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function Sheet({ open, onOpenChange, children }: SheetProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();

  React.useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <SheetContext.Provider
      value={{ open, onOpenChange, titleId, descriptionId }}
    >
      {children}
    </SheetContext.Provider>
  );
}

export interface SheetContentProps
  extends React.HTMLAttributes<HTMLDivElement> {
  showCloseButton?: boolean;
}

const emptySubscribe = () => () => {};

export const SheetContent = React.forwardRef<HTMLDivElement, SheetContentProps>(
  ({ className, children, showCloseButton = true, ...props }, ref) => {
    const { open, onOpenChange, titleId, descriptionId } = useSheetContext();
    const mounted = React.useSyncExternalStore(
      emptySubscribe,
      () => true,
      () => false
    );

    if (!open || !mounted) return null;

    return createPortal(
      <div
        className="fixed inset-0 z-50 flex justify-end"
        role="presentation"
      >
        <div
          className="fixed inset-0 bg-[#0F172A]/60"
          aria-hidden="true"
          onClick={() => onOpenChange(false)}
        />
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className={cn(
            "relative z-10 flex h-full w-full max-w-md flex-col border-l-2 border-[#0F172A] bg-white p-6 text-[#0F172A] shadow-[-4px_0px_0px_#0F172A]",
            className
          )}
          {...props}
        >
          {showCloseButton && (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close drawer"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md border-2 border-[#0F172A] bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] transition-colors hover:bg-[#E0F2FE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {children}
        </div>
      </div>,
      document.body
    );
  }
);
SheetContent.displayName = "SheetContent";

export const SheetHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 pr-8 text-left", className)}
    {...props}
  />
));
SheetHeader.displayName = "SheetHeader";

export const SheetTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => {
  const { titleId } = useSheetContext();
  return (
    <h2
      ref={ref}
      id={titleId}
      className={cn(
        "text-lg font-extrabold leading-tight tracking-tight text-[#0F172A]",
        className
      )}
      {...props}
    />
  );
});
SheetTitle.displayName = "SheetTitle";

export const SheetDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => {
  const { descriptionId } = useSheetContext();
  return (
    <p
      ref={ref}
      id={descriptionId}
      className={cn("text-sm text-[#334155]", className)}
      {...props}
    />
  );
});
SheetDescription.displayName = "SheetDescription";

export const SheetFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "mt-auto flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end",
      className
    )}
    {...props}
  />
));
SheetFooter.displayName = "SheetFooter";
