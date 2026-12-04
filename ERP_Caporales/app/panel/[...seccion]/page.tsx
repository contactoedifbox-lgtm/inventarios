import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";

function titleFromSegments(segments: string[]) {
  const text = segments.join(" ").replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function PanelSectionPage({
  params,
}: {
  params: Promise<{ seccion: string[] }>;
}) {
  const { seccion } = await params;
  const title = titleFromSegments(seccion);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Mi panel
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Esta sección se habilita en una próxima fase</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            La estructura de la aplicación ya está creada. Esta pantalla se
            implementará cuando avancemos con las fases de cuentas, eventos,
            trajes, transacciones y comisiones.
          </p>
          <LinkButton href="/panel" variant="outline" className="mt-5">
            Volver al inicio del panel
          </LinkButton>
        </CardContent>
      </Card>
    </div>
  );
}
