import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { AdminEventsTable, type AdminEventRow } from "./admin-events-table";

export default async function AdminEventosPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/eventos");

  const { data: me } = await supabase
    .from("profiles")
    .select("role,is_master")
    .eq("id", user.id)
    .maybeSingle();

  if (!me || me.role !== "superusuario") {
    redirect("/panel");
  }

  const [{ data: events }, { data: profiles }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id,name,place,start_date,end_date,description,status,rejection_reason,requested_by,approved_by,created_at,archived_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id,first_name,last_name,email"),
  ]);

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [
      profile.id,
      [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
        profile.email,
    ]),
  );

  const rows: AdminEventRow[] = (events ?? []).map((event) => ({
    id: event.id,
    name: event.name,
    place: event.place,
    start_date: event.start_date,
    end_date: event.end_date,
    description: event.description,
    status: event.status,
    rejection_reason: event.rejection_reason,
    requested_by: event.requested_by,
    requester: event.requested_by
      ? profileMap.get(event.requested_by) ?? null
      : null,
    created_at: event.created_at,
    approved_by: event.approved_by,
    archived_at: event.archived_at,
  }));

  const pending = rows.filter((row) => row.status === "pendiente").length;
  const approved = rows.filter((row) => row.status === "aprobado").length;
  const rejected = rows.filter((row) => row.status === "rechazado").length;
  const archived = rows.filter((row) => row.status === "archivado").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Administración
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Eventos.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Revisa solicitudes, aprueba o rechaza eventos y archiva los que ya
          terminaron. Los eventos aprobados aparecen en el catálogo público.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Pendientes", pending],
          ["Aprobados", approved],
          ["Rechazados", rejected],
          ["Archivados", archived],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {label}
              </p>
              <p className="mt-2 font-display text-3xl font-semibold">
                {value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <AdminEventsTable rows={rows} />
    </div>
  );
}
