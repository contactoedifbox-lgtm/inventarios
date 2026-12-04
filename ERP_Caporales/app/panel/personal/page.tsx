import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { PersonalTable, type PersonalRow } from "./personal-table";

export default async function PersonalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/panel/personal");

  const { data: me } = await supabase
    .from("profiles")
    .select("role,is_master,status")
    .eq("id", user.id)
    .maybeSingle();

  if (!me || me.role !== "superusuario") {
    redirect("/panel");
  }

  const [{ data: users }, { data: documents }, { data: payouts }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id,email,first_name,last_name,rut,address,phone,role,is_master,status,requested_role,created_at,validated_at",
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("identity_documents")
        .select("profile_id,front_path,back_path,status,rejection_reason"),
      supabase
        .from("payout_accounts")
        .select(
          "owner_id,bank_name,account_type,account_number,holder_name,holder_rut",
        ),
    ]);

  const signedUrls = new Map<
    string,
    { frontUrl: string | null; backUrl: string | null }
  >();

  await Promise.all(
    (documents ?? []).map(async (document) => {
      const [front, back] = await Promise.all([
        supabase.storage
          .from("identity-documents")
          .createSignedUrl(document.front_path, 300),
        supabase.storage
          .from("identity-documents")
          .createSignedUrl(document.back_path, 300),
      ]);

      signedUrls.set(document.profile_id, {
        frontUrl: front.data?.signedUrl ?? null,
        backUrl: back.data?.signedUrl ?? null,
      });
    }),
  );

  const rows: PersonalRow[] = (users ?? []).map((profile) => {
    const document =
      documents?.find((item) => item.profile_id === profile.id) ?? null;
    const urls = signedUrls.get(profile.id);
    const payout =
      payouts?.find((item) => item.owner_id === profile.id) ?? null;

    return {
      id: profile.id,
      email: profile.email,
      first_name: profile.first_name,
      last_name: profile.last_name,
      rut: profile.rut,
      address: profile.address,
      phone: profile.phone,
      role: profile.role,
      is_master: profile.is_master,
      status: profile.status,
      requested_role: profile.requested_role,
      created_at: profile.created_at,
      validated_at: profile.validated_at,
      identity: document
        ? {
            status: document.status,
            rejection_reason: document.rejection_reason,
            frontUrl: urls?.frontUrl ?? null,
            backUrl: urls?.backUrl ?? null,
          }
        : null,
      payout: payout
        ? {
            bank_name: payout.bank_name,
            account_type: payout.account_type,
            account_number: payout.account_number,
            holder_name: payout.holder_name,
            holder_rut: payout.holder_rut,
          }
        : null,
    };
  });

  const pending = rows.filter((row) => row.status === "pendiente").length;
  const clients = rows.filter((row) => row.role === "cliente").length;
  const owners = rows.filter((row) => row.role === "propietario").length;
  const superusers = rows.filter((row) => row.role === "superusuario").length;
  const blocked = rows.filter((row) => row.status === "bloqueado").length;
  const requests = rows.filter(
    (row) => row.requested_role === "propietario",
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Administración
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Personal.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Valida cuentas, revisa carnets y bloquea cuentas. El tipo de cuenta
          (cliente o propietario) lo elige cada usuario en Mi perfil; aquí queda
          un ajuste administrativo excepcional. Todas las acciones se auditan.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Pendientes", pending],
          ["Clientes", clients],
          ["Propietarios", owners],
          ["Superusuarios", superusers],
          ["Bloqueados", blocked],
          ["Solicitudes", requests],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                {label}
              </p>
              <p className="mt-1 font-display text-xl font-semibold">
                {value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <PersonalTable
        rows={rows}
        currentUserId={user.id}
        isMaster={Boolean(me.is_master)}
      />
    </div>
  );
}
