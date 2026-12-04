import Link from "next/link";
import { ClickableImage } from "@/components/clickable-image";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CostumeActions } from "@/app/panel/trajes/costume-actions";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl } from "@/lib/storage";
import { formatCLP } from "@/lib/utils";

export default async function PublicacionesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/publicaciones");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "superusuario") redirect("/panel");

  const [{ data: costumes }, { data: profiles }] = await Promise.all([
    supabase
      .from("costumes")
      .select(
        "id,owner_id,category,suit_size,shoe_size,grouping,year,rental_price,sale_price,is_for_rent,is_for_sale,rental_status,sale_status,archived_at,created_at",
      )
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id,first_name,last_name,email"),
  ]);

  const ids = (costumes ?? []).map((costume) => costume.id);
  let images: { costume_id: string; storage_path: string; position: number }[] = [];

  if (ids.length > 0) {
    const { data } = await supabase
      .from("costume_images")
      .select("costume_id,storage_path,position")
      .in("costume_id", ids)
      .order("position", { ascending: true });
    images = data ?? [];
  }

  const ownerNames = new Map(
    (profiles ?? []).map((item) => [
      item.id,
      [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email,
    ]),
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Administración
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Publicaciones.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Revisa todos los trajes publicados, edita sus datos o archívalos.
        </p>
      </div>

      {!costumes || costumes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted">
            No hay publicaciones activas.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {costumes.map((costume) => {
            const primary = images.find((image) => image.costume_id === costume.id);
            const imageUrl = publicImageUrl(primary?.storage_path);

            return (
              <Card key={costume.id} className="overflow-hidden">
                <div className="relative h-40 bg-surface-muted">
                  {imageUrl ? (
                    <ClickableImage
                      src={imageUrl}
                      alt={costume.grouping}
                      title={costume.grouping}
                      className="h-40 w-full"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-3xl text-muted">
                      ✦
                    </div>
                  )}
                </div>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="gold">{costume.category}</Badge>
                    <Badge tone="neutral">
                      {ownerNames.get(costume.owner_id) ?? "Propietario"}
                    </Badge>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold">
                    {costume.grouping}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    Talla {costume.suit_size} · Calzado {costume.shoe_size} ·{" "}
                    {costume.year}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-primary">
                    {costume.is_for_rent
                      ? `Arriendo ${formatCLP(costume.rental_price)}`
                      : "Solo venta"}
                    {costume.sale_price
                      ? ` · Venta ${formatCLP(costume.sale_price)}`
                      : ""}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/panel/trajes/${costume.id}/editar`}
                      className="text-sm font-semibold text-primary"
                    >
                      Editar
                    </Link>
                    <CostumeActions costumeId={costume.id} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
