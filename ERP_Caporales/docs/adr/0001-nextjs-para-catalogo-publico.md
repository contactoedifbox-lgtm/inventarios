# Next.js para el catálogo público con SEO

El catálogo de arriendo y venta es público y debe posicionarse en buscadores, mientras que la gestión de cuentas, reservas y transacciones vive detrás de autenticación. Usamos Next.js con App Router y renderizado en servidor para las páginas públicas, con Supabase como backend y RLS como fuente de verdad. Se descartó Vite SPA, que era más simple y consistente con el proyecto hermano, porque el SEO orgánico es un canal de adquisición prioritario; se descartó un backend propio porque Supabase cubre autenticación, datos, almacenamiento y RLS.

## Consequences

- El catálogo público se renderiza en el servidor y se revalida por tiempo o por evento; las páginas privadas usan cookies y `@supabase/ssr`.
- La seguridad no depende del framework: RLS y las RPC siguen siendo la única vía de escritura.
- El despliegue queda orientado a Vercel, salvo que se elija otro host compatible con Next.js.
