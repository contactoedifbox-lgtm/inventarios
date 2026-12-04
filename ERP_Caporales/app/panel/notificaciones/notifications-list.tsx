"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  type: string;
  payload: unknown;
  read_at: string | null;
  created_at: string;
};

const typeLabels: Record<string, string> = {
  evento_solicitado: "Evento solicitado",
  evento_aprobado: "Evento aprobado",
  evento_rechazado: "Evento rechazado",
  evento_editado: "Evento editado",
  solicitud_recibida: "Solicitud recibida",
  pago_en_revision: "Pago en revisión",
  transaccion_aprobada: "Transacción aprobada",
  transaccion_rechazada: "Transacción rechazada",
  transaccion_cancelada: "Transacción cancelada",
  transaccion_expirada: "Transacción expirada",
  transaccion_entregada: "Transacción entregada",
  transaccion_completada: "Transacción completada",
  saldo_en_revision: "Saldo en revisión",
  saldo_confirmado: "Saldo confirmado",
  venta_recibida: "Venta recibida",
  no_devolucion_reportada: "No devolución reportada",
  sancion_no_devolucion: "Sanción por no devolución",
};

const fieldLabels: Record<string, string> = {
  event_id: "Evento",
  transaction_id: "Transacción",
  costume_id: "Traje",
  name: "Nombre",
  reason: "Motivo",
  status: "Estado",
  owner: "Propietario",
};

function payloadEntries(payload: unknown) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return [];
  }

  return Object.entries(payload as Record<string, unknown>).filter(
    ([, value]) => value !== null && value !== undefined && value !== "",
  );
}

function summary(notification: NotificationItem) {
  const entries = payloadEntries(notification.payload);
  const name = entries.find(([key]) => key === "name")?.[1];
  const reason = entries.find(([key]) => key === "reason")?.[1];
  if (name) return String(name);
  if (reason) return String(reason);
  return "Ver detalle";
}

export function NotificationsList({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [items, setItems] = useState(notifications);
  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  async function open(notification: NotificationItem) {
    setError(null);
    setSelected(notification);

    if (notification.read_at) return;

    const { error: rpcError } = await supabase.rpc("mark_notification_read", {
      p_notification_id: notification.id,
    });

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    const readAt = new Date().toISOString();
    setItems((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, read_at: readAt } : item,
      ),
    );
    setSelected((current) =>
      current && current.id === notification.id
        ? { ...current, read_at: readAt }
        : current,
    );
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted">
          No tienes notificaciones todavía.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-3">
        {items.map((notification) => (
          <button
            key={notification.id}
            type="button"
            onClick={() => open(notification)}
            className="w-full text-left"
          >
            <Card
              className={
                notification.read_at
                  ? "transition-colors hover:border-primary/40"
                  : "border-primary/40 bg-primary/5 transition-colors hover:border-primary"
              }
            >
              <CardContent className="flex flex-col justify-between gap-2 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">
                      {typeLabels[notification.type] ?? notification.type}
                    </p>
                    {!notification.read_at && <Badge tone="warning">Nueva</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatDate(notification.created_at)} · {summary(notification)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-primary">
                  Ver detalle →
                </span>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <Card className="max-h-[85vh] w-full max-w-lg overflow-y-auto">
            <CardContent className="space-y-5 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                    Notificación
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-semibold">
                    {typeLabels[selected.type] ?? selected.type}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    {formatDate(selected.created_at)}
                  </p>
                </div>
                <Badge tone={selected.read_at ? "neutral" : "warning"}>
                  {selected.read_at ? "Leída" : "Nueva"}
                </Badge>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                {payloadEntries(selected.payload).length === 0 ? (
                  <p className="text-sm text-muted">
                    Esta notificación no tiene más detalles.
                  </p>
                ) : (
                  <dl className="grid gap-3 text-sm">
                    {payloadEntries(selected.payload).map(([key, value]) => (
                      <div key={key}>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                          {fieldLabels[key] ?? key}
                        </dt>
                        <dd className="mt-0.5 break-words text-foreground">
                          {key === "transaction_id" ? (
                            <Link
                              href="/panel/arriendos"
                              className="font-semibold text-primary"
                            >
                              {String(value)} · Ver mis arriendos
                            </Link>
                          ) : key === "event_id" ? (
                            <Link
                              href="/eventos"
                              className="font-semibold text-primary"
                            >
                              {String(value)} · Ver eventos
                            </Link>
                          ) : (
                            String(value)
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="flex justify-end">
                <Button onClick={() => setSelected(null)}>Cerrar</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
