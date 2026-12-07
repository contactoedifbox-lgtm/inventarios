"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useCart } from "@/components/cart-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/client";
import { formatCLP, formatDate, formatDateRange } from "@/lib/utils";

function newGroupId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function CarritoPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const { items, ready, removeItem, clear } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<{
    signature: string;
    id: string;
  } | null>(null);

  const signature = useMemo(
    () =>
      items
        .map((item) =>
          [
            item.costumeId,
            item.kind,
            item.modality,
            item.eventId ?? "",
            item.deliveryDate ?? "",
            item.returnDate ?? "",
          ].join(":"),
        )
        .join("|"),
    [items],
  );

  const total = items.reduce((sum, item) => sum + item.total, 0);
  const payNow = items.reduce(
    (sum, item) =>
      sum + (item.modality === "reserva" ? item.abono : item.total),
    0,
  );
  const balance = items.reduce(
    (sum, item) =>
      sum +
      (item.modality === "reserva" ? Math.max(0, item.total - item.abono) : 0),
    0,
  );

  async function checkout() {
    if (items.length === 0 || loading) return;

    setError(null);
    setLoading(true);

    // Reutiliza el identificador si el carrito no cambió: un reintento no
    // duplica las solicitudes.
    const groupId =
      pending?.signature === signature ? pending.id : newGroupId();
    setPending({ signature, id: groupId });

    const { error: rpcError } = await supabase.rpc(
      "create_transaction_group",
      {
        p_cart_group_id: groupId,
        p_items: items.map((item) => ({
          costume_id: item.costumeId,
          kind: item.kind,
          modality: item.modality,
          event_id: item.kind === "arriendo" ? item.eventId : null,
          delivery_date: item.kind === "arriendo" ? item.deliveryDate : null,
          return_date: item.kind === "arriendo" ? item.returnDate : null,
        })),
      },
    );

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    clear();
    setPending(null);
    router.push("/panel/arriendos");
    router.refresh();
  }

  if (!ready) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted">
          Cargando carrito…
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Carrito
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Tu carrito está vacío.
          </h1>
        </div>

        <Card>
          <CardContent className="space-y-4 py-10 text-center">
            <p className="text-sm text-muted">
              Agrega trajes desde su ficha, elige evento y fechas, y confirma
              todas las solicitudes juntas.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <LinkButton href="/arriendo" size="sm">
                Ver trajes en arriendo
              </LinkButton>
              <LinkButton href="/venta" variant="outline" size="sm">
                Ver trajes en venta
              </LinkButton>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Carrito
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Confirma tus solicitudes.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Cada traje genera una transacción independiente con su propietario.
          Después de crearlas, sube el comprobante de cada una desde Mis
          movimientos.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-semibold">
                        {item.costumeLabel}
                      </p>
                      <Badge tone="gold">
                        {item.kind === "arriendo" ? "Arriendo" : "Venta"}
                      </Badge>
                      <Badge tone="neutral">
                        {item.modality === "reserva" ? "Reserva" : "Pago total"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {item.kind === "arriendo"
                        ? [
                            item.eventLabel,
                            item.deliveryDate && item.returnDate
                              ? formatDateRange(
                                  item.deliveryDate,
                                  item.returnDate,
                                )
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : item.deliveryDate
                          ? `Entrega ${formatDate(item.deliveryDate)}`
                          : "Entrega por confirmar"}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-display text-xl font-semibold text-primary">
                      {formatCLP(item.total)}
                    </p>
                    <p className="text-xs text-muted">
                      Pagas ahora{" "}
                      {formatCLP(
                        item.modality === "reserva" ? item.abono : item.total,
                      )}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(item.id)}
                    disabled={loading}
                  >
                    Quitar
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          <Link
            href="/arriendo"
            className="inline-flex text-sm font-semibold text-primary hover:text-primary-dark"
          >
            ← Seguir buscando trajes
          </Link>
        </div>

        <Card className="lg:sticky lg:top-28 lg:self-start">
          <CardHeader>
            <CardTitle>Resumen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">
                {items.length === 1 ? "1 traje" : `${items.length} trajes`}
              </span>
              <span className="font-semibold">{formatCLP(total)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted">Pagas ahora</span>
              <span className="font-display text-2xl font-semibold text-primary">
                {formatCLP(payNow)}
              </span>
            </div>
            {balance > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted">Saldo antes de la entrega</span>
                <span className="font-semibold">{formatCLP(balance)}</span>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}

            <Button
              className="w-full"
              onClick={checkout}
              disabled={loading}
            >
              {loading ? "Creando solicitudes…" : "Confirmar solicitud"}
            </Button>
            <p className="text-xs leading-5 text-muted">
              Los precios y la disponibilidad se validan al crear cada
              transacción. Si un traje ya no está disponible, se cancela todo
              el grupo y no se crea ninguna solicitud.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
