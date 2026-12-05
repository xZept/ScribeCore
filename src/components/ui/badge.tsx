import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "sky"
  | "outline"
  | "success"
  | "warning"
  | "danger";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-[#F8FAFC] text-[#0F172A]",
  sky: "bg-[#38BDF8] text-[#0F172A]",
  outline: "bg-white text-[#0F172A]",
  success: "bg-[#4ADE80] text-[#0F172A]",
  warning: "bg-[#FACC15] text-[#0F172A]",
  danger: "bg-[#EF4444] text-white",
};

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border-2 border-[#0F172A] px-2.5 py-0.5 text-xs font-bold tracking-tight shadow-[2px_2px_0px_#0F172A]",
          variantClasses[variant],
          className
        )}
        {...props}
      />
    );
  }
);

Badge.displayName = "Badge";
