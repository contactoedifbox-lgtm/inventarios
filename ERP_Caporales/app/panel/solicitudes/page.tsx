import { TransactionsSection } from "@/components/transactions-section";

export default function SolicitudesPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Mis solicitudes
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Solicitudes y compras.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Revisa el estado de cada solicitud, sube comprobantes y confirma
          recepciones.
        </p>
      </div>
      <TransactionsSection />
    </div>
  );
}
