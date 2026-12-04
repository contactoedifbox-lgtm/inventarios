"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatDateRange } from "@/lib/utils";

export type AdminEventRow = {
  id: string;
  name: string;
  place: string;
  start_date: string;
  end_date: string;
  description: string | null;
  status: string;
  rejection_reason: string | null;
  requested_by: string | null;
  requester: string | null;
  created_at: string;
  approved_by: string | null;
  archived_at: string | null;
};

type Action =
  | { type: "reject"; row: AdminEventRow }
  | { type: "archive"; row: AdminEventRow }
  | { type: "edit"; row: AdminEventRow }
  | { type: "create" };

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

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function AdminEventsTable({ rows }: { rows: AdminEventRow[] }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [filter, setFilter] = useState("todos");
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");

  const minDate = today();

  const filtered = useMemo(() => {
    if (filter === "todos") return rows;
    return rows.filter((row) => row.status === filter);
  }, [filter, rows]);

  const filters = [
    ["todos", "Todos"],
    ["pendiente", "Pendientes"],
    ["aprobado", "Aprobados"],
    ["rechazado", "Rechazados"],
    ["archivado", "Archivados"],
  ];

  function openAction(nextAction: Action) {
    setAction(nextAction);
    setReason("");
    setError(null);
    if (nextAction.type === "create") {
      setName("");
      setPlace("");
      setStartDate("");
      setEndDate("");
      setDescription("");
    }
    if (nextAction.type === "edit") {
      setName(nextAction.row.name);
      setPlace(nextAction.row.place);
      setStartDate(nextAction.row.start_date);
      setEndDate(nextAction.row.end_date);
      setDescription(nextAction.row.description ?? "");
    }
  }

  function closeAction() {
    setAction(null);
    setReason("");
    setError(null);
  }

  async function approve(row: AdminEventRow) {
    setError(null);
    setLoading(true);
    const { error: rpcError } = await supabase.rpc("approve_event", {
      p_event_id: row.id,
      p_reason: null,
    });
    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }
    setLoading(false);
    router.refresh();
  }

  async function confirmAction() {
    if (!action) return;
    setError(null);
    setLoading(true);

    try {
      if (action.type === "reject") {
        if (!reason.trim()) throw new Error("Indica el motivo del rechazo.");
        const { error: rpcError } = await supabase.rpc("reject_event", {
          p_event_id: action.row.id,
          p_reason: reason.trim(),
        });
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "archive") {
        const { error: rpcError } = await supabase.rpc("archive_event", {
          p_event_id: action.row.id,
          p_reason: reason.trim() || null,
        });
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "create") {
        if (!name.trim() || !place.trim()) {
          throw new Error("El nombre y el lugar son obligatorios.");
        }
        if (!startDate || !endDate || endDate < startDate) {
          throw new Error("Las fechas del evento no son válidas.");
        }
        const { error: rpcError } = await supabase.rpc("create_event_admin", {
          p_name: name.trim(),
          p_place: place.trim(),
          p_start_date: startDate,
          p_end_date: endDate,
          p_description: description.trim() || null,
          p_reason: reason.trim() || null,
        });
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "edit") {
        if (!name.trim() || !place.trim()) {
          throw new Error("El nombre y el lugar son obligatorios.");
        }
        if (!startDate || !endDate || endDate < startDate) {
          throw new Error("Las fechas del evento no son válidas.");
        }
        const { error: rpcError } = await supabase.rpc("update_event", {
          p_event_id: action.row.id,
          p_name: name.trim(),
          p_place: place.trim(),
          p_start_date: startDate,
          p_end_date: endDate,
          p_description: description.trim() || null,
          p_reason: reason.trim() || null,
        });
        if (rpcError) throw new Error(rpcError.message);
      }

      closeAction();
      router.refresh();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "No se pudo completar la acción.",
      );
    } finally {
      setLoading(false);
    }
  }

  function actionTitle(current: Action) {
    if (current.type === "reject") return "Rechazar evento";
    if (current.type === "archive") return "Archivar evento";
    if (current.type === "edit") return "Editar evento";
    return "Crear evento";
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={
                filter === value
                  ? "rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  : "rounded-full border border-border bg-surface px-4 py-2 text-sm text-muted hover:text-foreground"
              }
            >
              {label}
            </button>
          ))}
        </div>
        <Button onClick={() => openAction({ type: "create" })}>
          Crear evento
        </Button>
      </div>

      {error && !action && (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay eventos que coincidan con este filtro.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filtered.map((row) => (
            <Card key={row.id}>
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold">
                        {row.name}
                      </h3>
                      <Badge tone={statusTones[row.status] ?? "neutral"}>
                        {statusLabels[row.status] ?? row.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {row.place} ·{" "}
                      {formatDateRange(row.start_date, row.end_date)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {row.requester
                        ? `Solicitado por ${row.requester}`
                        : "Creado por administración"}{" "}
                      · {formatDate(row.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {row.status === "pendiente" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => approve(row)}
                          disabled={loading}
                        >
                          Aprobar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAction({ type: "reject", row })}
                        >
                          Rechazar
                        </Button>
                      </>
                    )}
                    {row.status === "rechazado" && (
                      <Button
                        size="sm"
                        onClick={() => approve(row)}
                        disabled={loading}
                      >
                        Aprobar
                      </Button>
                    )}
                    {row.status !== "archivado" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openAction({ type: "edit", row })}
                      >
                        Editar
                      </Button>
                    )}
                    {row.status !== "archivado" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openAction({ type: "archive", row })}
                      >
                        Archivar
                      </Button>
                    )}
                  </div>
                </div>

                {row.description && (
                  <p className="mt-4 text-sm leading-6 text-muted">
                    {row.description}
                  </p>
                )}

                {row.rejection_reason && (
                  <p className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    Motivo del rechazo: {row.rejection_reason}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {action && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 backdrop-blur-sm p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
            <CardContent className="space-y-4 p-6">
              <h3 className="font-display text-2xl font-semibold">
                {actionTitle(action)}
              </h3>

              {action.type === "create" || action.type === "edit" ? (
                <>
                  {action.type === "edit" && (
                    <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-primary">
                      Si cambias las fechas, los arriendos activos de este
                      evento se desplazan y pueden resolverse conflictos.
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="adminEventName">Nombre</Label>
                      <Input
                        id="adminEventName"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Mil Tambores"
                      />
                    </div>
                    <div>
                      <Label htmlFor="adminEventPlace">Lugar</Label>
                      <Input
                        id="adminEventPlace"
                        value={place}
                        onChange={(event) => setPlace(event.target.value)}
                        placeholder="Valparaíso"
                      />
                    </div>
                    <div>
                      <Label htmlFor="adminEventStart">Inicio</Label>
                      <Input
                        id="adminEventStart"
                        type="date"
                        min={minDate}
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="adminEventEnd">Fin</Label>
                      <Input
                        id="adminEventEnd"
                        type="date"
                        min={startDate || minDate}
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="adminEventDescription">Descripción</Label>
                    <Textarea
                      id="adminEventDescription"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Detalles del evento."
                    />
                  </div>
                  <div>
                    <Label htmlFor="adminEventReason">Motivo (opcional)</Label>
                    <Textarea
                      id="adminEventReason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Motivo de la creación directa."
                    />
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted">
                    {action.row.name} · {action.row.place}
                  </p>
                  <div>
                    <Label htmlFor="actionReason">
                      {action.type === "reject"
                        ? "Motivo (obligatorio)"
                        : "Motivo (opcional)"}
                    </Label>
                    <Textarea
                      id="actionReason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Describe el motivo de la acción"
                    />
                  </div>
                </>
              )}

              {error && (
                <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={closeAction} disabled={loading}>
                  Cancelar
                </Button>
                <Button onClick={confirmAction} disabled={loading}>
                  {loading ? "Procesando…" : "Confirmar"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
