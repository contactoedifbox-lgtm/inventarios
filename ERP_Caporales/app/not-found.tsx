import { LinkButton } from "@/components/ui/link-button";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-display text-7xl font-semibold text-primary">404</p>
      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">
        No encontramos esta página.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted">
        Puede que el enlace haya cambiado o que la página todavía no exista.
        Vuelve al inicio o explora el catálogo.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <LinkButton href="/">Volver al inicio</LinkButton>
        <LinkButton href="/arriendo" variant="outline">
          Ver arriendo
        </LinkButton>
      </div>
    </div>
  );
}
