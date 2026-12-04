import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "relative overflow-hidden bg-gradient-to-b from-primary to-primary-active text-primary-foreground shadow-button before:pointer-events-none before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent before:opacity-0 before:transition-opacity before:duration-300 before:content-[''] hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-16px_rgba(20,40,75,0.8),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-2px_0_var(--accent)] hover:before:opacity-100 active:translate-y-0",
  secondary:
    "border border-white/70 bg-white/55 text-primary shadow-[0_10px_30px_-24px_rgba(20,40,75,0.55),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl hover:-translate-y-0.5 hover:bg-white/75 hover:shadow-lift active:translate-y-0",
  outline:
    "border border-border/90 bg-surface/70 text-foreground shadow-soft backdrop-blur-md hover:-translate-y-0.5 hover:bg-surface hover:shadow-lift active:translate-y-0",
  ghost:
    "bg-transparent text-primary hover:-translate-y-0.5 hover:bg-primary/[0.06] active:translate-y-0",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

const baseClasses =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50";

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(baseClasses, variantClasses[variant], sizeClasses[size], className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  ),
);

Button.displayName = "Button";
