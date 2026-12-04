import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateRange } from "@/lib/utils";
import { EventRequestForm } from "./event-request-form";

const statusTones: Record<
  string,
  "neutral" | "gold" | "success" | "warning" | "danger"
> = {
  pendiente: "warning",
  aprobado: "success",
  rechazado: "danger",
  archivado: "neutral",
};

const statusLabels: Record<string, string> = {
  pendiente: "Pendiente",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
  archivado: "Archivado",
};

export default async function SolicitudesEventoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/solicitudes-evento");

  const [{ data: profile }, { data: events }] = await Promise.all([
    supabase
      .from("profiles")
      .select("status,role")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("events")
      .select(
        "id,name,place,start_date,end_date,description,status,rejection_reason,created_at",
      )
      .eq("requested_by", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const validated = profile?.status === "validado";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Eventos
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Mis solicitudes de evento.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Solicita un evento para que los propietarios puedan habilitar sus
          trajes. El superusuario revisa cada solicitud.
        </p>
      </div>

      {!validated ? (
        <Card>
          <CardHeader>
            <CardTitle>Primero valida tu cuenta</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              Para solicitar eventos necesitas una cuenta validada. Completa tus
              datos y espera la revisión del superusuario.
            </p>
            <LinkButton href="/panel/onboarding" className="mt-5">
              Completar mis datos
            </LinkButton>
          </CardContent>
        </Card>
      ) : (
        <EventRequestForm />
      )}

      <div>
        <h2 className="font-display text-2xl font-semibold">
          Historial de solicitudes
        </h2>
        <p className="mt-1 text-sm text-muted">
          Aquí puedes ver el estado y el motivo de rechazo de cada evento.
        </p>
      </div>

      {!events || events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            Todavía no has solicitado ningún evento.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {events.map((event) => (
            <Card key={event.id}>
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold">
                        {event.name}
                      </h3>
                      <Badge tone={statusTones[event.status] ?? "neutral"}>
                        {statusLabels[event.status] ?? event.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {event.place} ·{" "}
                      {formatDateRange(event.start_date, event.end_date)}
                    </p>
                  </div>
                  <p className="text-xs text-muted">
                    Solicitado el {formatDate(event.created_at)}
                  </p>
                </div>

                {event.description && (
                  <p className="mt-4 text-sm leading-6 text-muted">
                    {event.description}
                  </p>
                )}

                {event.status === "rechazado" && event.rejection_reason && (
                  <p className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    Motivo: {event.rejection_reason}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
