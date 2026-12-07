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
    <header className="sticky top-0 z-40 border-b border-border/70 bg-surface/70 shadow-[0_10px_30px_-26px_rgba(20,40,75,0.5)] backdrop-blur-2xl print:hidden">
      <div className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-muted transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface/80 hover:text-foreground hover:shadow-sm"
            >
              {item.label}
            </Link>
          ))}
          {user && (
            <Link
              href="/panel"
              className="ml-2 inline-flex items-center justify-center rounded-xl bg-gradient-to-b from-primary to-primary-active px-4 py-2 text-sm font-medium text-primary-foreground shadow-button transition-all duration-200 ease-smooth hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-14px_rgba(20,40,75,0.8),inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-2px_0_var(--accent)] active:translate-y-0"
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
                  className="rounded-full border border-white/70 bg-white/55 px-4 py-2 text-sm font-medium text-muted shadow-[0_8px_20px_-18px_rgba(20,40,75,0.45)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/75 hover:text-foreground"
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
                className="inline-flex items-center justify-center rounded-full bg-gradient-to-b from-primary to-primary-active px-4 py-2 text-sm font-medium text-primary-foreground shadow-button transition-all duration-200 ease-smooth hover:-translate-y-0.5 hover:bg-primary-hover"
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
                "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-muted transition-all duration-200",
                "hover:bg-surface/80 hover:text-foreground hover:shadow-sm",
              )}
            >
              {item.label}
            </Link>
          ))}
          {user && (
            <Link
              href="/panel"
              className="whitespace-nowrap rounded-full bg-gradient-to-b from-primary to-primary-active px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-button transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:translate-y-0"
            >
              Mi Panel
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
