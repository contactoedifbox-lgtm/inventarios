"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export function AccountTypeForm({
  role,
  hasPayout,
}: {
  role: "cliente" | "propietario" | "superusuario";
  hasPayout: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [selected, setSelected] = useState<"cliente" | "propietario">(
    role === "propietario" ? "propietario" : "cliente",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (role === "superusuario") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tipo de cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-6 text-muted">
            Tu cuenta es de superusuario. Este rol no se cambia desde el
            perfil.
          </p>
        </CardContent>
      </Card>
    );
  }

  const needsBank = selected === "propietario" && !hasPayout;
  const changed = selected !== role;

  async function save() {
    setError(null);
    setLoading(true);

    const { error: rpcError } = await supabase.rpc("update_my_account_type", {
      p_role: selected,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tipo de cuenta</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-6 text-muted">
          Elige si quieres arrendar o comprar trajes como cliente, o publicar
          tus propios trajes como propietario.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={
              selected === "cliente"
                ? "cursor-pointer rounded-xl border-2 border-primary bg-primary/5 p-4 text-sm"
                : "cursor-pointer rounded-xl border border-border bg-background/60 p-4 text-sm"
            }
          >
            <input
              type="radio"
              name="profileAccountKind"
              value="cliente"
              checked={selected === "cliente"}
              onChange={() => setSelected("cliente")}
              className="mr-2 accent-[var(--primary)]"
            />
            <span className="font-semibold">Cliente</span>
            <span className="mt-1 block text-muted">
              Quiero arrendar o comprar trajes.
            </span>
          </label>
          <label
            className={
              selected === "propietario"
                ? "cursor-pointer rounded-xl border-2 border-primary bg-primary/5 p-4 text-sm"
                : "cursor-pointer rounded-xl border border-border bg-background/60 p-4 text-sm"
            }
          >
            <input
              type="radio"
              name="profileAccountKind"
              value="propietario"
              checked={selected === "propietario"}
              onChange={() => setSelected("propietario")}
              className="mr-2 accent-[var(--primary)]"
            />
            <span className="font-semibold">Propietario</span>
            <span className="mt-1 block text-muted">
              Quiero publicar mis trajes. Requiere datos bancarios.
            </span>
          </label>
        </div>

        {needsBank && (
          <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-primary">
            Para ser propietario primero necesitas datos bancarios.{" "}
            <Link
              href="/panel/solicitar-propietario"
              className="font-semibold underline"
            >
              Agrégalos aquí
            </Link>
            .
          </p>
        )}

        {error && (
          <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <Button
          onClick={save}
          disabled={loading || !changed || needsBank}
        >
          {loading ? "Guardando…" : "Guardar tipo de cuenta"}
        </Button>
      </CardContent>
    </Card>
  );
}
