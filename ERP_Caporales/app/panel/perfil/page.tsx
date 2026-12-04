import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { AccountTypeForm } from "./account-type-form";

const roleLabel: Record<string, string> = {
  cliente: "Cliente",
  propietario: "Propietario",
  superusuario: "Superusuario",
};

export default async function PerfilPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/perfil");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "first_name,last_name,email,rut,address,phone,role,is_master,status,created_at,validated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const { data: payout } = await supabase
    .from("payout_accounts")
    .select("bank_name,account_type,account_number,holder_name,holder_rut")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No encontramos tu perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted">
            Cierra sesión y vuelve a entrar; si el problema continúa, contacta
            al equipo.
          </p>
        </CardContent>
      </Card>
    );
  }

  const fields = [
    ["Nombre", profile.first_name],
    ["Apellidos", profile.last_name],
    ["Correo", profile.email],
    ["RUT", profile.rut],
    ["Dirección", profile.address],
    ["Teléfono", profile.phone],
    ["Rol", roleLabel[profile.role] ?? profile.role],
    ["Estado", profile.status],
    ["Cuenta creada", formatDate(profile.created_at)],
    ["Validada", profile.validated_at ? formatDate(profile.validated_at) : "—"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Mi perfil
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Tus datos personales.
        </h1>
        <p className="mt-2 text-sm text-muted">
          Estos datos son privados. Solo tú y los superusuarios pueden verlos.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos de la cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {label}
                </dt>
                <dd className="mt-1 break-words text-sm text-foreground">
                  {value || "—"}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-5">
            <Badge tone={profile.status === "validado" ? "success" : "warning"}>
              {profile.status === "validado" ? "Cuenta validada" : "Cuenta en revisión"}
            </Badge>
            {profile.is_master && <Badge tone="gold">Maestro</Badge>}
          </div>

          <p className="mt-5 text-sm leading-6 text-muted">
            Puedes actualizar tus datos, cargar tu carnet y registrar tus datos
            bancarios. Todo cambio de RUT, carnet o datos bancarios obligará a
            revalidar la cuenta.
          </p>
          <LinkButton href="/panel/onboarding" className="mt-5">
            Completar o actualizar datos
          </LinkButton>
        </CardContent>
      </Card>

      <AccountTypeForm role={profile.role} hasPayout={Boolean(payout)} />

      <Card>
        <CardHeader>
          <CardTitle>Datos bancarios para transferencias</CardTitle>
        </CardHeader>
        <CardContent>
          {payout ? (
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Banco
                </dt>
                <dd className="mt-1 text-sm">{payout.bank_name}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Tipo de cuenta
                </dt>
                <dd className="mt-1 text-sm">{payout.account_type}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Número de cuenta
                </dt>
                <dd className="mt-1 text-sm">
                  {payout.account_number.length > 4
                    ? `•••• ${payout.account_number.slice(-4)}`
                    : payout.account_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Titular
                </dt>
                <dd className="mt-1 text-sm">
                  {payout.holder_name} · {payout.holder_rut}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm leading-6 text-muted">
              Aún no tienes datos bancarios. Agrégalos si vas a publicar trajes
              y recibir transferencias de clientes.
            </p>
          )}

          <p className="mt-5 text-sm leading-6 text-muted">
            Estos datos se muestran al cliente solo cuando tiene una transacción
            activa contigo.
          </p>
          <LinkButton href="/panel/onboarding" variant="outline" className="mt-5">
            {payout ? "Actualizar datos bancarios" : "Agregar datos bancarios"}
          </LinkButton>
        </CardContent>
      </Card>
    </div>
  );
}
