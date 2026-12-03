import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/server";
import { PurchaseForm } from "./purchase-form";

export default async function ComprarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tipo?: string; modalidad?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const tipo = query.tipo === "venta" ? "venta" : "arriendo";
  const modalidad = query.modalidad === "total" ? "total" : "reserva";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=/panel/comprar/${id}?tipo=${tipo}&modalidad=${modalidad}`);

  const [{ data: profile }, { data: costume }, { data: events }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("status,role")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("public_costumes")
        .select("*")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("public_events")
        .select("id,name,place,start_date,end_date")
        .order("start_date", { ascending: true }),
    ]);

  if (!costume) notFound();

  if (profile?.status !== "validado") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Primero valida tu cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            Para reservar, arrendar o comprar necesitas una cuenta validada.
          </p>
          <LinkButton href="/panel/onboarding" className="mt-5">
            Completar mis datos
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  if (tipo === "arriendo" && !costume.is_for_rent) notFound();
  if (tipo === "venta" && !costume.is_for_sale) notFound();

  const costumeEvents = (events ?? []).filter((event) =>
    costume.event_ids.includes(event.id),
  );

  return (
    <PurchaseForm
      costume={{
        id: costume.id,
        category: costume.category,
        grouping: costume.grouping,
        suit_size: costume.suit_size,
        shoe_size: costume.shoe_size,
        rental_price: costume.rental_price,
        sale_price: costume.sale_price,
        sale_delivery_date: costume.sale_delivery_date,
        is_for_rent: costume.is_for_rent,
        is_for_sale: costume.is_for_sale,
        event_ids: costume.event_ids,
      }}
      events={costumeEvents}
      tipo={tipo}
      modalidad={modalidad}
    />
  );
}
