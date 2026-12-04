import type { Metadata } from "next";
import { CostumeCard, type PublicCostume } from "@/components/costume-card";
import { PageHero } from "@/components/page-hero";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Arriendo de trajes",
  description:
    "Catálogo de trajes de caporales en arriendo: macho, machona y warmi, con tallas, accesorios, eventos y precios.",
};

const categories = ["macho", "machona", "warmi"];
const suitSizes = ["S", "S-M", "M", "M-L", "L", "L-XL", "XL"];

export default async function ArriendoPage({
  searchParams,
}: {
  searchParams: Promise<{
    categoria?: string;
    talla?: string;
    evento?: string;
    precioMax?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("public_costumes")
    .select("*")
    .eq("is_for_rent", true);

  if (params.categoria) query = query.eq("category", params.categoria as "macho");
  if (params.talla) query = query.eq("suit_size", params.talla as "M");
  if (params.evento) query = query.contains("event_ids", [params.evento]);
  if (params.precioMax) query = query.lte("rental_price", Number(params.precioMax));

  const [{ data: costumes }, { data: events }] = await Promise.all([
    query.order("created_at", { ascending: false }),
    supabase
      .from("public_events")
      .select("id,name,place,start_date,end_date")
      .order("start_date", { ascending: true }),
  ]);

  const eventNames = new Map((events ?? []).map((event) => [event.id, event.name]));

  return (
    <>
      <PageHero
        eyebrow="Arriendo"
        title="Trajes disponibles para tu próximo evento."
        description="Explora trajes de macho, machona y warmi. Cada ficha tiene fotos, tallas, accesorios incluidos, eventos habilitados y precio de arriendo."
        action={
          <LinkButton href="/panel/trajes/nuevo" variant="outline">
            Publicar mis trajes
          </LinkButton>
        }
      />

      <section className="container-page py-12">
        <form
          method="get"
          className="grid gap-3 rounded-xl2 border border-border bg-surface p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            name="categoria"
            defaultValue={params.categoria ?? ""}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-sm outline-none transition-colors duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category === "macho" ? "Macho" : category === "machona" ? "Machona" : "Warmi"}
              </option>
            ))}
          </select>
          <select
            name="talla"
            defaultValue={params.talla ?? ""}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-sm outline-none transition-colors duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30"
          >
            <option value="">Todas las tallas</option>
            {suitSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <select
            name="evento"
            defaultValue={params.evento ?? ""}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-sm outline-none transition-colors duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30"
          >
            <option value="">Todos los eventos</option>
            {(events ?? []).map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>
          <input
            name="precioMax"
            type="number"
            min={1}
            defaultValue={params.precioMax ?? ""}
            placeholder="Precio máximo"
            className="h-11 rounded-xl border border-border bg-surface px-3 text-sm outline-none transition-colors duration-150 focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          <button
            type="submit"
            className="h-11 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[inset_0_-2px_0_0_var(--accent)] transition-colors hover:bg-primary-hover"
          >
            Filtrar
          </button>
        </form>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {costumes?.length ?? 0} traje(s) en arriendo
          </p>
          <Badge tone="success">Abono de 10.000 CLP para reservar</Badge>
        </div>

        {!costumes || costumes.length === 0 ? (
          <Card className="mt-6">
            <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-2xl">
                ✦
              </span>
              <h2 className="mt-5 font-display text-2xl font-semibold">
                No encontramos trajes con esos filtros
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                Prueba con otra categoría, talla o evento. Si eres propietario,
                publica tu primer traje para que aparezca aquí.
              </p>
              <LinkButton href="/panel/trajes/nuevo" className="mt-6">
                Publicar un traje
              </LinkButton>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {costumes.map((costume) => (
              <CostumeCard
                key={costume.id}
                costume={costume as PublicCostume}
                mode="arriendo"
                eventNames={costume.event_ids
                  .map((id) => eventNames.get(id))
                  .filter((name): name is string => Boolean(name))}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
