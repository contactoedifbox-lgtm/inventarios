import Link from "next/link";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/eventos", label: "Eventos" },
  { href: "/arriendo", label: "Arriendo" },
  { href: "/venta", label: "Venta" },
];

export async function SiteHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: {
    first_name: string | null;
    last_name: string | null;
    role: string;
    status: string;
  } | null = null;

  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("first_name,last_name,role,status")
      .eq("id", user.id)
      .maybeSingle();
    profile = data;
  }

  const displayName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email?.split("@")[0] ||
    "Mi cuenta";

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/85 backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
          {user && (
            <Link
              href="/panel"
              className="ml-2 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-[inset_0_-2px_0_0_var(--accent)] transition-colors hover:bg-primary-hover"
            >
              Mi Panel
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <div className="hidden items-center gap-2 px-3 py-2 text-sm font-medium text-foreground sm:flex">
                <span className="max-w-[12rem] truncate">{displayName}</span>
                {profile?.status === "pendiente" && (
                  <Badge tone="warning">En revisión</Badge>
                )}
              </div>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="rounded-full border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  Salir
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted sm:inline-flex"
              >
                Ingresar
              </Link>
              <Link
                href="/registro"
                className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-[inset_0_-2px_0_0_var(--accent)] transition-colors hover:bg-primary-hover"
              >
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-border/60 md:hidden">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-muted",
                "hover:bg-surface-muted hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          {user && (
            <Link
              href="/panel"
              className="whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-[inset_0_-2px_0_0_var(--accent)] transition-colors hover:bg-primary-hover"
            >
              Mi Panel
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
