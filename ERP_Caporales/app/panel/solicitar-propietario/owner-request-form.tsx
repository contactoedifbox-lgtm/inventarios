"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { formatRut, isValidRut } from "@/lib/rut";

const accountTypes = [
  "Cuenta RUT",
  "Cuenta Corriente",
  "Cuenta de Ahorro",
  "Cuenta Vista",
];

export function OwnerRequestForm({
  payout,
}: {
  payout: {
    bank_name: string;
    account_type: string;
    account_number: string;
    holder_name: string;
    holder_rut: string;
  } | null;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [bankName, setBankName] = useState(payout?.bank_name ?? "");
  const [accountType, setAccountType] = useState(
    payout?.account_type ?? accountTypes[0],
  );
  const [accountNumber, setAccountNumber] = useState(
    payout?.account_number ?? "",
  );
  const [holderName, setHolderName] = useState(payout?.holder_name ?? "");
  const [holderRut, setHolderRut] = useState(
    formatRut(payout?.holder_rut ?? ""),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (
      !bankName.trim() ||
      !accountNumber.trim() ||
      !holderName.trim() ||
      !holderRut.trim()
    ) {
      setError("Completa todos los datos bancarios.");
      return;
    }

    if (!isValidRut(holderRut)) {
      setError("El RUT del titular bancario no es válido.");
      return;
    }

    setLoading(true);

    const { error: rpcError } = await supabase.rpc("request_owner_upgrade", {
      p_bank_name: bankName.trim(),
      p_account_type: accountType,
      p_account_number: accountNumber.trim(),
      p_holder_name: holderName.trim(),
      p_holder_rut: holderRut,
    });

    if (rpcError) {
      setError(rpcError.message);
      setLoading(false);
      return;
    }

    router.push("/panel");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos de transferencia</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <p className="text-sm leading-6 text-muted">
            Estos datos se muestran al cliente cuando tiene una transacción
            activa contigo. Al guardarlos, tu cuenta pasará a propietario y
            podrás publicar trajes.
          </p>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="bankName">Banco</Label>
              <Input
                id="bankName"
                value={bankName}
                onChange={(event) => setBankName(event.target.value)}
                placeholder="Banco Estado"
                required
              />
            </div>
            <div>
              <Label htmlFor="accountType">Tipo de cuenta</Label>
              <Select
                id="accountType"
                value={accountType}
                onChange={(event) => setAccountType(event.target.value)}
              >
                {accountTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="accountNumber">Número de cuenta</Label>
              <Input
                id="accountNumber"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                placeholder="12345678"
                required
              />
            </div>
            <div>
              <Label htmlFor="holderName">Titular de la cuenta</Label>
              <Input
                id="holderName"
                value={holderName}
                onChange={(event) => setHolderName(event.target.value)}
                placeholder="Nombre completo"
                required
              />
            </div>
            <div>
              <Label htmlFor="holderRut">RUT del titular</Label>
              <Input
                id="holderRut"
                value={holderRut}
                onChange={(event) => setHolderRut(formatRut(event.target.value))}
                placeholder="12.345.678-5"
                required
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
