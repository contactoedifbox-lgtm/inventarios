import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { formatDateRange } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Eventos",
  description:
    "Eventos aprobados para arrendar trajes de caporales. Solicita un evento y revisa su estado.",
};

export default async function EventosPage() {
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("public_events")
    .select("id,name,place,start_date,end_date,description")
    .order("start_date", { ascending: true });

  return (
    <>
      <PageHero
        eyebrow="Eventos"
        title="Los eventos donde tu traje tiene sentido."
        description="Aquí se publican los eventos aprobados para arrendar trajes. Los clientes y propietarios pueden solicitar un evento; el superusuario lo revisa y lo aprueba."
        action={
          <LinkButton href="/panel/solicitudes-evento" variant="outline">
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
          <Badge tone="success">{events?.length ?? 0} disponibles</Badge>
        </div>

        {!events || events.length === 0 ? (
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
              <LinkButton href="/panel/solicitudes-evento" className="mt-6">
                Ingresar para solicitar
              </LinkButton>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Card key={event.id} className="overflow-hidden">
                <div className="relative h-32 bg-gradient-to-br from-red-900/90 to-amber-800/80 p-6 text-white">
                  <div className="absolute inset-0 opacity-15 [background-image:radial-gradient(circle_at_20%_20%,white_1px,transparent_1px)] [background-size:18px_18px]" />
                  <p className="relative text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                    Evento aprobado
                  </p>
                  <h3 className="relative mt-2 font-display text-2xl font-semibold">
                    {event.name}
                  </h3>
                </div>
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="gold">{event.place}</Badge>
                    <Badge tone="neutral">
                      {formatDateRange(event.start_date, event.end_date)}
                    </Badge>
                  </div>
                  {event.description && (
                    <p className="mt-4 line-clamp-3 text-sm leading-6 text-muted">
                      {event.description}
                    </p>
                  )}
                  <LinkButton
                    href="/arriendo"
                    variant="outline"
                    size="sm"
                    className="mt-5"
                  >
                    Ver trajes disponibles
                  </LinkButton>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
