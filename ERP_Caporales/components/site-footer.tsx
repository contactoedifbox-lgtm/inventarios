import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface print:hidden">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
            Un espacio para encontrar trajes de caporales, coordinar con sus
            propietarios y mantener el inventario y las reservas en orden.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-foreground">Explorar</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link href="/eventos" className="hover:text-foreground">
                Eventos
              </Link>
            </li>
            <li>
              <Link href="/arriendo" className="hover:text-foreground">
                Arriendo
              </Link>
            </li>
            <li>
              <Link href="/venta" className="hover:text-foreground">
                Venta
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-foreground">Cuenta</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link href="/login" className="hover:text-foreground">
                Ingresar
              </Link>
            </li>
            <li>
              <Link href="/registro" className="hover:text-foreground">
                Crear cuenta
              </Link>
            </li>
            <li>
              <Link href="/panel" className="hover:text-foreground">
                Mi panel
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Caporales. Hecho en Chile.</p>
          <div className="flex gap-4">
            <Link href="/legal/terminos" className="hover:text-foreground">
              Términos
            </Link>
            <Link href="/legal/privacidad" className="hover:text-foreground">
              Privacidad
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
