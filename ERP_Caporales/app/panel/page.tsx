import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

const statusCopy: Record<
  string,
  { label: string; tone: "neutral" | "gold" | "success" | "warning" | "danger"; body: string }
> = {
  pendiente: {
    label: "En revisión",
    tone: "warning",
    body: "Un superusuario revisará tus datos y tu carnet. Mientras tanto puedes explorar el catálogo, pero no reservar ni publicar.",
  },
  validado: {
    label: "Validado",
    tone: "success",
    body: "Tu cuenta está validada. Ya puedes reservar, arrendar, comprar o publicar trajes según tu rol.",
  },
  rechazado: {
    label: "Rechazado",
    tone: "danger",
    body: "Tu validación fue rechazada. Revisa el motivo y vuelve a enviar tus datos cuando estén corregidos.",
  },
  bloqueado: {
    label: "Bloqueado",
    tone: "danger",
    body: "Tu cuenta está bloqueada. Revisa el motivo y contacta a un superusuario para resolver el caso.",
  },
  inactivo: {
    label: "Inactivo",
    tone: "neutral",
    body: "Tu cuenta está inactiva. Contacta al equipo para reactivarla.",
  },
};

export default async function PanelPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "first_name,last_name,email,role,is_master,status,rut,address,phone,requested_role,rejection_reason,block_reason,validated_at,created_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const { data: payout } = await supabase
    .from("payout_accounts")
    .select("owner_id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No encontramos tu perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            La cuenta existe, pero el perfil no se creó correctamente. Cierra
            sesión y vuelve a entrar; si el problema continúa, contacta al
            equipo.
          </p>
        </CardContent>
      </Card>
    );
  }

  const status = statusCopy[profile.status] ?? statusCopy.pendiente;
  const displayName = profile.first_name || user.email?.split("@")[0] || "hola";
  const missingFields = [
    ["Nombre", profile.first_name],
    ["Apellidos", profile.last_name],
    ["RUT", profile.rut],
    ["Dirección", profile.address],
    ["Teléfono", profile.phone],
  ].filter(([, value]) => !value);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Mi panel
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Hola, {displayName}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            Cuenta creada el {formatDate(profile.created_at)}.
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estado de tu cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">{status.body}</p>

          {profile.status === "rechazado" && profile.rejection_reason && (
            <p className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
              Motivo: {profile.rejection_reason}
            </p>
          )}

          {profile.status === "bloqueado" && profile.block_reason && (
            <p className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
              Motivo: {profile.block_reason}
            </p>
          )}

          {profile.validated_at && (
            <p className="mt-4 text-xs text-muted">
              Validada el {formatDate(profile.validated_at)}.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Completa tu perfil</CardTitle>
          </CardHeader>
          <CardContent>
            {missingFields.length === 0 ? (
              <p className="text-sm leading-6 text-muted">
                Tus datos personales están completos. La carga de carnet y la
                edición de datos se habilitan en la Fase 1.
              </p>
            ) : (
              <>
                <p className="text-sm leading-6 text-muted">
                  Falta completar estos datos para poder validar tu cuenta:
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {missingFields.map(([label]) => (
                    <li key={label}>
                      <Badge tone="warning">{label}</Badge>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <LinkButton href="/panel/onboarding" variant="outline" className="mt-5">
              Completar o actualizar datos
            </LinkButton>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accesos rápidos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <LinkButton href="/arriendo" variant="outline" size="sm">
              Catálogo de arriendo
            </LinkButton>
            <LinkButton href="/venta" variant="outline" size="sm">
              Catálogo de venta
            </LinkButton>
            <LinkButton href="/eventos" variant="outline" size="sm">
              Eventos
            </LinkButton>
          </CardContent>
        </Card>
      </div>

      {profile.role === "cliente" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {profile.requested_role === "propietario"
                ? "Solicitud de propietario en revisión"
                : "¿Quieres publicar tus trajes?"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profile.requested_role === "propietario" ? (
              <p className="text-sm leading-6 text-muted">
                Un superusuario revisará tus datos bancarios. Cuando apruebe la
                solicitud, tu cuenta pasará a propietario y podrás publicar.
              </p>
            ) : (
              <>
                <p className="text-sm leading-6 text-muted">
                  Registra tus datos de transferencia y pasa a propietario para
                  publicar tus trajes. Los datos bancarios son obligatorios.
                </p>
                <LinkButton
                  href="/panel/solicitar-propietario"
                  variant="outline"
                  className="mt-5"
                >
                  Solicitar ser propietario
                </LinkButton>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {profile.role === "propietario" && !payout && (
        <Card>
          <CardHeader>
            <CardTitle>Completa tus datos bancarios para publicar</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              Para publicar trajes necesitas registrar tus datos de
              transferencia. Sin ellos no podrás recibir pagos de clientes.
            </p>
            <LinkButton href="/panel/onboarding" className="mt-5">
              Agregar datos bancarios
            </LinkButton>
          </CardContent>
        </Card>
      )}

      {profile.role === "propietario" && (
        <Card>
          <CardHeader>
            <CardTitle>Siguiente paso: publica tus trajes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              Cuando tu cuenta esté validada podrás crear cada traje con sus
              fotos, tallas, accesorios, eventos y precios. La publicación se
              habilita en la Fase 3.
            </p>
          </CardContent>
        </Card>
      )}

      {profile.role === "superusuario" && (
        <Card>
          <CardHeader>
            <CardTitle>Panel de administración</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              La validación de cuentas, la gestión de eventos y la supervisión
              de transacciones se habilitan en las siguientes fases.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
