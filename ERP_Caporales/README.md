# ERP Caporales

Marketplace de arriendo y venta de trajes de caporales. Construido con Next.js, Supabase y RLS.

## Documentación de diseño

- `GLOSSARY.md`: vocabulario del dominio.
- `docs/modelo-de-datos.md`: entidades, estados y reglas.
- `docs/plan-implementacion.md`: fases 0 a 8.
- `docs/adr/`: decisiones de arquitectura.

## Requisitos

- Node.js 22 o superior.
- Una cuenta de Supabase con el proyecto `nskbsgwrugdupfcxpocy`.

## Configuración local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://nskbsgwrugdupfcxpocy.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

La clave publicable es segura para el navegador. La `service_role` no se usa en el cliente.

## Base de datos

Las migraciones viven en `supabase/migrations/` y ya están aplicadas al proyecto remoto:

1. Enums y tablas.
2. Funciones auxiliares y triggers.
3. RLS por defecto cerrado.
4. Configuración, buckets y políticas de Storage.

Para volver a aplicar en otro proyecto, usa la CLI de Supabase o el editor SQL en el mismo orden.

## Superusuario maestro

1. Crea una cuenta desde `/registro` o con Google.
2. Confirma el correo si corresponde.
3. Ejecuta en el SQL Editor:

```sql
select public.bootstrap_master('tu@correo.cl');
```

La función solo puede ejecutarse con el rol de servicio. Crea un único maestro; para transferirlo, primero degrada al maestro actual con una migración controlada.

## Google OAuth

El código ya envía a `/auth/callback`, pero el proveedor debe configurarse en Supabase:

1. Crea credenciales OAuth en Google Cloud Console.
2. En Supabase, Authentication → Providers → Google, pega Client ID y Secret.
3. Agrega como redirect autorizado `https://<proyecto>.supabase.co/auth/v1/callback`.
4. En Google, agrega el origen de la app y el redirect de Supabase.
5. Configura las plantillas de correo para que apunten a `/auth/confirm` si usas `token_hash`.

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run typecheck
```

## Pruebas

- `npm run typecheck` y `npm run build` validan tipos y compilación.
- RLS/RPC: ejecutar `supabase/tests/rls_rpc.sql` en el SQL Editor de Supabase. El script crea sus propios usuarios, trajes, eventos y transacciones, simula los roles cliente, propietario y superusuario, y termina en `ROLLBACK`: no deja datos ni funciones de prueba.
- Reasignación: ejecutar `supabase/tests/event_reassignment.sql` en el SQL Editor. Cubre conflicto con reemplazo, conflicto sin reemplazo y conflicto con fecha de venta; también termina en `ROLLBACK`.

## MFA para superusuarios

- TOTP está habilitado por defecto en Supabase; no requiere proveedor externo ni SMS.
- Al iniciar sesión, un superusuario sin factor o con sesión `aal1` es redirigido a `/mfa`.
- La base exige un factor TOTP verificado y el claim `aal2` en `is_superuser()` e `is_master()`; sin eso, las políticas y RPC administrativas quedan cerradas.
- Supabase no entrega códigos de recuperación. Registra un **factor de respaldo** desde `/mfa`. Si se pierden todos los factores, un administrador puede eliminarlos desde el dashboard de Supabase (Authentication → Users → factores del usuario).

## Estado

- Fases 0 a 7 implementadas como MVP: fundaciones, cuentas y KYC, eventos, trajes y catálogo, transacciones y comprobantes, comisiones, no devolución, calificaciones y notificaciones.
- Fase 8 parcial: CSP y cabeceras de seguridad, compresión de imágenes en el cliente, pruebas de RLS/RPC y documentos legales preliminares.
- Contrato de cada transacción y expediente de no devolución imprimibles desde el panel; el navegador permite guardarlos como PDF.
- Carrito multi-traje: agrupa varias solicitudes y las crea de forma atómica; cada traje mantiene su transacción independiente con su propietario.
- Apelación del cliente y reversión de la sanción por no devolución por superusuario, con motivo, auditoría, notificaciones y desbloqueo condicionado.
- Reasignación automática de arriendos a otro traje equivalente al reprogramar un evento; si no hay reemplazo, se cancela y se libera el traje.
- MFA TOTP obligatorio para superusuarios y maestro: sin factor verificado y sesión `aal2` no pueden operar. Los clientes pueden activarlo de forma opcional.
- Pendientes conocidos: invitación de superusuarios por correo (requiere configurar el correo en Supabase).
- Ver `docs/plan-implementacion.md` e issues del repositorio.
