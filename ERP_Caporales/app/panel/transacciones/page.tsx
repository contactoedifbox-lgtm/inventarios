import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatCLP, formatDate, formatDateTime } from "@/lib/utils";
import { ReversalAction } from "./reversal-actions";

const statusLabels: Record<string, string> = {
  solicitada: "Solicitada",
  en_revision: "En revisión",
  reservada: "Reservada",
  arrendada: "Arrendada",
  vendida: "Vendida",
  entregada: "Entregada",
  completada: "Completada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
  expirada: "Expirada",
  no_devuelto: "No devuelto",
};

const statusTones: Record<
  string,
  "neutral" | "gold" | "success" | "warning" | "danger"
> = {
  solicitada: "warning",
  en_revision: "warning",
  reservada: "gold",
  arrendada: "success",
  vendida: "success",
  entregada: "gold",
  completada: "success",
  rechazada: "danger",
  cancelada: "neutral",
  expirada: "neutral",
  no_devuelto: "danger",
};

export default async function AdminTransaccionesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/transacciones");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "superusuario") redirect("/panel");

  const [{ data: transactions }, { data: profiles }] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        "id,kind,modality,client_id,owner_id,status,total_amount,balance_amount,delivery_date,return_date,created_at,completed_at,no_return_reported_at,penalty_applied_at,penalty_reversed_at,appeal_requested_at,appeal_reason,snapshot",
      )
      .order("created_at", { ascending: false })
      .limit(100),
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
          Transacciones.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Vista de supervisión de las últimas 100 transacciones.
        </p>
      </div>

      {!transactions || transactions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay transacciones registradas.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {transactions.map((transaction) => {
            const snapshot = (transaction.snapshot ?? {}) as {
              costume?: { grouping?: string };
              event?: { name?: string } | null;
              reassignment?: unknown;
            };

            return (
              <Card key={transaction.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-semibold">
                      {snapshot.costume?.grouping ?? "Traje"}
                    </p>
                    <Badge tone="gold">
                      {transaction.kind === "arriendo" ? "Arriendo" : "Venta"}
                    </Badge>
                    <Badge tone={statusTones[transaction.status] ?? "neutral"}>
                      {statusLabels[transaction.status] ?? transaction.status}
                    </Badge>
                    {transaction.appeal_requested_at &&
                      !transaction.penalty_reversed_at && (
                        <Badge tone="warning">Apelación pendiente</Badge>
                      )}
                    {Boolean(snapshot.reassignment) && (
                      <Badge tone="warning">Reasignado</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    Cliente: {names.get(transaction.client_id) ?? "—"} ·
                    Propietario: {names.get(transaction.owner_id) ?? "—"}
                    {snapshot.event?.name ? ` · Evento: ${snapshot.event.name}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
                    <span>Total: {formatCLP(transaction.total_amount)}</span>
                    <span>Saldo: {formatCLP(transaction.balance_amount)}</span>
                    <span>Creada: {formatDate(transaction.created_at)}</span>
                    {transaction.completed_at && (
                      <span>Completada: {formatDate(transaction.completed_at)}</span>
                    )}
                    {transaction.penalty_applied_at && (
                      <span>
                        Sanción aplicada: {formatDate(transaction.penalty_applied_at)}
                      </span>
                    )}
                  </div>
                  {transaction.appeal_requested_at &&
                    !transaction.penalty_reversed_at && (
                      <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-foreground">
                        Apelación del cliente: {transaction.appeal_reason}
                        <span className="mt-1 block text-xs text-muted">
                          Enviada el{" "}
                          {formatDateTime(transaction.appeal_requested_at)}
                        </span>
                      </p>
                    )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <LinkButton
                      href={`/panel/arriendos/${transaction.id}/contrato`}
                      variant="outline"
                      size="sm"
                    >
                      Contrato
                    </LinkButton>
                    {transaction.no_return_reported_at && (
                      <LinkButton
                        href={`/panel/arriendos/${transaction.id}/expediente`}
                        variant="outline"
                        size="sm"
                      >
                        Expediente
                      </LinkButton>
                    )}
                    {transaction.no_return_reported_at &&
                      !transaction.penalty_reversed_at && (
                        <ReversalAction transactionId={transaction.id} />
                      )}
                    {transaction.penalty_reversed_at && (
                      <span className="inline-flex items-center rounded-full border border-success/20 bg-success-soft px-3 py-1 text-xs font-semibold text-success-foreground">
                        Sanción revertida
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
