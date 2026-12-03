import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Ingresar",
  description: "Ingresa a tu cuenta de Caporales.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;

  const initialError =
    params.error === "auth"
      ? "No pudimos completar el ingreso. Intenta nuevamente."
      : params.error === "confirm"
        ? "El enlace de confirmación no es válido o expiró."
        : null;

  return (
    <LoginForm
      initialError={initialError}
      next={params.next?.startsWith("/") ? params.next : "/panel"}
    />
  );
}
