"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function NotificationActions() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(false);

  async function markAll() {
    setLoading(true);
    await supabase.rpc("mark_all_notifications_read");
    setLoading(false);
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={markAll} disabled={loading}>
      {loading ? "Marcando…" : "Marcar todas como leídas"}
    </Button>
  );
}
