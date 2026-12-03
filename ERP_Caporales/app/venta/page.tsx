import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";

export const metadata: Metadata = {
  title: "Venta de trajes",
  description:
    "Catálogo de trajes de caporales en venta: macho, machona y warmi, con tallas, accesorios y precios.",
};

const filters = [
  "Categoría",
  "Talla de traje",
  "Talla de calzado",
  "Agrupación",
  "Precio",
  "Año",
];

export default function VentaPage() {
  return (
    <>
      <PageHero
        eyebrow="Venta"
        title="Trajes para quedarse, no solo para una noche."
        description="Encuentra trajes de caporales en venta. Cada publicación muestra sus fotos, tallas, accesorios, precio y la fecha desde la cual está disponible para entrega."
        action={
          <LinkButton href="/registro" variant="outline">
            Crear cuenta para comprar
          </LinkButton>
        }
      />

      <section className="container-page py-12">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <span
              key={filter}
              className="rounded-full border border-border bg-surface px-4 py-2 text-sm text-muted"
            >
              {filter}
            </span>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-sm text-muted">0 trajes publicados</p>
          <Badge tone="warning">Catálogo en preparación</Badge>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Card key={item} className="overflow-hidden">
              <div className="h-48 bg-gradient-to-br from-stone-200 via-stone-100 to-gold-soft" />
              <CardContent className="p-6">
                <div className="h-4 w-24 rounded-full bg-stone-200" />
                <div className="mt-3 h-6 w-40 rounded-full bg-stone-200" />
                <div className="mt-4 space-y-2">
                  <div className="h-3 w-full rounded-full bg-stone-100" />
                  <div className="h-3 w-4/5 rounded-full bg-stone-100" />
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <div className="h-6 w-20 rounded-full bg-stone-200" />
                  <div className="h-9 w-24 rounded-full bg-stone-200" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-10 rounded-xl2 border border-dashed border-border bg-surface/60 p-8 text-center">
          <h2 className="font-display text-2xl font-semibold">
            El catálogo de venta se está preparando
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            Cada traje se publica por separado, con su propio precio, fecha de
            venta y accesorios. Si quieres vender tus trajes, crea tu cuenta y
            completa la validación.
          </p>
          <LinkButton href="/registro" className="mt-6">
            Publicar para venta
          </LinkButton>
        </div>
      </section>
    </>
  );
}
