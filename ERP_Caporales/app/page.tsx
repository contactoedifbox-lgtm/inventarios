import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { formatCLP } from "@/lib/utils";

const categories = [
  {
    name: "Macho",
    description:
      "Traje con cascabeles, botas y la presencia que pide la entrada. Ideal para comparsas y presentaciones.",
    accent: "from-primary to-primary-dark",
  },
  {
    name: "Machona",
    description:
      "La fuerza de la machona con el mismo cuidado de una pieza de comparsa: cascabeles, botas y tallas a medida.",
    accent: "from-primary-dark to-primary",
  },
  {
    name: "Warmi",
    description:
      "Conjunto femenino con joyas, calzón y tulmas. La ficha indica qué accesorios incluye cada traje.",
    accent: "from-wine to-primary-dark",
  },
];

const steps = [
  {
    title: "Encuentra el traje",
    body: "Filtra por evento, categoría, talla de traje, talla de calzado y agrupación. Cada ficha muestra fotos, accesorios y precio.",
  },
  {
    title: "Reserva o arrienda",
    body: "Paga el abono de 10.000 CLP o el total, sube el comprobante y el propietario confirma la recepción.",
  },
  {
    title: "Coordina y devuelve",
    body: "Acuerdan entrega y devolución. La app registra las fechas, el contrato y las calificaciones de ambas partes.",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,var(--accent-soft),transparent_45%)]" />
        <div className="pointer-events-none absolute -right-24 top-24 h-72 w-72 animate-float-soft rounded-full border border-accent/20 bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-10 top-48 h-44 w-44 rounded-full border border-primary/15 bg-primary/5 blur-3xl" />

        <div className="container-page relative grid gap-12 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
          <div>
            <Badge tone="gold">Marketplace de trajes de caporales</Badge>
            <h1 className="mt-6 max-w-3xl font-display text-5xl font-semibold leading-[1.05] tracking-tight text-foreground text-balance sm:text-6xl">
              El traje que tu comparsa necesita, en un solo lugar.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
              Encuentra trajes de macho, machona y warmi para tus próximos
              eventos. Reserva con un abono, coordina con el propietario y
              mantén todo el arriendo en orden.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/arriendo" size="lg">
                Explorar arriendo
              </LinkButton>
              <LinkButton href="/venta" size="lg" variant="outline">
                Ver venta
              </LinkButton>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <span>✓ Fichas con fotos y accesorios</span>
              <span>✓ Reservas con comprobante</span>
              <span>✓ Calificaciones mutuas</span>
            </div>
          </div>

          <Card className="hero-card-3d glass relative overflow-hidden border-accent/20">
            <div className="absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-accent-soft" />
            <CardContent className="relative p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                    Evento destacado
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold">
                    Mil Tambores
                  </h2>
                  <p className="text-sm text-muted">Valparaíso · 2026</p>
                </div>
                <Badge tone="success">Abierto</Badge>
              </div>

              <div className="mt-6 grid gap-3">
                {[
                  ["Macho", "Talla L · Botas 42", "$30.000"],
                  ["Machona", "Talla M · Botas 39", "$32.000"],
                  ["Warmi", "Talla S-M · Tacos 37", "$35.000"],
                ].map(([category, detail, price]) => (
                  <div
                    key={category}
                    className="flex items-center justify-between rounded-xl border border-border bg-background/70 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{category}</p>
                      <p className="text-xs text-muted">{detail}</p>
                    </div>
                    <p className="text-sm font-semibold text-primary">{price}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-xl bg-primary px-4 py-3 text-primary-foreground">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/70">
                  Abono para reservar
                </p>
                <p className="mt-1 font-display text-2xl font-semibold">
                  {formatCLP(10_000)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y border-border bg-surface/60">
        <div className="container-page grid gap-8 py-10 sm:grid-cols-3">
          {[
            ["Trajes por evento", "Cada ficha indica para qué eventos está disponible."],
            ["Tallas reales", "Talla de traje y talla de calzado separadas."],
            ["Acuerdos claros", "Contrato, comprobante y fechas registradas."],
          ].map(([title, body]) => (
            <div key={title}>
              <p className="font-display text-lg font-semibold">{title}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Categorías
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-balance">
            Cada conjunto tiene su propia presencia.
          </h2>
          <p className="mt-4 text-muted">
            Macho, machona y warmi se publican por separado, con sus tallas,
            accesorios y precios. Así cada traje muestra exactamente lo que
            incluye.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {categories.map((category) => (
            <Card
              key={category.name}
              className="group overflow-hidden transition-transform duration-300 ease-smooth hover:-translate-y-1"
            >
              <div
                className={`relative h-36 bg-gradient-to-br ${category.accent} p-6 text-white`}
              >
                <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_20%_20%,white_1px,transparent_1px)] [background-size:18px_18px]" />
                <p className="relative font-display text-2xl font-semibold">
                  {category.name}
                </p>
                <p className="relative mt-1 text-sm text-white/75">
                  Ficha independiente
                </p>
              </div>
              <CardContent className="p-6">
                <p className="text-sm leading-6 text-muted">
                  {category.description}
                </p>
                <Link
                  href="/arriendo"
                  className="mt-5 inline-flex text-sm font-semibold text-primary hover:text-primary-dark"
                >
                  Ver trajes de {category.name.toLowerCase()} →
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="container-page py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Cómo funciona
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-balance">
              De la búsqueda a la devolución, sin perder el hilo.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="rounded-xl2 border border-border p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft font-display text-lg font-semibold text-primary">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-20">
        <div className="grid gap-8 rounded-xl2 border border-border bg-surface p-8 shadow-soft lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:p-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Para propietarios
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Publica tus trajes y decide cuándo están disponibles.
            </h2>
            <p className="mt-4 max-w-2xl text-muted">
              Crea una ficha por traje, con sus fotos, tallas, accesorios y
              eventos. Recibe solicitudes con comprobante, confirma los pagos y
              lleva el historial de cada arriendo.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <LinkButton href="/registro">Crear cuenta de propietario</LinkButton>
            <LinkButton href="/login" variant="outline">
              Ya tengo cuenta
            </LinkButton>
          </div>
        </div>
      </section>

      <section className="container-page pb-24">
        <div className="cta-surface rounded-xl2 px-8 py-12 text-primary-foreground sm:px-12">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                ¿Tienes un evento en camino?
              </h2>
              <p className="mt-3 text-white/75">
                Revisa el catálogo, elige tu traje y coordina directo con quien
                lo arrienda.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <LinkButton
                href="/arriendo"
                variant="secondary"
                className="bg-surface text-primary hover:bg-surface/90"
              >
                Ver catálogo
              </LinkButton>
              <LinkButton
                href="/eventos"
                variant="ghost"
                className="text-white hover:bg-surface/10"
              >
                Ver eventos
              </LinkButton>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
