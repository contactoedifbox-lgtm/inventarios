import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CartProvider } from "@/components/cart-provider";
import { PanelNav, type PanelNavItem } from "@/components/panel-nav";
import { createClient } from "@/lib/supabase/server";
import { initials } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Mi panel",
};

function itemsForRole(
  role: string | undefined,
  status: string | undefined,
): PanelNavItem[] {
  const common: PanelNavItem[] = [
    { href: "/panel", label: "Inicio" },
    { href: "/panel/carrito", label: "Carrito" },
    { href: "/panel/perfil", label: "Mi perfil" },
    { href: "/mfa", label: "Seguridad" },
    { href: "/panel/notificaciones", label: "Notificaciones" },
    ...(status && status !== "validado"
      ? [{ href: "/panel/onboarding", label: "Completar datos" }]
      : []),
  ];

  if (role === "propietario") {
    return [
      ...common,
      { href: "/panel/trajes", label: "Mis trajes" },
      { href: "/panel/solicitudes-recibidas", label: "Solicitudes recibidas" },
      { href: "/panel/arriendos", label: "Mis arriendos y ventas" },
      { href: "/panel/comisiones", label: "Comisiones" },
      { href: "/panel/solicitudes-evento", label: "Mis solicitudes de evento" },
    ];
  }

  if (role === "superusuario") {
    return [
      ...common,
      { href: "/panel/personal", label: "Personal" },
      { href: "/panel/eventos", label: "Eventos" },
      { href: "/panel/publicaciones", label: "Publicaciones" },
      { href: "/panel/transacciones", label: "Transacciones" },
      { href: "/panel/comisiones", label: "Comisiones" },
      { href: "/panel/auditoria", label: "Auditoría" },
    ];
  }

  return [
    ...common,
    { href: "/panel/solicitudes", label: "Mis solicitudes" },
    { href: "/panel/arriendos", label: "Mis arriendos y compras" },
    { href: "/panel/solicitudes-evento", label: "Mis solicitudes de evento" },
  ];
}

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/panel");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name,last_name,role,status,is_master")
    .eq("id", user.id)
    .maybeSingle();

  const [{ data: factorsData }, { data: aalData }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  const verifiedTotp = (factorsData?.totp ?? []).some(
    (factor) => factor.status === "verified",
  );
  const currentLevel = aalData?.currentLevel ?? "aal1";
  const requiresMfa =
    (profile?.role === "superusuario" && !verifiedTotp) ||
    (verifiedTotp && currentLevel !== "aal2");

  if (requiresMfa) {
    redirect("/mfa?next=/panel");
  }

  const displayName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user.email?.split("@")[0] ||
    "Mi cuenta";

  return (
    <div className="container-page grid gap-8 py-10 print:block print:py-0 lg:grid-cols-[240px_1fr] lg:py-14">
      <aside className="print:hidden lg:sticky lg:top-28 lg:self-start">
        <div className="glass rounded-xl2 p-4">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary font-display text-lg font-semibold text-primary-foreground">
              {initials(profile?.first_name, profile?.last_name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{displayName}</p>
              <p className="truncate text-xs text-muted">
                {profile?.is_master
                  ? "Superusuario maestro"
                  : profile?.role === "superusuario"
                    ? "Superusuario"
                    : profile?.role === "propietario"
                      ? "Propietario"
                      : "Cliente"}
              </p>
            </div>
          </div>

          <div className="pt-4">
            <PanelNav items={itemsForRole(profile?.role, profile?.status)} />
          </div>
        </div>
      </aside>

      <CartProvider userId={user.id}>
        <div className="min-w-0">{children}</div>
      </CartProvider>
    </div>
  );
}
