import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "neutral" | "gold" | "success" | "warning" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    "bg-surface-muted/80 text-muted ring-1 ring-inset ring-border/80 backdrop-blur-sm",
  gold: "bg-accent-soft text-primary ring-1 ring-inset ring-accent/30 backdrop-blur-sm",
  success:
    "bg-success-soft text-success-foreground ring-1 ring-inset ring-success/20",
  warning:
    "bg-accent-soft text-primary ring-1 ring-inset ring-accent/30 backdrop-blur-sm",
  danger: "bg-danger-soft text-danger ring-1 ring-inset ring-danger/20",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
