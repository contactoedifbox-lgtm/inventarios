import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="border-b border-border bg-surface/50 backdrop-blur-sm">
      <div className="container-page flex flex-col gap-8 py-16 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {eyebrow}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-foreground text-balance sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted">{description}</p>
        </div>
        {action}
      </div>
    </section>
  );
}
