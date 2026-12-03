import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";

export const metadata: Metadata = {
  title: "Eventos",
  description:
    "Eventos aprobados para arrendar trajes de caporales. Solicita un evento y revisa su estado.",
};

export default function EventosPage() {
  return (
    <>
      <PageHero
        eyebrow="Eventos"
        title="Los eventos donde tu traje tiene sentido."
        description="Aquí se publican los eventos aprobados para arrendar trajes. Los clientes y propietarios pueden solicitar un evento; el superusuario lo revisa y lo aprueba."
        action={
          <LinkButton href="/login?next=/panel" variant="outline">
            Solicitar un evento
          </LinkButton>
        }
      />

      <section className="container-page py-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              Eventos publicados
            </h2>
            <p className="mt-1 text-sm text-muted">
              Solo los eventos aprobados aparecen en el catálogo.
            </p>
          </div>
          <Badge tone="warning">En preparación</Badge>
        </div>

        <Card className="mt-8">
          <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold-soft text-2xl">
              ✦
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold">
              Aún no hay eventos publicados
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted">
              Cuando el superusuario apruebe los primeros eventos, aparecerán
              aquí con su lugar, fechas y trajes disponibles.
            </p>
            <LinkButton href="/login?next=/panel" className="mt-6">
              Ingresar para solicitar
            </LinkButton>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
