import Link from "next/link";
import { ClickableImage } from "@/components/clickable-image";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl } from "@/lib/storage";
import { formatCLP } from "@/lib/utils";
import { CostumeActions } from "./costume-actions";

export default async function MisTrajesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/trajes");

  const [{ data: profile }, { data: payout }] = await Promise.all([
    supabase
      .from("profiles")
      .select("role,status,first_name,last_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("payout_accounts")
      .select("owner_id")
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  if (!profile || !["propietario", "superusuario"].includes(profile.role)) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Mis trajes
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Necesitas una cuenta de propietario.
          </h1>
          <p className="mt-2 text-sm text-muted">
            Cambia tu tipo de cuenta en Mi perfil para publicar trajes.
          </p>
        </div>
        <LinkButton href="/panel/perfil">Ir a Mi perfil</LinkButton>
      </div>
    );
  }

  if (profile.role === "propietario" && !payout) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Mis trajes
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Primero agrega tus datos bancarios.
          </h1>
          <p className="mt-2 text-sm text-muted">
            Para publicar trajes necesitas registrar tus datos de transferencia.
          </p>
        </div>
        <LinkButton href="/panel/onboarding">Agregar datos bancarios</LinkButton>
      </div>
    );
  }

  const { data: costumes } = await supabase
    .from("costumes")
    .select(
      "id,category,suit_size,shoe_size,grouping,year,includes_bells,accessories,description,condition,rental_price,sale_price,is_for_rent,is_for_sale,sale_delivery_date,rental_status,sale_status,created_at",
    )
    .eq("owner_id", user.id)
    .is("archived_at", null)
    .order("created_at", { ascending: false });

  const costumeIds = costumes?.map((costume) => costume.id) ?? [];

  const [{ data: images }, { data: costumeEvents }, { data: approvedEvents }] =
    await Promise.all([
      costumeIds.length
        ? supabase
            .from("costume_images")
            .select("costume_id,storage_path,position")
            .in("costume_id", costumeIds)
            .order("position", { ascending: true })
        : Promise.resolve({ data: [] as { costume_id: string; storage_path: string; position: number }[] }),
      costumeIds.length
        ? supabase
            .from("costume_events")
            .select("costume_id,event_id")
            .in("costume_id", costumeIds)
        : Promise.resolve({ data: [] as { costume_id: string; event_id: string }[] }),
      supabase
        .from("public_events")
        .select("id,name,place,start_date,end_date"),
    ]);

  const eventNames = new Map(
    (approvedEvents ?? []).map((event) => [event.id, event.name]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Mis trajes
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Tus publicaciones.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Cada traje se publica por separado. Puedes editarlo o archivarlo
            mientras no tenga transacciones activas.
          </p>
        </div>
        <LinkButton href="/panel/trajes/nuevo">Publicar un traje</LinkButton>
      </div>

      {!costumes || costumes.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Aún no tienes trajes publicados</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted">
              Crea tu primer traje con sus fotos, tallas, accesorios, eventos y
              precios. Necesitas entre 3 y 6 imágenes.
            </p>
            <LinkButton href="/panel/trajes/nuevo" className="mt-5">
              Publicar mi primer traje
            </LinkButton>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {costumes.map((costume) => {
            const primary = images?.find(
              (image) => image.costume_id === costume.id,
            );
            const primaryUrl = publicImageUrl(primary?.storage_path);
            const events = (costumeEvents ?? [])
              .filter((item) => item.costume_id === costume.id)
              .map((item) => eventNames.get(item.event_id))
              .filter((name): name is string => Boolean(name));

            return (
              <Card key={costume.id} className="overflow-hidden">
                <div className="relative h-44 bg-gradient-to-br from-surface-muted via-background to-gold-soft">
                  {primaryUrl ? (
                    <ClickableImage
                      src={primaryUrl}
                      alt={`${costume.category} ${costume.grouping}`}
                      title={`${costume.category} ${costume.grouping}`}
                      className="h-44 w-full"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-3xl text-muted">
                      ✦
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <Badge tone="gold">{costume.category}</Badge>
                    {costume.is_for_sale && <Badge tone="success">Venta</Badge>}
                  </div>
                </div>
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
                      {formatCLP(costume.rental_price)}
                    </p>
                  </div>

                  {events.length > 0 && (
                    <p className="mt-3 text-xs text-muted">
                      Eventos: {events.slice(0, 2).join(", ")}
                      {events.length > 2 ? ` +${events.length - 2}` : ""}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/panel/trajes/${costume.id}/editar`}
                      className="text-sm font-semibold text-primary hover:text-primary-dark"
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
