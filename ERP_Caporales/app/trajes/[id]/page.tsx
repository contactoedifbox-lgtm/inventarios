import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl } from "@/lib/storage";
import { formatCLP, formatDateRange } from "@/lib/utils";

type Params = Promise<{ id: string }>;

const categoryLabels: Record<string, string> = {
  macho: "Macho",
  machona: "Machona",
  warmi: "Warmi",
};

function imagePaths(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .map((item) =>
      item && typeof item === "object" && "path" in item
        ? String((item as { path: unknown }).path)
        : null,
    )
    .filter((path): path is string => Boolean(path));
}

async function getCostume(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("public_costumes")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const costume = await getCostume(id);

  if (!costume) return { title: "Traje no encontrado" };

  return {
    title: `${categoryLabels[costume.category] ?? costume.category} ${costume.grouping}`,
    description:
      costume.description ??
      `Traje de caporales ${costume.grouping}, talla ${costume.suit_size}, calzado ${costume.shoe_size}.`,
  };
}

export default async function TrajePage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: costume } = await supabase
    .from("public_costumes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!costume) notFound();

  const { data: events } = await supabase
    .from("public_events")
    .select("id,name,place,start_date,end_date")
    .order("start_date", { ascending: true });

  const images = imagePaths(costume.images);
  const primary = publicImageUrl(images[0]);
  const eventList = (events ?? []).filter((event) =>
    costume.event_ids.includes(event.id),
  );
  const accessories = (costume.accessories ?? {}) as {
    joyas?: boolean;
    calzon?: boolean;
    tulmas?: boolean;
  };

  return (
    <section className="container-page py-12">
      <Link
        href="/arriendo"
        className="text-sm font-semibold text-primary hover:text-primary-dark"
      >
        ← Volver al catálogo
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl2 border border-border bg-stone-100">
            {primary ? (
              <Image
                src={primary}
                alt={`${categoryLabels[costume.category] ?? costume.category} ${costume.grouping}`}
                fill
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
                priority
              />
            ) : (
              <div className="flex h-full items-center justify-center text-5xl text-stone-400">
                ✦
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {images.slice(1, 9).map((path) => {
                const url = publicImageUrl(path);
                return (
                  <div
                    key={path}
                    className="relative aspect-square overflow-hidden rounded-xl border border-border bg-stone-100"
                  >
                    {url && (
                      <Image
                        src={url}
                        alt="Imagen del traje"
                        fill
                        sizes="20vw"
                        className="object-cover"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold">
              {categoryLabels[costume.category] ?? costume.category}
            </Badge>
            <Badge
              tone={
                costume.rental_status === "disponible" ||
                costume.sale_status === "en_venta"
                  ? "success"
                  : "warning"
              }
            >
              {costume.rental_status === "disponible"
                ? "Disponible para arriendo"
                : costume.sale_status === "en_venta"
                  ? "En venta"
                  : "No disponible"}
            </Badge>
            {costume.rating_count > 0 && costume.rating_avg && (
              <Badge tone="gold">
                ★ {Number(costume.rating_avg).toFixed(1)} ({costume.rating_count})
              </Badge>
            )}
          </div>

          <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {costume.grouping}
          </h1>
          <p className="mt-2 text-sm text-muted">
            Talla {costume.suit_size} · Calzado {costume.shoe_size} ·{" "}
            {costume.year}
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl2 border border-border bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Arriendo
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-primary">
                {formatCLP(costume.rental_price)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Abono de 10.000 CLP para reservar.
              </p>
            </div>
            <div className="rounded-xl2 border border-border bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Venta
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-primary">
                {costume.sale_price ? formatCLP(costume.sale_price) : "No disponible"}
              </p>
              {costume.sale_delivery_date && (
                <p className="mt-1 text-xs text-muted">
                  Entrega desde {costume.sale_delivery_date}.
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-3 text-sm leading-6 text-muted">
            {costume.description && <p>{costume.description}</p>}
            <p>
              <span className="font-semibold text-foreground">Estado:</span>{" "}
              {costume.condition || "No informado"}
            </p>
            <p>
              <span className="font-semibold text-foreground">Incluye:</span>{" "}
              {costume.category === "warmi"
                ? [
                    accessories.joyas && "joyas",
                    accessories.calzon && "calzón",
                    accessories.tulmas && "tulmas",
                  ]
                    .filter(Boolean)
                    .join(", ") || "sin accesorios"
                : costume.includes_bells
                  ? "cascabeles"
                  : "sin cascabeles"}
            </p>
            {eventList.length > 0 && (
              <div>
                <p className="font-semibold text-foreground">Eventos:</p>
                <ul className="mt-1 space-y-1">
                  {eventList.map((event) => (
                    <li key={event.id}>
                      {event.name} · {event.place} ·{" "}
                      {formatDateRange(event.start_date, event.end_date)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-3">
            {costume.is_for_rent && (
              <div className="grid gap-3 sm:grid-cols-2">
                <LinkButton
                  href={`/panel/comprar/${costume.id}?tipo=arriendo&modalidad=reserva`}
                >
                  Reservar arriendo
                </LinkButton>
                <LinkButton
                  href={`/panel/comprar/${costume.id}?tipo=arriendo&modalidad=total`}
                  variant="outline"
                >
                  Arrendar completo
                </LinkButton>
              </div>
            )}
            {costume.is_for_sale && (
              <div className="grid gap-3 sm:grid-cols-2">
                <LinkButton
                  href={`/panel/comprar/${costume.id}?tipo=venta&modalidad=reserva`}
                >
                  Reservar compra
                </LinkButton>
                <LinkButton
                  href={`/panel/comprar/${costume.id}?tipo=venta&modalidad=total`}
                  variant="outline"
                >
                  Comprar ahora
                </LinkButton>
              </div>
            )}
            <p className="text-xs text-muted">
              Para reservar o comprar debes iniciar sesión con una cuenta
              validada. El propietario revisará el comprobante de transferencia.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
