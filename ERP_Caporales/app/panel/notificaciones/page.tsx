import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationActions } from "./notification-actions";
import { NotificationsList } from "./notifications-list";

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

      <NotificationsList notifications={notifications ?? []} />
    </div>
  );
}
