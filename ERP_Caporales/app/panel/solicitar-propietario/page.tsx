import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { OwnerRequestForm } from "./owner-request-form";

export default async function SolicitarPropietarioPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/solicitar-propietario");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,status,requested_role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "cliente") {
    redirect("/panel");
  }

  const { data: payout } = await supabase
    .from("payout_accounts")
    .select("bank_name,account_type,account_number,holder_name,holder_rut")
    .eq("owner_id", user.id)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Propietario
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Conviértete en propietario.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Tu cuenta ya está validada. Al guardar tus datos bancarios pasarás a
            ser propietario y podrás publicar trajes. Los datos bancarios son
            obligatorios para recibir transferencias.
          </p>
        </div>
        <Link
          href="/panel"
          className="text-sm font-semibold text-primary hover:text-primary-dark"
        >
          ← Volver al panel
        </Link>
      </div>

      {profile.status !== "validado" ? (
        <Card>
          <CardHeader>
            <CardTitle>Primero valida tu cuenta</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              Para solicitar el rol de propietario necesitas una cuenta validada.
              Completa tus datos y espera la revisión del superusuario.
            </p>
            <LinkButton href="/panel/onboarding" className="mt-5">
              Completar mis datos
            </LinkButton>
          </CardContent>
        </Card>
      ) : profile.requested_role === "propietario" ? (
        <Card>
          <CardHeader>
            <CardTitle>Solicitud enviada</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge tone="warning">Solicitud pendiente</Badge>
            <p className="mt-3 text-sm leading-6 text-muted">
              Ya tienes una solicitud registrada. Si necesitas actualizarla,
              contacta a un superusuario.
            </p>
            <LinkButton href="/panel" variant="outline" className="mt-5">
              Volver al panel
            </LinkButton>
          </CardContent>
        </Card>
      ) : (
        <OwnerRequestForm payout={payout} />
      )}
    </div>
  );
}
