"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function ReversalAction({ transactionId }: { transactionId: string }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reverse() {
    const reason = window.prompt("Motivo de la reversión de la sanción");
    if (!reason?.trim()) return;

    setError(null);
    setLoading(true);

    const { error: rpcError } = await supabase.rpc(
      "reverse_no_return_penalty",
      {
        p_transaction_id: transactionId,
        p_reason: reason.trim(),
      },
    );

    setLoading(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={reverse} disabled={loading}>
        {loading ? "Revirtiendo…" : "Revertir sanción"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
