"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/cart-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { compressImage } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import { formatCLP, formatDate, formatDateRange } from "@/lib/utils";

type Costume = {
  id: string;
  category: string;
  grouping: string;
  suit_size: string;
  shoe_size: number;
  rental_price: number;
  sale_price: number | null;
  sale_delivery_date: string | null;
  is_for_rent: boolean;
  is_for_sale: boolean;
  event_ids: string[];
};

type EventOption = {
  id: string;
  name: string;
  place: string;
  start_date: string;
  end_date: string;
};

type Payout = {
  bank_name?: string;
  account_type?: string;
  account_number?: string;
  holder_name?: string;
  holder_rut?: string;
};

export function PurchaseForm({
  costume,
  events,
  tipo,
  modalidad,
}: {
  costume: Costume;
  events: EventOption[];
  tipo: "arriendo" | "venta";
  modalidad: "reserva" | "total";
}) {
  const router = useRouter();
  const { addItem } = useCart();
  const [supabase] = useState(() => createClient());
  const firstEvent = events[0] ?? null;
  const [eventId, setEventId] = useState(firstEvent?.id ?? "");
  const [deliveryDate, setDeliveryDate] = useState(firstEvent?.start_date ?? "");
  const [returnDate, setReturnDate] = useState(firstEvent?.end_date ?? "");
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [payout, setPayout] = useState<Payout | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(false);

  const total = tipo === "arriendo" ? costume.rental_price : costume.sale_price ?? 0;
  const abono = 10000;
  const amountToPay = modalidad === "reserva" ? abono : total;
  const balance = modalidad === "reserva" ? total - abono : 0;
  const selectedEvent = events.find((event) => event.id === eventId) ?? null;

  function selectEvent(nextId: string) {
    setEventId(nextId);
    const event = events.find((item) => item.id === nextId);
    if (event) {
      setDeliveryDate(event.start_date);
      setReturnDate(event.end_date);
    }
  }

  function validateSelection() {
    if (tipo !== "arriendo") return null;

    if (!eventId || !deliveryDate || !returnDate) {
      return "Selecciona el evento y las fechas de entrega y devolución.";
    }
    if (returnDate < deliveryDate) {
      return "La fecha de devolución no puede ser anterior a la entrega.";
    }
    if (
      selectedEvent &&
      (deliveryDate > selectedEvent.start_date ||
        returnDate < selectedEvent.end_date)
    ) {
      return "Las fechas deben cubrir el evento.";
    }

    return null;
  }

  function addToCart() {
    const validation = validateSelection();
    if (validation) {
      setError(validation);
      return;
    }

    addItem({
      costumeId: costume.id,
      costumeLabel: `${costume.grouping} · Talla ${costume.suit_size}`,
      kind: tipo,
      modality: modalidad,
      eventId: tipo === "arriendo" ? eventId : null,
      eventLabel: tipo === "arriendo" ? selectedEvent?.name ?? null : null,
      deliveryDate:
        tipo === "arriendo" ? deliveryDate : costume.sale_delivery_date,
      returnDate: tipo === "arriendo" ? returnDate : null,
      total,
      abono,
    });
    setError(null);
    setAdded(true);
  }

  async function createTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setAdded(false);

    const validation = validateSelection();
    if (validation) {
      setError(validation);
      return;
    }

    setLoading(true);

    const { data, error: rpcError } = await supabase.rpc("create_transaction", {
      p_costume_id: costume.id,
      p_kind: tipo,
      p_modality: modalidad,
      p_event_id: tipo === "arriendo" ? eventId : null,
      p_delivery_date: tipo === "arriendo" ? deliveryDate : null,
      p_return_date: tipo === "arriendo" ? returnDate : null,
    });

    if (rpcError || !data) {
      setError(rpcError?.message ?? "No se pudo crear la solicitud.");
      setLoading(false);
      return;
    }

    const txId = data as string;

    const { data: transaction } = await supabase
      .from("transactions")
      .select("snapshot")
      .eq("id", txId)
      .maybeSingle();

    const snapshot = (transaction?.snapshot ?? {}) as { payout?: Payout };
    setTransactionId(txId);
    setPayout(snapshot.payout ?? null);
    setLoading(false);
  }

  async function uploadProof() {
    if (!transactionId) return;
    setError(null);

    if (!proofFile) {
      setError("Adjunta el comprobante de transferencia.");
      return;
    }

    setLoading(true);

    try {
      const file = await compressImage(proofFile, {
        maxDimension: 1600,
        quality: 0.82,
        maxBytes: 900_000,
      });
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "webp";
      const path = `${transactionId}/proof-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
          cacheControl: "3600",
        });

      if (uploadError) throw new Error(uploadError.message);

      const { error: attachError } = await supabase.rpc("attach_payment_proof", {
        p_transaction_id: transactionId,
        p_proof_path: path,
      });

      if (attachError) throw new Error(attachError.message);

      router.push("/panel/arriendos");
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No se pudo subir el comprobante.",
      );
      setLoading(false);
    }
  }

  if (tipo === "arriendo" && events.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Este traje no tiene eventos habilitados</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            El propietario debe habilitar al menos un evento aprobado para
            recibir solicitudes de arriendo.
          </p>
          <Link
            href={`/trajes/${costume.id}`}
            className="mt-4 inline-flex text-sm font-semibold text-primary"
          >
            Volver al traje
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {tipo === "arriendo" ? "Arriendo" : "Venta"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {modalidad === "reserva" ? "Reservar" : tipo === "arriendo" ? "Arrendar" : "Comprar"} {costume.grouping}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            {costume.category} · Talla {costume.suit_size} · Calzado{" "}
            {costume.shoe_size}
          </p>
        </div>
        <Link
          href={`/trajes/${costume.id}`}
          className="text-sm font-semibold text-primary hover:text-primary-dark"
        >
          ← Volver al traje
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <Card>
          <CardHeader>
            <CardTitle>
              {transactionId ? "Paso 2: sube tu comprobante" : "Paso 1: confirma la solicitud"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!transactionId ? (
              <form onSubmit={createTransaction} className="space-y-5">
                {tipo === "arriendo" ? (
                  <>
                    <div>
                      <Label htmlFor="event">Evento</Label>
                      <Select
                        id="event"
                        value={eventId}
                        onChange={(event) => selectEvent(event.target.value)}
                      >
                        {events.map((event) => (
                          <option key={event.id} value={event.id}>
                            {event.name} · {event.place}
                          </option>
                        ))}
                      </Select>
                      {selectedEvent && (
                        <p className="mt-1.5 text-xs text-muted">
                          {formatDateRange(selectedEvent.start_date, selectedEvent.end_date)}
                        </p>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="delivery">Fecha de entrega</Label>
                        <Input
                          id="delivery"
                          type="date"
                          value={deliveryDate}
                          onChange={(event) => setDeliveryDate(event.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="returnDate">Fecha de devolución</Label>
                        <Input
                          id="returnDate"
                          type="date"
                          value={returnDate}
                          onChange={(event) => setReturnDate(event.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm leading-6 text-muted">
                    La entrega de la venta está fijada por el propietario para
                    el{" "}
                    <span className="font-semibold text-foreground">
                      {costume.sale_delivery_date
                        ? formatDate(costume.sale_delivery_date)
                        : "una fecha por confirmar"}
                    </span>
                    .
                  </p>
                )}

                {error && (
                  <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button type="submit" disabled={loading}>
                    {loading
                      ? "Creando solicitud…"
                      : "Continuar con la transferencia"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addToCart}
                    disabled={loading}
                  >
                    Agregar al carrito
                  </Button>
                </div>

                {added && (
                  <p className="rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm text-success-foreground">
                    Agregado al carrito.{" "}
                    <Link
                      href="/panel/carrito"
                      className="font-semibold underline"
                    >
                      Ver carrito
                    </Link>
                  </p>
                )}
              </form>
            ) : (
              <div className="space-y-5">
                <div className="rounded-xl border border-border bg-background/60 p-4">
                  <p className="text-sm font-semibold">Datos para transferir</p>
                  {payout ? (
                    <dl className="mt-3 space-y-1 text-sm text-muted">
                      <div>
                        <span className="font-medium text-foreground">Banco: </span>
                        {payout.bank_name}
                      </div>
                      <div>
                        <span className="font-medium text-foreground">Cuenta: </span>
                        {payout.account_type} · {payout.account_number}
                      </div>
                      <div>
                        <span className="font-medium text-foreground">Titular: </span>
                        {payout.holder_name} · {payout.holder_rut}
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm text-danger">
                      El propietario no tiene datos bancarios registrados.
                    </p>
                  )}
                  <p className="mt-3 text-sm font-semibold text-primary">
                    Monto a transferir: {formatCLP(amountToPay)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Referencia: {transactionId}
                  </p>
                </div>

                <div>
                  <Label htmlFor="proof">Comprobante de transferencia</Label>
                  <input
                    id="proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(event) =>
                      setProofFile(event.target.files?.[0] ?? null)
                    }
                    className="block w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button onClick={uploadProof} disabled={loading}>
                    {loading ? "Subiendo…" : "Ya transferí, enviar comprobante"}
                  </Button>
                  <Link
                    href="/panel/arriendos"
                    className="inline-flex items-center justify-center rounded-full border border-border px-5 py-2 text-sm text-muted"
                  >
                    Lo haré después
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resumen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">
                {tipo === "arriendo" ? "Precio de arriendo" : "Precio de venta"}
              </span>
              <span className="font-semibold">{formatCLP(total)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Abono</span>
              <span className="font-semibold">{formatCLP(abono)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted">Pago ahora</span>
              <span className="font-display text-2xl font-semibold text-primary">
                {formatCLP(amountToPay)}
              </span>
            </div>
            {balance > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted">Saldo antes de la entrega</span>
                <span className="font-semibold">{formatCLP(balance)}</span>
              </div>
            )}
            <Badge tone="gold" className="mt-2">
              {modalidad === "reserva" ? "Reserva" : "Pago total"}
            </Badge>
            <p className="pt-3 text-xs leading-5 text-muted">
              La solicitud queda bloqueada mientras el propietario revisa el
              comprobante. Si la rechaza, el traje vuelve a estar disponible.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
