import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { formatCLP, formatDate } from "@/lib/utils";
import { CommissionActions } from "./commission-actions";

const kindLabels: Record<string, string> = {
  arriendo: "Arriendo",
  venta: "Venta",
  cancelacion: "Cancelación",
};

export default async function ComisionesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/comisiones");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,is_master")
    .eq("id", user.id)
    .maybeSingle();

  const isSuperuser = profile?.role === "superusuario";

  let query = supabase
    .from("commission_debts")
    .select("*")
    .order("created_at", { ascending: false });

  if (!isSuperuser) {
    query = query.eq("owner_id", user.id);
  }

  const { data: debts } = await query;
  const ownerIds = Array.from(new Set((debts ?? []).map((debt) => debt.owner_id)));
  let profiles: { id: string; first_name: string | null; last_name: string | null; email: string }[] = [];

  if (isSuperuser && ownerIds.length > 0) {
    const { data } = await supabase
      .from("profiles")
      .select("id,first_name,last_name,email")
      .in("id", ownerIds);
    profiles = data ?? [];
  }

  const ownerNames = new Map(
    profiles.map((item) => [
      item.id,
      [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email,
    ]),
  );

  const pending = (debts ?? []).filter((debt) => debt.status === "pendiente");
  const pendingTotal = pending.reduce((sum, debt) => sum + debt.amount, 0);
  const paidTotal = (debts ?? [])
    .filter((debt) => debt.status === "pagada")
    .reduce((sum, debt) => sum + debt.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Comisiones
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {isSuperuser ? "Comisiones de propietarios." : "Tus comisiones."}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {isSuperuser
            ? "Revisa las deudas de comisión y marca los pagos recibidos fuera de la app."
            : "Estas son las comisiones que debes a la plataforma. Una deuda impaga después de 7 días suspende tus publicaciones."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Pendiente
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-primary">
              {formatCLP(pendingTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Pagado
            </p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {formatCLP(paidTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Deudas
            </p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {debts?.length ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {!debts || debts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay comisiones registradas.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {debts.map((debt) => (
            <Card key={debt.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{kindLabels[debt.kind] ?? debt.kind}</p>
                    <Badge tone={debt.status === "pagada" ? "success" : debt.status === "pendiente" ? "warning" : "neutral"}>
                      {debt.status}
                    </Badge>
                    {isSuperuser && (
                      <Badge tone="gold">
                        {ownerNames.get(debt.owner_id) ?? debt.owner_id.slice(0, 8)}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Creada {formatDate(debt.created_at)} · Vence{" "}
                    {formatDate(debt.due_at)}
                    {debt.reference ? ` · Referencia ${debt.reference}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-display text-xl font-semibold">
                    {formatCLP(debt.amount)}
                  </p>
                  {isSuperuser && debt.status === "pendiente" && (
                    <CommissionActions debtId={debt.id} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
