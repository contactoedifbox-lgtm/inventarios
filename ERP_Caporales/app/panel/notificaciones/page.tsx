import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { NotificationActions } from "./notification-actions";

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

export default async function NotificacionesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/notificaciones");

  const { data: notifications } = await supabase
    .from("notifications")
    .select("id,type,payload,read_at,created_at")
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const unread = (notifications ?? []).filter((item) => !item.read_at).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Notificaciones
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Tu actividad.
          </h1>
          <p className="mt-2 text-sm text-muted">
            {unread > 0 ? `${unread} notificación(es) sin leer.` : "Todo al día."}
          </p>
        </div>
        <NotificationActions />
      </div>

      {!notifications || notifications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No tienes notificaciones todavía.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {notifications.map((notification) => (
            <Card
              key={notification.id}
              className={notification.read_at ? "" : "border-primary/30 bg-primary/5"}
            >
              <CardContent className="flex flex-col justify-between gap-2 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">
                      {typeLabels[notification.type] ?? notification.type}
                    </p>
                    {!notification.read_at && <Badge tone="warning">Nueva</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatDate(notification.created_at)}
                  </p>
                </div>
                <p className="text-xs text-muted">
                  {notification.payload &&
                  typeof notification.payload === "object" &&
                  "name" in notification.payload
                    ? String((notification.payload as { name?: unknown }).name)
                    : ""}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
