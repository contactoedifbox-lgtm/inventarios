import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Términos de uso de Caporales.",
};

export default function TerminosPage() {
  return (
    <section className="container-page max-w-3xl py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        Legal
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Términos y condiciones.
      </h1>
      <p className="mt-3 text-sm text-muted">
        Versión preliminar. La versión definitiva será revisada por un abogado
        antes del lanzamiento.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted">
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            1. Qué es Caporales
          </h2>
          <p className="mt-2">
            Caporales es un marketplace que conecta clientes que buscan arrendar
            o comprar trajes de caporales con propietarios que los publican. La
            plataforma no es dueña de los trajes y no participa en la entrega
            física.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            2. Pagos
          </h2>
          <p className="mt-2">
            El cliente transfiere directamente al propietario y sube el
            comprobante. La plataforma no mueve ni retiene el dinero de la
            transacción. El propietario confirma la recepción y la plataforma
            registra una deuda de comisión.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            3. Reservas, cancelaciones y no devolución
          </h2>
          <p className="mt-2">
            El abono es de 10.000 CLP en arriendo y venta. Una vez confirmado
            por el propietario, no es reembolsable salvo cancelación sin
            retención por modificación de un evento. Si el cliente no devuelve
            un traje dentro de las 72 horas posteriores a la fecha pactada,
            pierde todos sus abonos vigentes y queda bloqueado hasta que se
            confirme la devolución.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            4. Cuentas y validación
          </h2>
          <p className="mt-2">
            Para operar, el usuario debe validar su identidad con datos
            personales y carnet. El superusuario revisa la información. Los
            propietarios deben registrar datos bancarios antes de publicar.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            5. Responsabilidad
          </h2>
          <p className="mt-2">
            Cada parte es responsable de la veracidad de sus datos, de la
            entrega, del estado del traje y del cumplimiento de los acuerdos. La
            plataforma pone a disposición el registro, el contrato y la
            auditoría, pero no garantiza el pago ni la devolución.
          </p>
        </div>
      </div>
    </section>
  );
}
