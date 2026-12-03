import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-3", className)}>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-6 w-6"
        >
          <path
            d="M9 21c0-4.2 2.4-7.5 7-7.5s7 3.3 7 7.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M7 21h18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="11" r="2.4" fill="var(--gold)" />
          <circle cx="16" cy="8.5" r="2.4" fill="var(--gold)" />
          <circle cx="20" cy="11" r="2.4" fill="var(--gold)" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-semibold tracking-tight text-foreground">
          Caporales
        </span>
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
          Arriendo y venta
        </span>
      </span>
    </Link>
  );
}
