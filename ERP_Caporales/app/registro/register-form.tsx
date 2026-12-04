"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function RegisterForm() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountKind, setAccountKind] = useState<"cliente" | "propietario">(
    "cliente",
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          account_type: accountKind,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/panel`,
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (!data.session) {
      setMessage(
        "Te enviamos un correo para confirmar tu cuenta. Después podrás completar tus datos y esperar la validación del superusuario.",
      );
      setLoading(false);
      return;
    }

    router.push("/panel");
    router.refresh();
  }

  async function handleGoogle() {
    setError(null);
    setGoogleLoading(true);

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/panel`,
      },
    });

    if (oauthError) {
      setError(oauthError.message);
      setGoogleLoading(false);
    }
  }

  return (
    <div className="container-page grid min-h-[calc(100vh-5rem)] items-center gap-12 py-16 lg:grid-cols-2">
      <div className="hidden lg:block">
        <Badge tone="gold">Únete a Caporales</Badge>
        <h1 className="mt-6 font-display text-5xl font-semibold leading-tight tracking-tight text-balance">
          Un traje para cada entrada.
        </h1>
        <p className="mt-5 max-w-md text-lg leading-8 text-muted">
          Crea tu cuenta para arrendar, comprar o publicar tus trajes. Después
          de registrarte completarás tus datos y el superusuario validará tu
          cuenta.
        </p>
        <div className="mt-10 space-y-4 border-l-2 border-accent/40 pl-6 text-sm text-muted">
          <p>1. Crea tu cuenta con correo o Google.</p>
          <p>2. Completa tus datos personales y adjunta tu carnet.</p>
          <p>3. Espera la validación del superusuario.</p>
          <p>4. Reserva, arrienda, compra o publica tus trajes.</p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md rounded-xl2 border border-border bg-surface p-8 shadow-soft">
        <div className="lg:hidden">
          <Badge tone="gold">Únete a Caporales</Badge>
        </div>
        <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">
          Crear cuenta
        </h2>
        <p className="mt-2 text-sm text-muted">
          Tu cuenta quedará en revisión hasta que validemos tus datos.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="firstName">Nombre</Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                placeholder="Ana"
              />
            </div>
            <div>
              <Label htmlFor="lastName">Apellidos</Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                required
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                placeholder="Quispe"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="tu@correo.cl"
            />
          </div>
          <div>
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium">Tipo de cuenta</p>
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

          {error && (
            <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
          {message && (
            <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success-foreground">
              {message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creando cuenta…" : "Crear cuenta"}
          </Button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
            o
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleGoogle}
          disabled={googleLoading}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z"
            />
          </svg>
          {googleLoading ? "Conectando…" : "Continuar con Google"}
        </Button>

        <p className="mt-6 text-center text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-primary">
            Ingresar
          </Link>
        </p>
      </div>
    </div>
  );
}
