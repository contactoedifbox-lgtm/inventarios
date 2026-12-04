import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "neutral" | "gold" | "success" | "warning" | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-muted",
  gold: "bg-accent-soft text-primary",
  success: "bg-success-soft text-success-foreground",
  warning: "bg-accent-soft text-primary",
  danger: "bg-danger-soft text-danger",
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
