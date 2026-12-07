"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LinkButton } from "@/components/ui/link-button";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/utils";

type TotpFactor = {
  id: string;
  friendly_name?: string | null;
  status: string;
  created_at: string;
};

type Mode = "loading" | "enroll" | "verify" | "manage";

export function MfaForm({
  next,
  email,
  isSuperuser,
}: {
  next: string;
  email: string;
  isSuperuser: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const started = useRef(false);
  const [mode, setMode] = useState<Mode>("loading");
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadFactors() {
    setError(null);

    const [factorsResult, aalResult] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);

    if (factorsResult.error) {
      setError(factorsResult.error.message);
      setMode("enroll");
      return;
    }

    const totp = (factorsResult.data?.totp ?? []) as TotpFactor[];
    const currentLevel = aalResult.data?.currentLevel ?? "aal1";
    const verified = totp.find((factor) => factor.status === "verified");

    setFactors(totp);

    if (verified) {
      setFactorId(verified.id);
      setMode(currentLevel === "aal2" ? "manage" : "verify");
      return;
    }

    setMode("enroll");
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void loadFactors();
    // El efecto solo debe ejecutar la comprobación inicial una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startEnroll() {
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const { data: factorsData } = await supabase.auth.mfa.listFactors();

      for (const factor of factorsData?.all ?? []) {
        if (factor.factor_type === "totp" && factor.status === "unverified") {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Caporales",
      });

      if (enrollError) throw enrollError;

      const totp = (
        data as { totp?: { qr_code: string; secret: string } } | null
      )?.totp;

      if (!data || !totp) {
        throw new Error("No se pudo generar el código QR.");
      }

      setFactorId(data.id);
      setQr(totp.qr_code);
      setSecret(totp.secret);
      setCode("");
      setMode("enroll");
    } catch (enrollError) {
      setError(
        enrollError instanceof Error
          ? enrollError.message
          : "No se pudo iniciar el enrolamiento.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    if (!factorId) return;

    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const challenge = await supabase.auth.mfa.challenge({ factorId });
      if (challenge.error) throw challenge.error;

      const result = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.data.id,
        code: code.trim(),
      });

      if (result.error) throw result.error;

      await supabase.auth.refreshSession();

      if (mode === "enroll") {
        const { error: auditError } = await supabase.rpc(
          "register_mfa_enrollment",
          { p_factor_id: factorId },
        );
        if (auditError) {
          console.error("No se pudo registrar la auditoría de MFA", auditError);
        }
      }

      router.push(next);
      router.refresh();
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : "El código no es válido.",
      );
      setLoading(false);
    }
  }

  async function unenroll(id: string) {
    const confirmed = window.confirm(
      "¿Desactivar este factor? Si es el único, perderás el acceso administrativo hasta que actives otro.",
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    setLoading(true);

    const { error: unenrollError } = await supabase.auth.mfa.unenroll({
      factorId: id,
    });

    if (unenrollError) {
      setError(unenrollError.message);
      setLoading(false);
      return;
    }

    await supabase.auth.refreshSession();
    setNotice("Factor desactivado.");
    setLoading(false);
    await loadFactors();
  }

  if (mode === "loading") {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted">
          Comprobando tu segundo factor…
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm text-success-foreground">
          {notice}
        </p>
      )}

      {mode === "verify" && (
        <Card>
          <CardHeader>
            <CardTitle>Verifica tu segundo factor</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-6 text-muted">
              Ingresa el código de 6 dígitos de tu aplicación de autenticación
              para {email}.
            </p>
            <div>
              <Label htmlFor="mfa-code">Código</Label>
              <Input
                id="mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
            <Button
              onClick={verify}
              disabled={loading || code.trim().length < 6}
            >
              {loading ? "Verificando…" : "Verificar y continuar"}
            </Button>
          </CardContent>
        </Card>
      )}

      {mode === "enroll" && (
        <Card>
          <CardHeader>
            <CardTitle>Activar verificación en dos pasos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!qr ? (
              <>
                <p className="text-sm leading-6 text-muted">
                  Usa Google Authenticator, Authy, 1Password o una aplicación
                  similar. Te mostraremos un código QR y el secreto para
                  configurarla.
                </p>
                {isSuperuser && (
                  <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-foreground">
                    Es obligatorio para cuentas administrativas. Sin el segundo
                    factor no podrás usar las funciones de superusuario.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button onClick={startEnroll} disabled={loading}>
                    {loading ? "Generando…" : "Generar código QR"}
                  </Button>
                  {!isSuperuser && (
                    <LinkButton href={next} variant="outline">
                      Volver al panel
                    </LinkButton>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-white p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qr}
                    alt="Código QR para configurar la aplicación de autenticación"
                    className="mx-auto h-56 w-56"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Si no puedes escanear el QR
                  </p>
                  <code className="mt-2 block break-all rounded-xl border border-border bg-background px-3 py-2 text-xs">
                    {secret}
                  </code>
                </div>
                <div>
                  <Label htmlFor="enroll-code">Código de 6 dígitos</Label>
                  <Input
                    id="enroll-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={verify}
                    disabled={loading || code.trim().length < 6}
                  >
                    {loading ? "Activando…" : "Activar segundo factor"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQr("");
                      setSecret("");
                      setCode("");
                      void startEnroll();
                    }}
                    disabled={loading}
                  >
                    Regenerar QR
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {mode === "manage" && (
        <Card>
          <CardHeader>
            <CardTitle>Segundo factor activo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {factors.map((factor) => (
                <div
                  key={factor.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {factor.friendly_name || "Aplicación autenticadora"}
                    </p>
                    <p className="text-xs text-muted">
                      Activado {formatDateTime(factor.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="success">Verificado</Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => unenroll(factor.id)}
                      disabled={loading}
                    >
                      Desactivar
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={startEnroll}
                disabled={loading}
              >
                Agregar factor de respaldo
              </Button>
              <LinkButton href={next}>Volver al panel</LinkButton>
            </div>

            <p className="text-xs leading-5 text-muted">
              Supabase no entrega códigos de recuperación. Registra un factor de
              respaldo en otro dispositivo o guarda el secreto en un lugar
              seguro. Si pierdes todos los factores, un administrador puede
              eliminarlos desde el dashboard de Supabase.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
