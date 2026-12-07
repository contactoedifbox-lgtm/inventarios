"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { compressImage } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { formatRut, isValidRut } from "@/lib/rut";

export type OnboardingProfile = {
  first_name: string | null;
  last_name: string | null;
  rut: string | null;
  address: string | null;
  phone: string | null;
  role: "cliente" | "propietario" | "superusuario";
  status: string;
  requested_role: string | null;
  consent_at: string | null;
  onboarding_completed_at: string | null;
};

export type OnboardingIdentity = {
  front_path: string;
  back_path: string;
  status: string;
  rejection_reason: string | null;
} | null;

export type OnboardingPayout = {
  bank_name: string;
  account_type: string;
  account_number: string;
  holder_name: string;
  holder_rut: string;
} | null;

const accountTypes = [
  "Cuenta RUT",
  "Cuenta Corriente",
  "Cuenta de Ahorro",
  "Cuenta Vista",
];

export function OnboardingForm({
  userId,
  profile,
  identity,
  payout,
}: {
  userId: string;
  profile: OnboardingProfile;
  identity: OnboardingIdentity;
  payout: OnboardingPayout;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const isSuperuser = profile.role === "superusuario";
  const isOwner = profile.role === "propietario";

  const [firstName, setFirstName] = useState(profile.first_name ?? "");
  const [lastName, setLastName] = useState(profile.last_name ?? "");
  const [rut, setRut] = useState(formatRut(profile.rut ?? ""));
  const [address, setAddress] = useState(profile.address ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [accountKind, setAccountKind] = useState<"cliente" | "propietario">(
    isOwner || profile.requested_role === "propietario"
      ? "propietario"
      : "cliente",
  );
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
  const [consent, setConsent] = useState(Boolean(profile.consent_at));
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const hasBankInput = [bankName, accountNumber, holderName, holderRut].some(
    (value) => value.trim() !== "",
  );
  const needsBank = isSuperuser
    ? hasBankInput
    : accountKind === "propietario";
  const showBankFields = isSuperuser || accountKind === "propietario";
  const hasExistingImages = Boolean(identity?.front_path && identity?.back_path);

  async function uploadFile(file: File, side: "front" | "back") {
    const compressed = await compressImage(file, {
      maxDimension: 1600,
      quality: 0.85,
      maxBytes: 900_000,
    });
    const extension =
      compressed.name.split(".").pop()?.toLowerCase() ?? "webp";
    const path = `${userId}/${side}-${Date.now()}.${extension}`;

    const { data, error: uploadError } = await supabase.storage
      .from("identity-documents")
      .upload(path, compressed, {
        contentType: compressed.type,
        upsert: false,
        cacheControl: "3600",
      });

    if (uploadError) {
      throw new Error(`No se pudo subir el carnet (${side}): ${uploadError.message}`);
    }

    return data.path;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedPhone = normalizePhone(phone);

    if (!firstName.trim() || !lastName.trim()) {
      setError("Nombre y apellidos son obligatorios.");
      return;
    }
    if (!isValidRut(rut)) {
      setError("El RUT no es válido. Revísalo antes de continuar.");
      return;
    }
    if (address.trim().length < 5) {
      setError("Ingresa una dirección válida.");
      return;
    }
    if (!normalizedPhone) {
      setError(
        "Ingresa un teléfono chileno válido. Puedes escribirlo como +56 9 5728 4814, 957284814 o 57284814.",
      );
      return;
    }
    if (!consent) {
      setError("Debes aceptar los términos y el tratamiento de datos.");
      return;
    }
    if (!frontFile && !identity?.front_path) {
      setError("Debes adjuntar el carnet por el frente.");
      return;
    }
    if (!backFile && !identity?.back_path) {
      setError("Debes adjuntar el carnet por el reverso.");
      return;
    }
    if (needsBank) {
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
    }

    setLoading(true);

    try {
      const frontPath = frontFile
        ? await uploadFile(frontFile, "front")
        : identity?.front_path;
      const backPath = backFile
        ? await uploadFile(backFile, "back")
        : identity?.back_path;

      if (!frontPath || !backPath) {
        throw new Error("Faltan las imágenes del carnet.");
      }

      const { error: rpcError } = await supabase.rpc("complete_onboarding", {
        p_first_name: firstName.trim(),
        p_last_name: lastName.trim(),
        p_rut: rut,
        p_address: address.trim(),
        p_phone: normalizedPhone,
        p_front_path: frontPath,
        p_back_path: backPath,
        p_consent: consent,
        p_request_owner: !isSuperuser && accountKind === "propietario",
        p_bank_name: needsBank ? bankName.trim() : null,
        p_account_type: needsBank ? accountType : null,
        p_account_number: needsBank ? accountNumber.trim() : null,
        p_holder_name: needsBank ? holderName.trim() : null,
        p_holder_rut: needsBank ? holderRut : null,
        p_role: isSuperuser ? null : accountKind,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      router.push("/panel");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudieron guardar tus datos.",
      );
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Onboarding
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Completa tus datos.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Necesitamos validar tu identidad antes de que puedas reservar,
            arrendar, comprar o publicar trajes.
          </p>
        </div>
        <Link
          href="/panel"
          className="text-sm font-semibold text-primary hover:text-primary-dark"
        >
          ← Volver al panel
        </Link>
      </div>

      {profile.status === "validado" && !isSuperuser && (
        <div className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-primary">
          Tu cuenta ya está validada. Si cambias tu RUT, tu carnet o tus datos
          bancarios, volverá a revisión.
        </div>
      )}

      {identity?.status === "rechazado" && identity.rejection_reason && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          Carnet rechazado: {identity.rejection_reason}
        </div>
      )}

      {isSuperuser && (
        <div className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success-foreground">
          Tu cuenta es de superusuario. Los cambios de datos no pasan por la
          revisión de carnet.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos personales</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="firstName">Nombre</Label>
              <Input
                id="firstName"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                required
              />
            </div>
            <div>
              <Label htmlFor="lastName">Apellidos</Label>
              <Input
                id="lastName"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
                required
              />
            </div>
            <div>
              <Label htmlFor="rut">RUT</Label>
              <Input
                id="rut"
                value={rut}
                onChange={(event) => setRut(formatRut(event.target.value))}
                placeholder="12.345.678-5"
                inputMode="text"
                required
              />
            </div>
            <div>
              <Label htmlFor="phone">Teléfono</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                onBlur={() => setPhone(formatPhone(phone))}
                placeholder="+56 9 5728 4814"
                autoComplete="tel"
                required
              />
              <p className="mt-1.5 text-xs text-muted">
                Aceptamos +56 9 5728 4814, 56957284814, 957284814 o 57284814.
                Se guardará como +56 9 5728 4814.
              </p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="address">Dirección</Label>
              <Input
                id="address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Calle, número, comuna"
                autoComplete="street-address"
                required
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Carnet de identidad</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm leading-6 text-muted">
              Sube una foto legible del carnet por ambos lados. Las imágenes son
              privadas: solo tú y los superusuarios pueden verlas.
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="frontFile">Carnet por el frente</Label>
                <input
                  id="frontFile"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(event) =>
                    setFrontFile(event.target.files?.[0] ?? null)
                  }
                  className="block w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
                />
                {identity?.front_path && !frontFile && (
                  <p className="mt-2 text-xs text-success-foreground">
                    Ya hay un frente cargado; se mantendrá si no subes uno nuevo.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="backFile">Carnet por el reverso</Label>
                <input
                  id="backFile"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(event) =>
                    setBackFile(event.target.files?.[0] ?? null)
                  }
                  className="block w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
                />
                {identity?.back_path && !backFile && (
                  <p className="mt-2 text-xs text-success-foreground">
                    Ya hay un reverso cargado; se mantendrá si no subes uno nuevo.
                  </p>
                )}
              </div>
            </div>

            {hasExistingImages && (
              <Badge tone="success">Carnet cargado previamente</Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {isSuperuser
                ? "Datos bancarios para transferencias"
                : "Tipo de cuenta y datos bancarios"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {isSuperuser ? (
              <p className="text-sm leading-6 text-muted">
                Los superusuarios están exentos de comisión, pero necesitan
                estos datos para recibir transferencias si publican trajes.
                Puedes dejarlos en blanco si no vas a publicar.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm leading-6 text-muted">
                  Elige cómo usarás la cuenta. El superusuario valida tu
                  identidad, no tu rol. Si eliges propietario, los datos
                  bancarios son obligatorios para publicar.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label
                    className={
                      accountKind === "cliente"
                        ? "cursor-pointer rounded-xl border-2 border-primary bg-primary/5 p-4 text-sm"
                        : "cursor-pointer rounded-xl border border-border bg-background/60 p-4 text-sm"
                    }
                  >
                    <input
                      type="radio"
                      name="accountKind"
                      value="cliente"
                      checked={accountKind === "cliente"}
                      onChange={() => setAccountKind("cliente")}
                      className="mr-2 accent-[var(--primary)]"
                    />
                    <span className="font-semibold">Cliente</span>
                    <span className="mt-1 block text-muted">
                      Quiero arrendar o comprar trajes.
                    </span>
                  </label>
                  <label
                    className={
                      accountKind === "propietario"
                        ? "cursor-pointer rounded-xl border-2 border-primary bg-primary/5 p-4 text-sm"
                        : "cursor-pointer rounded-xl border border-border bg-background/60 p-4 text-sm"
                    }
                  >
                    <input
                      type="radio"
                      name="accountKind"
                      value="propietario"
                      checked={accountKind === "propietario"}
                      onChange={() => setAccountKind("propietario")}
                      className="mr-2 accent-[var(--primary)]"
                    />
                    <span className="font-semibold">Propietario</span>
                    <span className="mt-1 block text-muted">
                      Quiero publicar mis trajes. Requiere datos bancarios.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {showBankFields && (
              <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="bankName">Banco</Label>
                  <Input
                    id="bankName"
                    value={bankName}
                    onChange={(event) => setBankName(event.target.value)}
                    placeholder="Banco Estado"
                    required={!isSuperuser}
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
                    required={!isSuperuser}
                  />
                </div>
                <div>
                  <Label htmlFor="holderName">Titular de la cuenta</Label>
                  <Input
                    id="holderName"
                    value={holderName}
                    onChange={(event) => setHolderName(event.target.value)}
                    placeholder="Nombre completo"
                    required={!isSuperuser}
                  />
                </div>
                <div>
                  <Label htmlFor="holderRut">RUT del titular</Label>
                  <Input
                    id="holderRut"
                    value={holderRut}
                    onChange={(event) =>
                      setHolderRut(formatRut(event.target.value))
                    }
                    placeholder="12.345.678-5"
                    required={!isSuperuser}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Consentimiento</CardTitle>
          </CardHeader>
          <CardContent>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                required
              />
              <span className="leading-6 text-muted">
                Declaro que mis datos son correctos y acepto que sean revisados
                por un superusuario para validar mi cuenta. Entiendo que los
                datos del carnet y bancarios son privados y se usan solo para
                este proceso.
              </span>
            </label>
          </CardContent>
        </Card>

        {error && (
          <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            Los datos marcados como obligatorios son necesarios para validar la
            cuenta.
          </p>
          <Button type="submit" disabled={loading}>
            {loading ? "Guardando…" : "Enviar datos a revisión"}
          </Button>
        </div>
      </form>
    </div>
  );
}
