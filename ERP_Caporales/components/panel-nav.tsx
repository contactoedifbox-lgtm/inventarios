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
              "flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted hover:bg-surface hover:text-foreground",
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
