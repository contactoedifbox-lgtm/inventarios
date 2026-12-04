"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type PanelNavItem = {
  href: string;
  label: string;
  soon?: boolean;
};

export function PanelNav({ items }: { items: PanelNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/panel" && pathname.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200",
              active
                ? "bg-gradient-to-br from-primary to-primary-active text-primary-foreground shadow-[0_12px_24px_-14px_rgba(20,40,75,0.75)]"
                : "text-muted hover:bg-surface/80 hover:text-foreground hover:shadow-sm",
            )}
          >
            <span>{item.label}</span>
            {item.soon && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                  active
                    ? "bg-surface/15 text-white"
                    : "bg-accent-soft text-primary",
                )}
              >
                Pronto
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
