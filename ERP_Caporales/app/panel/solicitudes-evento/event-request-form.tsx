"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function EventRequestForm() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const minDate = today();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!name.trim() || !place.trim()) {
      setError("El nombre y el lugar son obligatorios.");
      return;
    }
    if (!startDate || !endDate) {
      setError("Indica la fecha de inicio y la fecha de fin.");
      return;
    }
    if (endDate < startDate) {
      setError("La fecha de fin no puede ser anterior a la de inicio.");
      return;
    }
    if (endDate < minDate) {
      setError("El evento debe ser futuro o estar en curso.");
      return;
    }

    setLoading(true);

    const { error: rpcError } = await supabase.rpc("create_event_request", {
      p_name: name.trim(),
      p_place: place.trim(),
      p_start_date: startDate,
      p_end_date: endDate,
      p_description: description.trim() || null,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    setName("");
    setPlace("");
    setStartDate("");
    setEndDate("");
    setDescription("");
    setLoading(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Solicitar un evento</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <p className="text-sm leading-6 text-muted">
            Envía el evento para que un superusuario lo revise. Cuando esté
            aprobado, aparecerá en el catálogo público y los propietarios podrán
            habilitar sus trajes para ese evento.
          </p>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="eventName">Nombre del evento</Label>
              <Input
                id="eventName"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Mil Tambores"
                required
              />
            </div>
            <div>
              <Label htmlFor="eventPlace">Lugar</Label>
              <Input
                id="eventPlace"
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                placeholder="Valparaíso"
                required
              />
            </div>
            <div>
              <Label htmlFor="eventStart">Fecha de inicio</Label>
              <Input
                id="eventStart"
                type="date"
                min={minDate}
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="eventEnd">Fecha de fin</Label>
              <Input
                id="eventEnd"
                type="date"
                min={startDate || minDate}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="eventDescription">Descripción</Label>
              <Textarea
                id="eventDescription"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Detalles del evento, actividades, horarios o referencias."
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading}>
            {loading ? "Enviando…" : "Enviar solicitud"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
