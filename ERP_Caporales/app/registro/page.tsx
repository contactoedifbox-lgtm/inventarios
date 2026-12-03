import type { Metadata } from "next";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Crea tu cuenta de cliente o propietario en Caporales.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
