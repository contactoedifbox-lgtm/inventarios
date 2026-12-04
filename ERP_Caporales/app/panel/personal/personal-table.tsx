"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useImageViewer } from "@/components/image-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";

export type PersonalRow = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  rut: string | null;
  address: string | null;
  phone: string | null;
  role: "cliente" | "propietario" | "superusuario";
  is_master: boolean;
  status: string;
  requested_role: string | null;
  created_at: string;
  validated_at: string | null;
  identity: {
    status: string;
    rejection_reason: string | null;
    frontUrl: string | null;
    backUrl: string | null;
  } | null;
  payout: {
    bank_name: string;
    account_type: string;
    account_number: string;
    holder_name: string;
    holder_rut: string;
  } | null;
};

type Action =
  | { type: "approve"; row: PersonalRow }
  | { type: "reject"; row: PersonalRow }
  | { type: "block"; row: PersonalRow }
  | { type: "unblock"; row: PersonalRow }
  | { type: "role"; row: PersonalRow; role: string };

const roleLabels: Record<string, string> = {
  cliente: "Cliente",
  propietario: "Propietario",
  superusuario: "Superusuario",
};

const statusTones: Record<
  string,
  "neutral" | "gold" | "success" | "warning" | "danger"
> = {
  pendiente: "warning",
  validado: "success",
  rechazado: "danger",
  bloqueado: "danger",
  inactivo: "neutral",
};

const statusLabels: Record<string, string> = {
  pendiente: "Pendiente",
  validado: "Validado",
  rechazado: "Rechazado",
  bloqueado: "Bloqueado",
  inactivo: "Inactivo",
};

function fullName(row: PersonalRow) {
  return (
    [row.first_name, row.last_name].filter(Boolean).join(" ") ||
    row.email.split("@")[0]
  );
}

function maskAccount(value: string) {
  if (value.length <= 4) return value;
  return `•••• ${value.slice(-4)}`;
}

export function PersonalTable({
  rows,
  currentUserId,
  isMaster,
}: {
  rows: PersonalRow[];
  currentUserId: string;
  isMaster: boolean;
}) {
  const router = useRouter();
  const { openImages } = useImageViewer();
  const [supabase] = useState(() => createClient());
  const [filter, setFilter] = useState("todos");
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const filtered = useMemo(() => {
    if (filter === "todos") return rows;
    if (filter === "solicitudes") {
      return rows.filter((row) => row.requested_role === "propietario");
    }
    if (["cliente", "propietario", "superusuario"].includes(filter)) {
      return rows.filter((row) => row.role === filter);
    }
    return rows.filter((row) => row.status === filter);
  }, [filter, rows]);

  const filters = [
    ["todos", "Todos"],
    ["pendiente", "Pendientes"],
    ["cliente", "Clientes"],
    ["propietario", "Propietarios"],
    ["superusuario", "Superusuarios"],
    ["bloqueado", "Bloqueados"],
    ["solicitudes", "Solicitudes"],
  ];

  function openAction(nextAction: Action) {
    setAction(nextAction);
    setReason("");
    setError(null);
  }

  function closeAction() {
    setAction(null);
    setReason("");
    setError(null);
  }

  async function confirmAction() {
    if (!action) return;
    setError(null);
    setLoading(true);

    try {
      if (action.type === "approve") {
        const { error: rpcError } = await supabase.rpc(
          "review_identity_document",
          {
            p_profile_id: action.row.id,
            p_approve: true,
            p_reason: null,
          },
        );
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "reject") {
        if (!reason.trim()) throw new Error("Indica el motivo del rechazo.");
        const { error: rpcError } = await supabase.rpc(
          "review_identity_document",
          {
            p_profile_id: action.row.id,
            p_approve: false,
            p_reason: reason.trim(),
          },
        );
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "block") {
        if (!reason.trim()) throw new Error("Indica el motivo del bloqueo.");
        const { error: rpcError } = await supabase.rpc("block_user", {
          p_profile_id: action.row.id,
          p_block: true,
          p_reason: reason.trim(),
        });
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "unblock") {
        const { error: rpcError } = await supabase.rpc("block_user", {
          p_profile_id: action.row.id,
          p_block: false,
          p_reason: reason.trim() || null,
        });
        if (rpcError) throw new Error(rpcError.message);
      } else if (action.type === "role") {
        const { error: rpcError } = await supabase.rpc("change_user_role", {
          p_profile_id: action.row.id,
          p_role: action.role as "cliente" | "propietario" | "superusuario",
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
    switch (current.type) {
      case "approve":
        return "Aprobar cuenta";
      case "reject":
        return "Rechazar cuenta";
      case "block":
        return "Bloquear cuenta";
      case "unblock":
        return "Desbloquear cuenta";
      case "role":
        return `Cambiar rol a ${roleLabels[current.role] ?? current.role}`;
    }
  }

  const needsReason =
    action?.type === "reject" || action?.type === "block";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={
              filter === value
                ? "rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:text-foreground"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay cuentas que coincidan con este filtro.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filtered.map((row) => {
            const isSelf = row.id === currentUserId;
            const roleLocked =
              isSelf ||
              row.is_master ||
              (row.role === "superusuario" && !isMaster);
            const identityImages = row.identity
              ? [
                  row.identity.frontUrl
                    ? {
                        src: row.identity.frontUrl,
                        alt: `Carnet frente · ${fullName(row)}`,
                        title: `Carnet frente · ${fullName(row)}`,
                      }
                    : null,
                  row.identity.backUrl
                    ? {
                        src: row.identity.backUrl,
                        alt: `Carnet reverso · ${fullName(row)}`,
                        title: `Carnet reverso · ${fullName(row)}`,
                      }
                    : null,
                ].filter(
                  (
                    item,
                  ): item is { src: string; alt: string; title: string } =>
                    Boolean(item),
                )
              : [];

            return (
              <Card key={row.id}>
                <CardContent className="space-y-5 p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-semibold">
                          {fullName(row)}
                        </h3>
                        <Badge tone={statusTones[row.status] ?? "neutral"}>
                          {statusLabels[row.status] ?? row.status}
                        </Badge>
                        <Badge tone="gold">
                          {roleLabels[row.role] ?? row.role}
                        </Badge>
                        {row.is_master && <Badge tone="gold">Maestro</Badge>}
                        {row.requested_role === "propietario" && (
                          <Badge tone="warning">Solicita propietario</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted">{row.email}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {row.requested_role &&
                        row.requested_role !== row.role &&
                        !isSelf &&
                        !row.is_master && (
                          <Button
                            size="sm"
                            onClick={() =>
                              openAction({
                                type: "role",
                                row,
                                role: row.requested_role as string,
                              })
                            }
                          >
                            Aplicar solicitud:{" "}
                            {roleLabels[row.requested_role] ?? row.requested_role}
                          </Button>
                        )}
                      {row.status === "pendiente" && row.identity && (
                        <>
                          <Button
                            size="sm"
                            onClick={() =>
                              openAction({ type: "approve", row })
                            }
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
                      {row.status === "bloqueado" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAction({ type: "unblock", row })}
                        >
                          Desbloquear
                        </Button>
                      ) : (
                        !row.is_master &&
                        !isSelf && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openAction({ type: "block", row })}
                          >
                            Bloquear
                          </Button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="grid gap-x-8 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        RUT
                      </p>
                      <p className="mt-1">{row.rut || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Teléfono
                      </p>
                      <p className="mt-1">{row.phone || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Creada
                      </p>
                      <p className="mt-1">{formatDate(row.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Validada
                      </p>
                      <p className="mt-1">
                        {row.validated_at ? formatDate(row.validated_at) : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 border-t border-border pt-4 lg:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Carnet
                      </p>
                      {row.identity ? (
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                          <Badge tone={row.identity.status === "aprobado" ? "success" : row.identity.status === "rechazado" ? "danger" : "warning"}>
                            {row.identity.status}
                          </Badge>
                          {row.identity.frontUrl && (
                            <button
                              type="button"
                              onClick={() => openImages(identityImages, 0)}
                              className="font-semibold text-primary"
                            >
                              Ver frente
                            </button>
                          )}
                          {row.identity.backUrl && (
                            <button
                              type="button"
                              onClick={() => openImages(identityImages, 1)}
                              className="font-semibold text-primary"
                            >
                              Ver reverso
                            </button>
                          )}
                          {row.identity.rejection_reason && (
                            <p className="w-full text-xs text-danger">
                              Motivo: {row.identity.rejection_reason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-muted">
                          Sin carnet cargado.
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                        Datos bancarios
                      </p>
                      {row.payout ? (
                        <p className="mt-2 text-sm text-muted">
                          {row.payout.bank_name} · {row.payout.account_type} ·{" "}
                          {maskAccount(row.payout.account_number)} ·{" "}
                          {row.payout.holder_name}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-muted">
                          Sin datos bancarios.
                        </p>
                      )}
                      {row.requested_role === "propietario" && !row.payout && (
                        <p className="mt-1 text-xs text-primary">
                          Solicitó ser propietario, pero aún no tiene datos
                          bancarios. El cambio será rechazado hasta que los
                          agregue.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted">Ajuste de rol:</span>
                      <Select
                        value={row.role}
                        disabled={roleLocked}
                        onChange={(event) =>
                          openAction({
                            type: "role",
                            row,
                            role: event.target.value,
                          })
                        }
                        className="h-9 w-44"
                      >
                        <option value="cliente">Cliente</option>
                        <option value="propietario">Propietario</option>
                        <option value="superusuario">Superusuario</option>
                      </Select>
                    </div>
                    {roleLocked && (
                      <p className="text-xs text-muted">
                        {isSelf
                          ? "No puedes cambiar tu propio rol."
                          : row.is_master
                            ? "La cuenta maestra no se cambia desde aquí."
                            : "Solo el maestro puede cambiar este rol."}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {action && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 p-6">
              <div>
                <h3 className="font-display text-2xl font-semibold">
                  {actionTitle(action)}
                </h3>
                <p className="mt-1 text-sm text-muted">
                  {fullName(action.row)} · {action.row.email}
                </p>
              </div>

              {(needsReason || action.type === "role" || action.type === "unblock") && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    {needsReason ? "Motivo (obligatorio)" : "Motivo (opcional)"}
                  </label>
                  <Textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Describe el motivo de la acción"
                  />
                </div>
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
