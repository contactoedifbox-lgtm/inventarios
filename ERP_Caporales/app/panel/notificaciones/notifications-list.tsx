"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatDateRange } from "@/lib/utils";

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
  transaccion_reasignada: "Transacción reasignada",
  transaccion_expirada: "Transacción expirada",
  transaccion_entregada: "Transacción entregada",
  transaccion_completada: "Transacción completada",
  saldo_en_revision: "Saldo en revisión",
  saldo_confirmado: "Saldo confirmado",
  venta_recibida: "Venta recibida",
  no_devolucion_reportada: "No devolución reportada",
  sancion_no_devolucion: "Sanción por no devolución",
  sancion_revertida: "Sanción por no devolución revertida",
  apelacion_no_devolucion: "Apelación de no devolución",
  apelacion_registrada: "Apelación registrada",
};

const fieldLabels: Record<string, string> = {
  reason: "Motivo",
  status: "Estado",
};

type EventDetails = {
  name: string;
  place: string;
  start_date: string;
  end_date: string;
  description: string | null;
  status: string;
  rejection_reason: string | null;
};

function payloadObject(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }
  return payload as Record<string, unknown>;
}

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
  const [eventDetails, setEventDetails] = useState<EventDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  async function open(notification: NotificationItem) {
    setError(null);
    setSelected(notification);
    setEventDetails(null);

    const payload = payloadObject(notification.payload);
    const eventId = payload.event_id ? String(payload.event_id) : null;

    if (notification.type.startsWith("evento_") && eventId) {
      const { data } = await supabase
        .from("events")
        .select(
          "name,place,start_date,end_date,description,status,rejection_reason",
        )
        .eq("id", eventId)
        .maybeSingle();

      if (data) setEventDetails(data);
    }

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

  const selectedPayload = selected ? payloadObject(selected.payload) : {};
  const isEventNotification = selected?.type.startsWith("evento_") ?? false;
  const eventName =
    eventDetails?.name ??
    (selectedPayload.name ? String(selectedPayload.name) : "Evento");
  const eventPlace =
    eventDetails?.place ??
    (selectedPayload.place ? String(selectedPayload.place) : "");
  const eventStart =
    eventDetails?.start_date ??
    (selectedPayload.start_date ? String(selectedPayload.start_date) : null);
  const eventEnd =
    eventDetails?.end_date ??
    (selectedPayload.end_date ? String(selectedPayload.end_date) : null);
  const eventDescription =
    eventDetails?.description ??
    (selectedPayload.description ? String(selectedPayload.description) : null);
  const eventStatus =
    eventDetails?.status ??
    (selectedPayload.status ? String(selectedPayload.status) : null);
  const eventReason =
    eventDetails?.rejection_reason ??
    (selectedPayload.reason ? String(selectedPayload.reason) : null);
  const transactionId = selectedPayload.transaction_id
    ? String(selectedPayload.transaction_id)
    : null;
  const hiddenPayloadKeys = new Set([
    "event_id",
    "transaction_id",
    "costume_id",
    "owner",
    "name",
    "place",
    "start_date",
    "end_date",
    "description",
  ]);
  const visiblePayload = Object.entries(selectedPayload).filter(
    ([key, value]) =>
      !hiddenPayloadKeys.has(key) &&
      value !== null &&
      value !== undefined &&
      value !== "",
  );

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 backdrop-blur-sm p-4">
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

              <div className="space-y-4 border-t border-border pt-4">
                {isEventNotification ? (
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Evento
                      </p>
                      <p className="mt-1 font-display text-lg font-semibold">
                        {eventName}
                      </p>
                      {eventPlace && (
                        <p className="text-sm text-muted">{eventPlace}</p>
                      )}
                      {eventStart && eventEnd && (
                        <p className="mt-1 text-sm text-muted">
                          {formatDateRange(eventStart, eventEnd)}
                        </p>
                      )}
                      {eventDescription && (
                        <p className="mt-3 text-sm leading-6 text-muted">
                          {eventDescription}
                        </p>
                      )}
                    </div>

                    {eventStatus && (
                      <Badge
                        tone={
                          eventStatus === "aprobado"
                            ? "success"
                            : eventStatus === "rechazado"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {eventStatus}
                      </Badge>
                    )}

                    {eventReason && (
                      <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                        Motivo: {eventReason}
                      </p>
                    )}

                    <Link
                      href="/eventos"
                      className="inline-flex text-sm font-semibold text-primary"
                    >
                      Ver eventos →
                    </Link>
                  </div>
                ) : (
                  <>
                    {visiblePayload.length > 0 && (
                      <dl className="grid gap-3 text-sm">
                        {visiblePayload.map(([key, value]) => (
                          <div key={key}>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                              {fieldLabels[key] ?? key}
                            </dt>
                            <dd className="mt-0.5 break-words text-foreground">
                              {String(value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    {transactionId && (
                      <Link
                        href="/panel/arriendos"
                        className="inline-flex text-sm font-semibold text-primary"
                      >
                        Ver mis arriendos →
                      </Link>
                    )}

                    {visiblePayload.length === 0 && !transactionId && (
                      <p className="text-sm text-muted">
                        Esta notificación no tiene más detalles.
                      </p>
                    )}
                  </>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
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
