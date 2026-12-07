import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatCLP, formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Expediente de no devolución",
};

type DossierSnapshot = {
  costume?: {
    category?: string | null;
    suit_size?: string | null;
    shoe_size?: string | number | null;
    grouping?: string | null;
    year?: number | string | null;
    includes_bells?: boolean | null;
    accessories?: unknown;
  } | null;
  event?: { name?: string | null; place?: string | null } | null;
};

type DossierTransaction = {
  id: string;
  kind: string;
  modality: string;
  status: string;
  total_amount: number;
  abono_amount: number;
  balance_amount: number;
  delivery_date: string | null;
  return_date: string | null;
  created_at: string;
  delivered_at: string | null;
  no_return_reported_at: string | null;
  no_return_notified_at: string | null;
  penalty_applied_at: string | null;
  penalty_reversed_at: string | null;
  penalty_reversal_reason: string | null;
  appeal_requested_at: string | null;
  appeal_reason: string | null;
  cancellation_reason: string | null;
  snapshot: DossierSnapshot;
};

type DossierClient = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  rut: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: string;
  block_reason: string | null;
  blocked_at: string | null;
};

type DossierIdentity = {
  front_path: string;
  back_path: string;
  status: string;
  reviewed_at: string | null;
};

type DossierPayment = {
  id: string;
  kind: string;
  amount: number;
  abono_component: number;
  proof_path: string;
  status: string;
  created_at: string;
};

type Dossier = {
  transaction: DossierTransaction;
  client: DossierClient;
  identity: DossierIdentity | null;
  payments: DossierPayment[];
};

const paymentLabels: Record<string, string> = {
  abono: "Abono",
  saldo: "Saldo",
  pago_total: "Pago total",
};

const paymentStatusLabels: Record<string, string> = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  confirmado: "Confirmado",
  rechazado: "Rechazado",
};

const accountStatusLabels: Record<string, string> = {
  pendiente: "Pendiente de validación",
  validado: "Validado",
  rechazado: "Rechazado",
  bloqueado: "Bloqueado",
};

function text(value: unknown, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  if (Array.isArray(value)) return value.filter(Boolean).join(", ") || fallback;
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function fullName(client: DossierClient) {
  return (
    [client.first_name, client.last_name].filter(Boolean).join(" ").trim() ||
    "No registrado"
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-200 py-1.5 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children}</span>
    </div>
  );
}

export default async function ExpedientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=/panel/arriendos/${id}/expediente`);

  const { data, error } = await supabase.rpc("get_no_return_dossier", {
    p_transaction_id: id,
  });

  if (error) {
    return (
      <Card>
        <CardContent className="space-y-4 py-10 text-center">
          <p className="font-display text-xl font-semibold">
            No se puede abrir el expediente
          </p>
          <p className="text-sm text-muted">{error.message}</p>
          <LinkButton href="/panel/arriendos" variant="outline" size="sm">
            Volver a mis movimientos
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  const dossier = data as unknown as Dossier;
  const transaction = dossier.transaction;
  const costume = transaction.snapshot?.costume ?? {};
  const event = transaction.snapshot?.event ?? null;

  async function signedUrl(
    bucket: "identity-documents" | "payment-proofs",
    path: string | null | undefined,
  ) {
    if (!path) return null;
    const { data: signed } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 900);
    return signed?.signedUrl ?? null;
  }

  const [frontUrl, backUrl] = dossier.identity
    ? await Promise.all([
        signedUrl("identity-documents", dossier.identity.front_path),
        signedUrl("identity-documents", dossier.identity.back_path),
      ])
    : [null, null];

  const payments = await Promise.all(
    dossier.payments.map(async (payment) => ({
      ...payment,
      url: await signedUrl("payment-proofs", payment.proof_path),
      isPdf: payment.proof_path.toLowerCase().endsWith(".pdf"),
    })),
  );

  const clientName = fullName(dossier.client);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <LinkButton href="/panel/arriendos" variant="ghost" size="sm">
          Volver a mis movimientos
        </LinkButton>
        <PrintButton />
      </div>

      <article className="mx-auto max-w-4xl rounded-xl2 border border-slate-200 bg-white p-6 text-slate-900 shadow-soft print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10">
        <header className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-700">
              Caporales
            </p>
            <h1 className="mt-2 font-display text-2xl font-semibold">
              Expediente de no devolución
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Folio {transaction.id.slice(0, 8).toUpperCase()} · Generado el{" "}
              {formatDateTime(new Date())}
            </p>
          </div>
          <div className="text-xs text-slate-500 sm:text-right">
            <p>Documento</p>
            <p className="font-semibold text-slate-700">Uso legal</p>
          </div>
        </header>

        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs leading-5 text-red-800">
          Documento de uso exclusivo del propietario y de los superusuarios de
          Caporales. Contiene datos personales del cliente para respaldar las
          acciones legales por la no devolución del traje. No debe compartirse
          con terceros ajenos al reclamo.
        </p>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            1. Datos de la transacción
          </h2>
          <div className="rounded-lg border border-slate-200 p-3">
            <InfoRow label="Tipo">
              {transaction.kind === "arriendo" ? "Arriendo" : "Venta"}
            </InfoRow>
            <InfoRow label="Estado">{transaction.status}</InfoRow>
            <InfoRow label="Agrupación">{text(costume.grouping)}</InfoRow>
            <InfoRow label="Categoría">{text(costume.category)}</InfoRow>
            <InfoRow label="Talla de traje">{text(costume.suit_size)}</InfoRow>
            <InfoRow label="Talla de calzado">{text(costume.shoe_size)}</InfoRow>
            <InfoRow label="Año">{text(costume.year)}</InfoRow>
            <InfoRow label="Accesorios">{text(costume.accessories)}</InfoRow>
            {event?.name && (
              <InfoRow label="Evento">
                {text(event.name)}
                {event.place ? ` · ${event.place}` : ""}
              </InfoRow>
            )}
            <InfoRow label="Entrega">{formatDate(transaction.delivery_date)}</InfoRow>
            <InfoRow label="Devolución pactada">
              {formatDate(transaction.return_date)}
            </InfoRow>
            <InfoRow label="Precio total">
              {formatCLP(transaction.total_amount)}
            </InfoRow>
            <InfoRow label="Abono">{formatCLP(transaction.abono_amount)}</InfoRow>
            <InfoRow label="Saldo">{formatCLP(transaction.balance_amount)}</InfoRow>
            <InfoRow label="Reportado el">
              {formatDateTime(transaction.no_return_reported_at)}
            </InfoRow>
            <InfoRow label="Sanción aplicada el">
              {formatDateTime(transaction.penalty_applied_at)}
            </InfoRow>
            <InfoRow label="Sanción revertida el">
              {transaction.penalty_reversed_at
                ? formatDateTime(transaction.penalty_reversed_at)
                : "No revertida"}
            </InfoRow>
            {transaction.penalty_reversal_reason && (
              <InfoRow label="Motivo de la reversión">
                {transaction.penalty_reversal_reason}
              </InfoRow>
            )}
            <InfoRow label="Apelación del cliente">
              {transaction.appeal_requested_at
                ? formatDateTime(transaction.appeal_requested_at)
                : "Sin apelación"}
            </InfoRow>
            {transaction.appeal_reason && (
              <InfoRow label="Motivo de la apelación">
                {transaction.appeal_reason}
              </InfoRow>
            )}
          </div>
        </section>

        <section className="mt-6 space-y-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            2. Identidad del cliente
          </h2>
          <div className="rounded-lg border border-slate-200 p-3">
            <InfoRow label="Nombre">{clientName}</InfoRow>
            <InfoRow label="RUT">{text(dossier.client.rut)}</InfoRow>
            <InfoRow label="Correo">{text(dossier.client.email)}</InfoRow>
            <InfoRow label="Teléfono">{text(dossier.client.phone)}</InfoRow>
            <InfoRow label="Dirección">{text(dossier.client.address)}</InfoRow>
            <InfoRow label="Estado de la cuenta">
              {accountStatusLabels[dossier.client.status] ?? dossier.client.status}
            </InfoRow>
            <InfoRow label="Motivo de bloqueo">
              {text(dossier.client.block_reason)}
            </InfoRow>
            <InfoRow label="Bloqueado el">
              {formatDateTime(dossier.client.blocked_at)}
            </InfoRow>
          </div>
        </section>

        <section className="mt-6 space-y-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            3. Documentos de identidad
          </h2>
          {dossier.identity ? (
            <>
              <p className="text-xs text-slate-500">
                Estado de revisión:{" "}
                <span className="font-medium text-slate-700">
                  {dossier.identity.status}
                </span>
                {dossier.identity.reviewed_at
                  ? ` · Revisado el ${formatDateTime(dossier.identity.reviewed_at)}`
                  : ""}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { label: "Carnet — frente", url: frontUrl },
                  { label: "Carnet — reverso", url: backUrl },
                ].map((document) => (
                  <figure
                    key={document.label}
                    className="break-inside-avoid rounded-lg border border-slate-200 p-3"
                  >
                    <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {document.label}
                    </figcaption>
                    {document.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={document.url}
                        alt={document.label}
                        className="w-full rounded-md border border-slate-100 object-contain"
                      />
                    ) : (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No se pudo generar la vista previa.
                      </p>
                    )}
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <p className="rounded-lg border border-slate-200 p-3 text-sm text-slate-500">
              No hay documentos de identidad registrados para este cliente.
            </p>
          )}
        </section>

        <section className="mt-6 space-y-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            4. Pagos y comprobantes
          </h2>
          {payments.length === 0 ? (
            <p className="rounded-lg border border-slate-200 p-3 text-sm text-slate-500">
              No hay pagos registrados.
            </p>
          ) : (
            <div className="space-y-4">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="break-inside-avoid rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">
                      {paymentLabels[payment.kind] ?? payment.kind} ·{" "}
                      {formatCLP(payment.amount)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {paymentStatusLabels[payment.status] ?? payment.status} ·{" "}
                      {formatDateTime(payment.created_at)}
                    </span>
                  </div>
                  <div className="mt-3">
                    {!payment.url ? (
                      <p className="text-xs text-slate-500">
                        Sin comprobante adjunto.
                      </p>
                    ) : payment.isPdf ? (
                      <a
                        href={payment.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-blue-700 underline"
                      >
                        Abrir comprobante PDF
                      </a>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={payment.url}
                        alt={`Comprobante ${paymentLabels[payment.kind] ?? payment.kind}`}
                        className="max-h-[520px] w-full rounded-md border border-slate-100 object-contain"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 space-y-2 text-sm leading-6 text-slate-700">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-700">
            5. Declaración
          </h2>
          <p>
            El propietario declaró que el traje no fue devuelto dentro de las 72
            horas posteriores a la fecha pactada. La plataforma registró el
            reporte, notificó al cliente y aplicó la sanción correspondiente
            cuando transcurrió el plazo. Este expediente reúne la información
            disponible en la plataforma al momento de su generación para
            respaldar las acciones legales que el propietario estime
            pertinentes.
          </p>
        </section>

        <p className="mt-8 border-t border-slate-200 pt-3 text-[11px] leading-5 text-slate-500">
          Documento generado desde el registro de Caporales. Los datos
          personales se tratan conforme a la política de privacidad
          (/legal/privacidad). Las imágenes y comprobantes se enlazan con URLs
          firmadas de vigencia limitada.
        </p>
      </article>
    </div>
  );
}
