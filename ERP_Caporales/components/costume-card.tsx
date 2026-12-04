import Link from "next/link";
import { ClickableImage } from "@/components/clickable-image";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { publicImageUrl } from "@/lib/storage";
import { formatCLP } from "@/lib/utils";

const categoryLabels: Record<string, string> = {
  macho: "Macho",
  machona: "Machona",
  warmi: "Warmi",
};

const statusLabels: Record<string, string> = {
  disponible: "Disponible",
  reservado: "Reservado",
  arrendado: "Arrendado",
  en_venta: "En venta",
  reservado_venta: "Reservado",
  vendido: "Vendido",
  no_devuelto: "No devuelto",
  bloqueado: "No disponible",
};

export type PublicCostume = {
  id: string;
  category: string;
  suit_size: string;
  shoe_size: number;
  grouping: string;
  year: number;
  includes_bells: boolean;
  accessories: unknown;
  description: string | null;
  condition: string | null;
  rental_price: number;
  sale_price: number | null;
  is_for_rent: boolean;
  is_for_sale: boolean;
  sale_delivery_date: string | null;
  rental_status: string;
  sale_status: string;
  images: unknown;
  event_ids: string[];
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

export function CostumeCard({
  costume,
  mode,
  eventNames,
}: {
  costume: PublicCostume;
  mode: "arriendo" | "venta";
  eventNames?: string[];
}) {
  const images = imagePaths(costume.images);
  const primary = publicImageUrl(images[0]);
  const gallery = images
    .map((path, index) => {
      const url = publicImageUrl(path);
      if (!url) return null;
      const label = `${categoryLabels[costume.category] ?? costume.category} ${costume.grouping} · imagen ${index + 1}`;
      return { src: url, alt: label, title: label };
    })
    .filter(
      (item): item is { src: string; alt: string; title: string } =>
        Boolean(item),
    );
  const status =
    mode === "arriendo" ? costume.rental_status : costume.sale_status;
  const price =
    mode === "arriendo" ? costume.rental_price : costume.sale_price ?? 0;

  return (
    <Card className="h-full overflow-hidden transition-transform duration-200 hover:-translate-y-1">
      <div className="relative h-56 bg-gradient-to-br from-surface-muted via-background to-gold-soft">
        {primary ? (
          <ClickableImage
            src={primary}
            alt={`${categoryLabels[costume.category] ?? costume.category} ${costume.grouping}`}
            title={`${categoryLabels[costume.category] ?? costume.category} ${costume.grouping}`}
            className="h-56 w-full"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            gallery={gallery}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl text-muted">
            ✦
          </div>
        )}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="gold">{categoryLabels[costume.category] ?? costume.category}</Badge>
          <Badge tone={status === "disponible" || status === "en_venta" ? "success" : "warning"}>
            {statusLabels[status] ?? status}
          </Badge>
        </div>
      </div>

      <Link href={`/trajes/${costume.id}`} className="block">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold">
                {costume.grouping}
              </h3>
              <p className="mt-1 text-xs text-muted">
                Talla {costume.suit_size} · Calzado {costume.shoe_size} ·{" "}
                {costume.year}
              </p>
            </div>
            <p className="whitespace-nowrap font-display text-lg font-semibold text-primary">
              {formatCLP(price)}
            </p>
          </div>

          {costume.description && (
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
              {costume.description}
            </p>
          )}

          {eventNames && eventNames.length > 0 && (
            <p className="mt-3 text-xs text-muted">
              Disponible para: {eventNames.slice(0, 2).join(", ")}
              {eventNames.length > 2 ? ` +${eventNames.length - 2}` : ""}
            </p>
          )}
        </CardContent>
      </Link>
    </Card>
  );
}
