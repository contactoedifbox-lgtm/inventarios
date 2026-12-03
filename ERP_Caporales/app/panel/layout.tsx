import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
    { href: "/panel/perfil", label: "Mi perfil" },
    ...(status && status !== "validado"
      ? [{ href: "/panel/onboarding", label: "Completar datos" }]
      : []),
  ];

  if (role === "propietario") {
    return [
      ...common,
      { href: "/panel/trajes", label: "Mis trajes", soon: true },
      { href: "/panel/solicitudes-recibidas", label: "Solicitudes recibidas", soon: true },
      { href: "/panel/arriendos", label: "Mis arriendos y ventas", soon: true },
      { href: "/panel/comisiones", label: "Comisiones", soon: true },
      { href: "/panel/solicitudes-evento", label: "Mis solicitudes de evento", soon: true },
    ];
  }

  if (role === "superusuario") {
    return [
      ...common,
      { href: "/panel/personal", label: "Personal" },
      { href: "/panel/eventos", label: "Eventos", soon: true },
      { href: "/panel/publicaciones", label: "Publicaciones", soon: true },
      { href: "/panel/transacciones", label: "Transacciones", soon: true },
      { href: "/panel/comisiones", label: "Comisiones", soon: true },
      { href: "/panel/auditoria", label: "Auditoría", soon: true },
    ];
  }

  return [
    ...common,
    { href: "/panel/solicitudes", label: "Mis solicitudes", soon: true },
    { href: "/panel/arriendos", label: "Mis arriendos y compras", soon: true },
    { href: "/panel/solicitudes-evento", label: "Mis solicitudes de evento", soon: true },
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

  const displayName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user.email?.split("@")[0] ||
    "Mi cuenta";

  return (
    <div className="container-page grid gap-8 py-10 lg:grid-cols-[240px_1fr] lg:py-14">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-xl2 border border-border bg-surface p-4 shadow-soft">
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

      <div className="min-w-0">{children}</div>
    </div>
  );
}
