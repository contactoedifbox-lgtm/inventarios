import { TransactionsSection } from "@/components/transactions-section";

export default function ArriendosPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Arriendos y ventas
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Mis movimientos.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Aquí ves las solicitudes, pagos, entregas y devoluciones en las que
          participas como cliente o propietario.
        </p>
      </div>
      <TransactionsSection />
    </div>
  );
}
