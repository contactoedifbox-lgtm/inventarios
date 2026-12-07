"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useImageViewer } from "@/components/image-viewer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LinkButton } from "@/components/ui/link-button";
import { compressImage } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import { formatCLP, formatDate, formatDateTime } from "@/lib/utils";

export type TransactionPayment = {
  id: string;
  kind: string;
  amount: number;
  status: string;
  proofUrl: string | null;
};

export type TransactionRow = {
  id: string;
  kind: string;
  modality: string;
  client_id: string;
  owner_id: string;
  status: string;
  total_amount: number;
  abono_amount: number;
  balance_amount: number;
  delivery_date: string | null;
  return_date: string | null;
  created_at: string;
  approved_at: string | null;
  delivered_at: string | null;
  returned_at: string | null;
  completed_at: string | null;
  no_return_reported_at: string | null;
  penalty_applied_at: string | null;
  penalty_reversed_at: string | null;
  appeal_requested_at: string | null;
  appeal_reason: string | null;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  snapshot: unknown;
  payments: TransactionPayment[];
};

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

function snapshotData(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== "object") {
    return {
      grouping: "Traje",
      event: null as string | null,
      reassigned: false,
    };
  }
  const data = snapshot as {
    costume?: { grouping?: string; category?: string };
    event?: { name?: string } | null;
    reassignment?: unknown;
  };
  return {
    grouping: data.costume?.grouping ?? "Traje",
    event: data.event?.name ?? null,
    reassigned: Boolean(data.reassignment),
  };
}

function ProofUploader({
  transactionId,
  mode,
  onDone,
}: {
  transactionId: string;
  mode: "initial" | "balance";
  onDone: () => void;
}) {
  const [supabase] = useState(() => createClient());
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    setError(null);
    if (!file) {
      setError("Selecciona un archivo.");
      return;
    }

    setLoading(true);

    try {
      const compressed = await compressImage(file, {
        maxDimension: 1600,
        quality: 0.82,
        maxBytes: 900_000,
      });
      const extension =
        compressed.name.split(".").pop()?.toLowerCase() ?? "webp";
      const path = `${transactionId}/${mode}-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(path, compressed, {
          contentType: compressed.type,
          upsert: false,
          cacheControl: "3600",
        });

      if (uploadError) throw new Error(uploadError.message);

      const rpc = mode === "initial" ? "attach_payment_proof" : "submit_balance_payment";
      const { error: rpcError } = await supabase.rpc(rpc, {
        p_transaction_id: transactionId,
        p_proof_path: path,
      });

      if (rpcError) throw new Error(rpcError.message);

      onDone();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No se pudo subir el comprobante.",
      );
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        className="block w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted file:mr-2 file:rounded-full file:border-0 file:bg-accent-soft file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-primary"
      />
      <Button size="sm" onClick={upload} disabled={loading}>
        {loading
          ? "Subiendo…"
          : mode === "initial"
            ? "Subir comprobante"
            : "Enviar comprobante de saldo"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function TransactionsTable({
  rows,
  userId,
}: {
  rows: TransactionRow[];
  userId: string;
}) {
  const router = useRouter();
  const { openImages } = useImageViewer();
  const [supabase] = useState(() => createClient());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState<TransactionRow | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({
    limpieza: "8",
    puntualidad: "8",
    respuesta: "8",
    estado: "8",
    plazos: "8",
  });
  const [noReturnFlag, setNoReturnFlag] = useState(false);

  function refresh() {
    router.refresh();
  }

  async function run(
    row: TransactionRow,
    rpc: string,
    args: Record<string, unknown>,
  ) {
    setError(null);
    setBusy(row.id);
    const { error: rpcError } = await (supabase.rpc as any)(rpc, args);
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    refresh();
  }

  async function reject(row: TransactionRow) {
    const reason = window.prompt("Motivo del rechazo");
    if (!reason?.trim()) return;
    await run(row, "reject_transaction", {
      p_transaction_id: row.id,
      p_reason: reason.trim(),
    });
  }

  async function cancel(row: TransactionRow) {
    const reason = window.prompt("Motivo de la cancelación", "Cancelada por las partes");
    if (reason === null) return;
    await run(row, "cancel_transaction", {
      p_transaction_id: row.id,
      p_reason: reason.trim() || "Cancelada por las partes",
    });
  }

  async function reportNoReturn(row: TransactionRow) {
    const reason = window.prompt("Motivo de la no devolución", "No devolvió el traje");
    if (!reason?.trim()) return;
    await run(row, "report_no_return", {
      p_transaction_id: row.id,
      p_reason: reason.trim(),
    });
  }

  async function appeal(row: TransactionRow) {
    const reason = window.prompt("Motivo de la apelación");
    if (!reason?.trim()) return;
    await run(row, "request_no_return_appeal", {
      p_transaction_id: row.id,
      p_reason: reason.trim(),
    });
  }

  async function submitRating() {
    if (!rating) return;
    setError(null);
    setBusy(rating.id);

    const isClient = rating.client_id === userId;
    const payload = isClient
      ? {
          limpieza: Number(scores.limpieza),
          puntualidad: Number(scores.puntualidad),
          respuesta: Number(scores.respuesta),
          estado: Number(scores.estado),
        }
      : {
          plazos: Number(scores.plazos),
          estado: Number(scores.estado),
        };

    const { error: rpcError } = await supabase.rpc("rate_transaction", {
      p_transaction_id: rating.id,
      p_scores: payload,
      p_no_return: isClient ? false : noReturnFlag,
    });

    setBusy(null);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setRating(null);
    refresh();
  }

  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted">
          Todavía no tienes movimientos.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {rows.map((row) => {
        const role = row.client_id === userId ? "cliente" : "propietario";
        const data = snapshotData(row.snapshot);
        const initialPayment = row.payments.find(
          (payment) => payment.kind === "abono" || payment.kind === "pago_total",
        );
        const balancePayment = row.payments.find((payment) => payment.kind === "saldo");
        const activeStatuses = [
          "solicitada",
          "en_revision",
          "reservada",
          "arrendada",
          "vendida",
          "entregada",
        ];

        return (
          <Card key={row.id}>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-semibold">
                      {data.grouping}
                    </h3>
                    <Badge tone="gold">
                      {row.kind === "arriendo" ? "Arriendo" : "Venta"}
                    </Badge>
                    <Badge tone={statusTones[row.status] ?? "neutral"}>
                      {statusLabels[row.status] ?? row.status}
                    </Badge>
                    {row.penalty_reversed_at && (
                      <Badge tone="success">Sanción revertida</Badge>
                    )}
                    {data.reassigned && <Badge tone="warning">Reasignado</Badge>}
                    <Badge tone="neutral">
                      {role === "cliente" ? "Cliente" : "Propietario"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {data.event ? `${data.event} · ` : ""}
                    {row.delivery_date ? `Entrega ${formatDate(row.delivery_date)}` : "Venta"}
                    {row.return_date ? ` · Devolución ${formatDate(row.return_date)}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-semibold text-primary">
                    {formatCLP(row.total_amount)}
                  </p>
                  <p className="text-xs text-muted">
                    {row.modality === "reserva" ? "Reserva" : "Pago total"}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 text-sm text-muted sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide">
                    Pagos
                  </p>
                  <ul className="mt-1 space-y-1">
                    {row.payments.map((payment) => (
                      <li key={payment.id}>
                        {payment.kind} · {formatCLP(payment.amount)} ·{" "}
                        <span className="font-medium text-foreground">{payment.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide">
                    Saldo
                  </p>
                  <p className="mt-1 font-medium text-foreground">
                    {formatCLP(row.balance_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide">
                    Fechas
                  </p>
                  <p className="mt-1">
                    Creada {formatDate(row.created_at)}
                    {row.completed_at ? ` · Completada ${formatDate(row.completed_at)}` : ""}
                  </p>
                </div>
              </div>

              {row.rejection_reason && (
                <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                  Motivo: {row.rejection_reason}
                </p>
              )}
              {row.cancellation_reason && (
                <p className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground">
                  Cancelación: {row.cancellation_reason}
                </p>
              )}
              {row.penalty_reversed_at && (
                <p className="rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm text-success-foreground">
                  Un superusuario revirtió la sanción por no devolución.
                </p>
              )}
              {row.appeal_requested_at && !row.penalty_reversed_at && (
                <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-foreground">
                  Apelación enviada el {formatDateTime(row.appeal_requested_at)}.
                  Motivo: {row.appeal_reason}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <LinkButton
                  href={`/panel/arriendos/${row.id}/contrato`}
                  variant="outline"
                  size="sm"
                >
                  Contrato
                </LinkButton>
                {role === "propietario" && row.no_return_reported_at && (
                  <LinkButton
                    href={`/panel/arriendos/${row.id}/expediente`}
                    variant="outline"
                    size="sm"
                  >
                    Expediente
                  </LinkButton>
                )}
                {row.payments
                  .filter((payment) => payment.proofUrl)
                  .map((payment, proofIndex) => {
                    return (
                      <Button
                        key={payment.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const proofImages = row.payments
                            .filter((item) => item.proofUrl)
                            .map((item) => {
                              const url = item.proofUrl as string;
                              const isPdf = url
                                .split("?")[0]
                                .toLowerCase()
                                .endsWith(".pdf");

                              return {
                                src: url,
                                alt: "Comprobante de transferencia",
                                title:
                                  item.kind === "saldo"
                                    ? "Comprobante de saldo"
                                    : "Comprobante de transferencia",
                                kind: (isPdf ? "pdf" : "image") as
                                  | "pdf"
                                  | "image",
                              };
                            });

                          openImages(proofImages, proofIndex);
                        }}
                      >
                        {payment.kind === "saldo"
                          ? "Ver comprobante de saldo"
                          : "Ver comprobante"}
                      </Button>
                    );
                  })}
                {role === "cliente" && row.status === "solicitada" && !initialPayment?.proofUrl && (
                  <ProofUploader transactionId={row.id} mode="initial" onDone={refresh} />
                )}
                {role === "cliente" &&
                  row.status === "reservada" &&
                  row.balance_amount > 0 &&
                  balancePayment?.status !== "en_revision" &&
                  balancePayment?.status !== "confirmado" && (
                    <ProofUploader transactionId={row.id} mode="balance" onDone={refresh} />
                  )}
                {role === "cliente" && row.kind === "venta" && row.status === "entregada" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      run(row, "confirm_receipt", { p_transaction_id: row.id })
                    }
                    disabled={busy === row.id}
                  >
                    Confirmar recepción
                  </Button>
                )}
                {role === "propietario" && row.status === "en_revision" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() =>
                        run(row, "approve_transaction", {
                          p_transaction_id: row.id,
                          p_delivery_date: row.delivery_date,
                        })
                      }
                      disabled={busy === row.id}
                    >
                      Aprobar
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => reject(row)}>
                      Rechazar
                    </Button>
                  </>
                )}
                {role === "propietario" &&
                  row.status === "reservada" &&
                  balancePayment?.status === "en_revision" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        run(row, "confirm_balance_payment", {
                          p_transaction_id: row.id,
                        })
                      }
                      disabled={busy === row.id}
                    >
                      Confirmar saldo
                    </Button>
                  )}
                {role === "propietario" &&
                  ["arrendada", "vendida"].includes(row.status) && (
                    <Button
                      size="sm"
                      onClick={() =>
                        run(row, "mark_delivered", { p_transaction_id: row.id })
                      }
                      disabled={busy === row.id}
                    >
                      Marcar entregado
                    </Button>
                  )}
                {role === "propietario" &&
                  row.kind === "arriendo" &&
                  ["entregada", "no_devuelto"].includes(row.status) && (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          run(row, "confirm_return", { p_transaction_id: row.id })
                        }
                        disabled={busy === row.id}
                      >
                        Confirmar devolución
                      </Button>
                      {row.status === "entregada" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => reportNoReturn(row)}
                        >
                          No devolvió
                        </Button>
                      )}
                    </>
                  )}
                {role === "cliente" &&
                  row.no_return_reported_at &&
                  !row.penalty_reversed_at &&
                  !row.appeal_requested_at && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => appeal(row)}
                      disabled={busy === row.id}
                    >
                      Apelar sanción
                    </Button>
                  )}
                {activeStatuses.includes(row.status) && (
                  <Button size="sm" variant="outline" onClick={() => cancel(row)}>
                    Cancelar
                  </Button>
                )}
                {["completada", "no_devuelto"].includes(row.status) && (
                  <Button size="sm" variant="outline" onClick={() => setRating(row)}>
                    Calificar
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {rating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/55 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md">
            <CardContent className="space-y-4 p-6">
              <CardTitle>
                Calificar {rating.client_id === userId ? "al propietario" : "al cliente"}
              </CardTitle>
              <p className="text-sm text-muted">
                Notas de 1 a 10. La calificación se publica cuando ambas partes
                califican o después de 14 días.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {(rating.client_id === userId
                  ? [
                      ["limpieza", "Limpieza"],
                      ["puntualidad", "Puntualidad"],
                      ["respuesta", "Respuesta"],
                      ["estado", "Estado"],
                    ]
                  : [
                      ["plazos", "Plazos de devolución"],
                      ["estado", "Estado del traje"],
                    ]
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="mb-1 block text-xs font-medium">{label}</label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={scores[key] ?? "8"}
                      onChange={(event) =>
                        setScores((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>

              {rating.client_id !== userId && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={noReturnFlag}
                    onChange={(event) => setNoReturnFlag(event.target.checked)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  No devolvió el traje
                </label>
              )}

              {error && (
                <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRating(null)}>
                  Cancelar
                </Button>
                <Button onClick={submitRating} disabled={busy === rating.id}>
                  {busy === rating.id ? "Guardando…" : "Enviar calificación"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
