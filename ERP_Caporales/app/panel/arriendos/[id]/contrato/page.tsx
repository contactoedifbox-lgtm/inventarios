import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatCLP, formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contrato",
};

type ContractPerson = {
  first_name?: string | null;
  last_name?: string | null;
  rut?: string | null;
  email?: string | null;
  phone?: string | null;
};

type ContractSnapshot = {
  client?: ContractPerson | null;
  costume?: {
    category?: string | null;
    suit_size?: string | null;
    shoe_size?: string | number | null;
    grouping?: string | null;
    year?: number | string | null;
    includes_bells?: boolean | null;
    accessories?: unknown;
  } | null;
  event?: {
    name?: string | null;
    place?: string | null;
    start_date?: string | null;
    end_date?: string | null;
  } | null;
  payout?: {
    bank_name?: string | null;
    account_type?: string | null;
    account_number?: string | null;
    holder_name?: string | null;
    holder_rut?: string | null;
  } | null;
  terms_version?: string | null;
};

function fullName(person: ContractPerson | null | undefined) {
  const name = [person?.first_name, person?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || "No registrado";
}

function text(value: unknown, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  if (Array.isArray(value)) {
    return value.filter(Boolean).join(", ") || fallback;
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-200 py-1.5 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children}</span>
    </div>
  );
}

export default async function ContratoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=/panel/arriendos/${id}/contrato`);

  const { data: transaction } = await supabase
    .from("transactions")
    .select(
      "id,kind,modality,client_id,owner_id,status,total_amount,abono_amount,balance_amount,delivery_date,return_date,created_at,snapshot",
    )
    .eq("id", id)
    .maybeSingle();

  if (!transaction) notFound();

  const snapshot = (transaction.snapshot ?? {}) as ContractSnapshot;
  let client = snapshot.client ?? null;

  if (!client) {
    const { data: ownProfile } = await supabase
      .from("profiles")
      .select("first_name,last_name,rut,email,phone")
      .eq("id", transaction.client_id)
      .maybeSingle();
    client = ownProfile ?? null;
  }

  const costume = snapshot.costume ?? {};
  const payout = snapshot.payout ?? null;
  const event = snapshot.event ?? null;
  const termsVersion = snapshot.terms_version ?? "2026-12-03-v1";
  const isRental = transaction.kind === "arriendo";
  const clientName = fullName(client);
  const ownerName = payout?.holder_name?.trim() || "Propietario registrado en Caporales";
  const ownerRut = payout?.holder_rut?.trim() || "—";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <LinkButton href="/panel/arriendos" variant="ghost" size="sm">
          Volver a mis movimientos
        </LinkButton>
        <PrintButton />
      </div>

      <article className="mx-auto max-w-3xl rounded-xl2 border border-slate-200 bg-white p-6 text-slate-900 shadow-soft print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10">
        <header className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-700">
              Caporales
            </p>
            <h1 className="mt-2 font-display text-2xl font-semibold">
              Contrato de {isRental ? "arriendo" : "venta"} de traje
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Folio {transaction.id.slice(0, 8).toUpperCase()} ·{" "}
              {formatDateTime(transaction.created_at)}
            </p>
          </div>
          <div className="text-xs text-slate-500 sm:text-right">
            <p>Versión de términos</p>
            <p className="font-semibold text-slate-700">{termsVersion}</p>
          </div>
        </header>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            1. Partes
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Cliente
              </p>
              <p className="mt-1 font-medium">{clientName}</p>
              <p className="text-xs text-slate-600">RUT {text(client?.rut)}</p>
              <p className="text-xs text-slate-600">
                {text(client?.email)}
                {client?.phone ? ` · ${client.phone}` : ""}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Propietario
              </p>
              <p className="mt-1 font-medium">{ownerName}</p>
              <p className="text-xs text-slate-600">RUT {ownerRut}</p>
              {payout?.bank_name && (
                <p className="text-xs text-slate-600">
                  {payout.bank_name} · {text(payout.account_type)}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            2. Traje
          </h2>
          <div className="rounded-lg border border-slate-200 p-3">
            <InfoRow label="Agrupación">{text(costume.grouping)}</InfoRow>
            <InfoRow label="Categoría">{text(costume.category)}</InfoRow>
            <InfoRow label="Talla de traje">{text(costume.suit_size)}</InfoRow>
            <InfoRow label="Talla de calzado">{text(costume.shoe_size)}</InfoRow>
            <InfoRow label="Año">{text(costume.year)}</InfoRow>
            <InfoRow label="Cascabeles">
              {costume.includes_bells ? "Sí" : "No"}
            </InfoRow>
            <InfoRow label="Accesorios">{text(costume.accessories)}</InfoRow>
          </div>
        </section>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            3. Fechas y evento
          </h2>
          <div className="rounded-lg border border-slate-200 p-3">
            {isRental && (
              <InfoRow label="Evento">
                {event?.name ? text(event.name) : "—"}
                {event?.place ? ` · ${event.place}` : ""}
              </InfoRow>
            )}
            {isRental && event?.start_date && event?.end_date && (
              <InfoRow label="Fechas del evento">
                {formatDate(event.start_date)} — {formatDate(event.end_date)}
              </InfoRow>
            )}
            <InfoRow label={isRental ? "Fecha de entrega" : "Fecha de entrega pactada"}>
              {formatDate(transaction.delivery_date)}
            </InfoRow>
            {isRental && (
              <InfoRow label="Fecha de devolución">
                {formatDate(transaction.return_date)}
              </InfoRow>
            )}
          </div>
        </section>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            4. Precio y pagos
          </h2>
          <div className="rounded-lg border border-slate-200 p-3">
            <InfoRow label="Precio total">{formatCLP(transaction.total_amount)}</InfoRow>
            <InfoRow label="Abono">{formatCLP(transaction.abono_amount)}</InfoRow>
            <InfoRow label="Saldo">{formatCLP(transaction.balance_amount)}</InfoRow>
            <InfoRow label="Modalidad">
              {transaction.modality === "reserva" ? "Reserva" : "Pago total"}
            </InfoRow>
          </div>
        </section>

        <section className="mt-6 space-y-2 text-sm leading-6 text-slate-700">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            5. Condiciones
          </h2>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              El Propietario entrega el traje descrito y el Cliente lo recibe en
              la fecha pactada. {isRental
                ? "El arriendo es temporal y el traje debe devolverse en la fecha indicada, en el estado en que fue entregado."
                : "La venta transfiere el uso y goce del traje al Cliente una vez confirmado el pago y la entrega."}
            </li>
            <li>
              El pago se realiza directamente entre las partes. La plataforma
              registra el comprobante, el abono y el saldo, y no retiene ni
              mueve el dinero de la transacción.
            </li>
            {isRental && (
              <li>
                Si el traje no se devuelve dentro de las 72 horas posteriores a
                la fecha de devolución, el Cliente queda bloqueado, pierde todos
                sus abonos vigentes y el Propietario recibe un expediente con la
                identidad del Cliente y los comprobantes para iniciar acciones
                legales.
              </li>
            )}
            <li>
              El Propietario paga a la plataforma la comisión informada en los
              términos vigentes una vez confirmado el pago total de la
              transacción.
            </li>
            <li>
              Ambas partes declaran que los datos de identidad entregados son
              veraces. La plataforma conserva la copia comercial de esta
              transacción, sus fechas y sus comprobantes como respaldo del
              acuerdo.
            </li>
          </ol>
        </section>

        <section className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-slate-800">
          <p className="font-semibold">Aceptación del Cliente</p>
          <p className="mt-1 leading-6">
            El Cliente aceptó estos términos y condiciones al crear la solicitud
            el {formatDateTime(transaction.created_at)}. La plataforma conserva
            la versión de términos ({termsVersion}), las fechas y los
            comprobantes como registro de la aceptación.
          </p>
        </section>

        <div className="mt-12 grid gap-8 sm:grid-cols-2">
          <div className="border-t border-slate-400 pt-2 text-center text-xs text-slate-600">
            {clientName}
            <br />
            Cliente
          </div>
          <div className="border-t border-slate-400 pt-2 text-center text-xs text-slate-600">
            {ownerName}
            <br />
            Propietario
          </div>
        </div>

        <p className="mt-8 border-t border-slate-200 pt-3 text-[11px] leading-5 text-slate-500">
          Documento generado desde el registro de Caporales. Los términos
          completos están disponibles en /legal/terminos. Versión preliminar
          sujeta a revisión legal antes del lanzamiento.
        </p>
      </article>
    </div>
  );
}
