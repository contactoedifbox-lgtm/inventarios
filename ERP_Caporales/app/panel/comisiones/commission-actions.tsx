"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function CommissionActions({ debtId }: { debtId: string }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markPaid() {
    const reference = window.prompt(
      "Referencia del pago de comisión (transferencia, comprobante, etc.)",
    );
    if (reference === null) return;

    setError(null);
    setLoading(true);

    const { error: rpcError } = await supabase.rpc("mark_commission_paid", {
      p_debt_id: debtId,
      p_reference: reference.trim() || null,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <div className="space-y-1">
      <Button size="sm" onClick={markPaid} disabled={loading}>
        {loading ? "Guardando…" : "Marcar pagada"}
      </Button>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
