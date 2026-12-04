import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-11 w-full rounded-xl border border-border bg-surface/90 px-3.5 text-sm text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] outline-none backdrop-blur-sm transition-all duration-200 ease-smooth placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:shadow-soft disabled:cursor-not-allowed disabled:opacity-60",
      className,
    )}
    {...props}
  />
));

Input.displayName = "Input";
