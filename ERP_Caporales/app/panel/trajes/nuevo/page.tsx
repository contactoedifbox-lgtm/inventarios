import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { CostumeForm } from "@/components/costume-form";
import { createClient } from "@/lib/supabase/server";

export default async function NuevoTrajePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/trajes/nuevo");

  const [{ data: profile }, { data: payout }, { data: events }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("role,status")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("payout_accounts")
        .select("owner_id")
        .eq("owner_id", user.id)
        .maybeSingle(),
      supabase
        .from("public_events")
        .select("id,name,place,start_date,end_date")
        .order("start_date", { ascending: true }),
    ]);

  if (!profile || !["propietario", "superusuario"].includes(profile.role)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Necesitas una cuenta de propietario</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            Cambia tu tipo de cuenta en Mi perfil para publicar trajes.
          </p>
          <LinkButton href="/panel/perfil" className="mt-5">
            Ir a Mi perfil
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  if (profile.role === "propietario" && !payout) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Primero agrega tus datos bancarios</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            Para publicar trajes necesitas registrar tus datos de transferencia.
          </p>
          <LinkButton href="/panel/onboarding" className="mt-5">
            Agregar datos bancarios
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  return (
    <CostumeForm
      mode="create"
      userId={user.id}
      events={events ?? []}
      initial={null}
    />
  );
}
