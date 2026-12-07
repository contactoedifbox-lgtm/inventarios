import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MfaForm } from "./mfa-form";

export const metadata: Metadata = {
  title: "Verificación en dos pasos",
};

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/panel";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(safeNext)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,is_master")
    .eq("id", user.id)
    .maybeSingle();

  const isSuperuser = profile?.role === "superusuario";

  return (
    <section className="container-page max-w-2xl py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        Seguridad
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Verificación en dos pasos.
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {isSuperuser
          ? "Tu cuenta administrativa requiere un segundo factor para operar. Actívalo con una aplicación de autenticación y verifica el código cada vez que inicies sesión."
          : "Protege tu cuenta con una aplicación de autenticación. El segundo factor es opcional, pero si lo activas se te pedirá al iniciar sesión."}
      </p>

      <div className="mt-8">
        <MfaForm
          next={safeNext}
          email={user.email ?? ""}
          isSuperuser={isSuperuser}
        />
      </div>
    </section>
  );
}
