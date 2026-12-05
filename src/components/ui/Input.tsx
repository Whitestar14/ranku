import React from "react";
import { cn } from "@/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon, trailing, ...props }, ref) => (
    <div className="relative flex w-full items-center">
      {icon && (
        <div className="pointer-events-none absolute left-3 flex items-center text-muted">
          {icon}
        </div>
      )}
      <input
        ref={ref}
        className={cn(
          "flex h-9 w-full rounded-chip px-3 text-body text-text",
          "bg-surface-secondary placeholder:text-faint",
          "border border-transparent ring-0 outline-none",
          "transition-[background-color,border-color] duration-150",
          "focus:border-border focus:bg-surface-elevated",
          "disabled:cursor-not-allowed disabled:opacity-50",
          icon && "pl-9",
          trailing && "pr-22",
          className,
        )}
        {...props}
      />
      {trailing && (
        <div className="absolute right-1.5 flex items-center gap-1">
          {trailing}
        </div>
      )}
    </div>
  ),
);
Input.displayName = "Input";
