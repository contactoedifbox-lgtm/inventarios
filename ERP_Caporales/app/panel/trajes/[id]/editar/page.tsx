import { notFound, redirect } from "next/navigation";
import { CostumeForm, type CostumeInitial } from "@/components/costume-form";
import { createClient } from "@/lib/supabase/server";

export default async function EditarTrajePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=/panel/trajes/${id}/editar`);

  const { data: costume } = await supabase
    .from("costumes")
    .select(
      "id,category,suit_size,shoe_size,grouping,year,includes_bells,accessories,description,condition,rental_price,sale_price,is_for_rent,is_for_sale,sale_delivery_date,owner_id",
    )
    .eq("id", id)
    .maybeSingle();

  if (!costume) {
    notFound();
  }

  const [{ data: images }, { data: costumeEvents }, { data: events }] =
    await Promise.all([
      supabase
        .from("costume_images")
        .select("storage_path,position")
        .eq("costume_id", id)
        .order("position", { ascending: true }),
      supabase
        .from("costume_events")
        .select("event_id")
        .eq("costume_id", id),
      supabase
        .from("public_events")
        .select("id,name,place,start_date,end_date")
        .order("start_date", { ascending: true }),
    ]);

  const accessories = (costume.accessories ?? {}) as {
    joyas?: boolean;
    calzon?: boolean;
    tulmas?: boolean;
  };

  const initial: CostumeInitial = {
    id: costume.id,
    category: costume.category,
    suit_size: costume.suit_size,
    shoe_size: costume.shoe_size,
    grouping: costume.grouping,
    year: costume.year,
    includes_bells: costume.includes_bells,
    accessories,
    description: costume.description,
    condition: costume.condition,
    rental_price: costume.rental_price,
    sale_price: costume.sale_price,
    is_for_rent: costume.is_for_rent,
    is_for_sale: costume.is_for_sale,
    sale_delivery_date: costume.sale_delivery_date,
    image_paths: (images ?? []).map((image) => image.storage_path),
    event_ids: (costumeEvents ?? []).map((item) => item.event_id),
  };

  return (
    <CostumeForm
      mode="edit"
      userId={user.id}
      events={events ?? []}
      initial={initial}
    />
  );
}
