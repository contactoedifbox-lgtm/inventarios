import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export default async function AuditoriaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/auditoria");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "superusuario") redirect("/panel");

  const [{ data: audit }, { data: profiles }] = await Promise.all([
    supabase
      .from("admin_audit")
      .select("id,actor_id,action,entity_type,entity_id,before,after,reason,created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("profiles").select("id,first_name,last_name,email"),
  ]);

  const names = new Map(
    (profiles ?? []).map((item) => [
      item.id,
      [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email,
    ]),
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Administración
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Auditoría.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Registro append-only de las acciones administrativas más recientes.
        </p>
      </div>

      {!audit || audit.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay acciones registradas.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2">
          {audit.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="gold">{item.action}</Badge>
                    <span className="text-xs text-muted">
                      {item.entity_type} {item.entity_id?.slice(0, 8) ?? ""}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {item.actor_id
                      ? names.get(item.actor_id) ?? item.actor_id.slice(0, 8)
                      : "Sistema"}{" "}
                    · {formatDate(item.created_at)}
                    {item.reason ? ` · ${item.reason}` : ""}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
