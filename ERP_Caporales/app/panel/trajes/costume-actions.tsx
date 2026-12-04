"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function CostumeActions({ costumeId }: { costumeId: string }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function archive() {
    if (!window.confirm("¿Archivar este traje? Dejará de aparecer en el catálogo.")) {
      return;
    }

    setError(null);
    setLoading(true);

    const { error: rpcError } = await supabase.rpc("archive_costume", {
      p_id: costumeId,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    router.refresh();
  }

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" onClick={archive} disabled={loading}>
        {loading ? "Archivando…" : "Archivar"}
      </Button>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
