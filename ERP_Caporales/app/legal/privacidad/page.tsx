import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Tratamiento de datos personales en Caporales.",
};

export default function PrivacidadPage() {
  return (
    <section className="container-page max-w-3xl py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        Legal
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Política de privacidad.
      </h1>
      <p className="mt-3 text-sm text-muted">
        Versión preliminar. La versión definitiva será revisada por un abogado
        antes del lanzamiento.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted">
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            1. Datos que recopilamos
          </h2>
          <p className="mt-2">
            Nombre, apellidos, correo, RUT, dirección, teléfono, imágenes del
            carnet por ambos lados y, para propietarios, datos bancarios.
            También registramos transacciones, comprobantes y calificaciones.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            2. Para qué los usamos
          </h2>
          <p className="mt-2">
            Validar identidad, habilitar reservas, arriendos y ventas, gestionar
            pagos y comisiones, resolver incidentes y cumplir obligaciones
            legales.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            3. Quién puede verlos
          </h2>
          <p className="mt-2">
            El carnet solo lo ven el propio usuario y los superusuarios. Los
            datos bancarios se muestran al cliente dentro de una transacción
            activa. Los comprobantes los ven las partes de la transacción y los
            superusuarios.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            4. Conservación y derechos
          </h2>
          <p className="mt-2">
            Conservamos los datos mientras la cuenta esté activa. Al cerrar la
            cuenta, se eliminan carnet y comprobantes después del plazo
            definido, manteniendo registros transaccionales seudonimizados por
            obligaciones legales. El usuario puede solicitar acceso,
            rectificación o eliminación contactando a un superusuario.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            5. Seguridad
          </h2>
          <p className="mt-2">
            Aplicamos RLS, almacenamiento privado, auditoría y mínimo privilegio.
            Ningún sistema es infalible; si detectamos un incidente, lo
            comunicaremos según corresponda.
          </p>
        </div>
      </div>
    </section>
  );
}
