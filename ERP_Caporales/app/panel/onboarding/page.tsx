import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/onboarding");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "first_name,last_name,rut,address,phone,role,status,requested_role,consent_at,onboarding_completed_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No encontramos tu perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            Cierra sesión y vuelve a entrar. Si el problema continúa, contacta
            al equipo.
          </p>
        </CardContent>
      </Card>
    );
  }

  const [{ data: identity }, { data: payout }] = await Promise.all([
    supabase
      .from("identity_documents")
      .select("front_path,back_path,status,rejection_reason")
      .eq("profile_id", user.id)
      .maybeSingle(),
    supabase
      .from("payout_accounts")
      .select("bank_name,account_type,account_number,holder_name,holder_rut")
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  return (
    <OnboardingForm
      userId={user.id}
      profile={profile}
      identity={identity}
      payout={payout}
    />
  );
}
