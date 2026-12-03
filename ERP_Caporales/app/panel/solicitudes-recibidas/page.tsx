import { TransactionsSection } from "@/components/transactions-section";

export default function SolicitudesRecibidasPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Solicitudes recibidas
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Solicitudes de tus trajes.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Revisa comprobantes, aprueba o rechaza pagos, confirma saldos y
          gestiona entregas y devoluciones.
        </p>
      </div>
      <TransactionsSection ownerOnly />
    </div>
  );
}
