# Plan de implementación — ERP Caporales

Orden propuesto. Cada fase termina con pruebas de RLS y RPC de sus flujos críticos.

## Fase 0 — Fundaciones

- Next.js con App Router, TypeScript, Tailwind, `@supabase/ssr`, React Query y Zod.
- Supabase: migraciones, RLS, buckets, `platform_settings`, Auth con correo y Google.
- Entorno local, CI, lint, typecheck y pruebas.
- Criterio: esqueleto desplegable, login funcionando, rutas privadas protegidas, migraciones aplicadas.

## Fase 1 — Cuentas y validación

- Onboarding obligatorio con nombre, apellidos, RUT, dirección, teléfono y carnet frente/trasera.
- Datos bancarios para propietarios.
- Pantalla de cuenta pendiente, validación y rechazo con motivo.
- Pestaña Personal del superusuario, invitación de superusuarios, maestro único, MFA para administradores.
- Tipo de cuenta (cliente o propietario) elegido por el usuario al registrarse y editable en Mi perfil; el superusuario valida la identidad y conserva un ajuste administrativo excepcional.
- Criterio: registro con correo y Google, cuenta pendiente, validación, tipo de cuenta editable, revalidación al editar datos sensibles.

## Fase 2 — Eventos

- Solicitud de evento por clientes y propietarios.
- Aprobación, rechazo con motivo y creación directa por superusuario.
- Reprogramación con desplazamiento de arriendos, prioridad en conflictos, reasignación y auditoría.
- Criterio: evento solicitado, aprobado y editado; arriendos desplazados; conflictos resueltos según prioridad; notificaciones.

## Fase 3 — Trajes y catálogo

- Modal de creación múltiple: cada **+** es un traje independiente con todos sus datos, 3–6 fotos, precios, accesorios y eventos.
- Edición, archivo, fecha de venta y estados independientes de arriendo y venta.
- Catálogo público con filtros, búsqueda, orden, metadatos, JSON-LD, sitemap y páginas por traje.
- Criterio: alta y edición de trajes, imágenes, eventos tildados, catálogo público indexable, filtros en URL.

## Fase 4 — Transacciones y pagos

- Carrito con grupo de solicitud y transacciones independientes.
- Comprobantes en bucket privado, abono y saldo.
- Ciclo de estados, aprobación y rechazo del propietario, entrega y devolución.
- Contrato PDF con términos y aceptación.
- Criterio: reservar, arrendar y comprar; bloquear el traje; confirmar pagos; completar y cancelar; contrato generado.

## Fase 5 — Comisiones y suspensión

- Deuda de comisión, pago marcado por superusuario, anulación y acreditación.
- Suspensión a los 7 días de deuda impaga: ocultar publicaciones, bloquear nuevas solicitudes, mantener transacciones aprobadas.
- Criterio: deuda registrada, suspensión automática, liberación al pagar, auditoría.

## Fase 6 — No devolución

- Marcado inmediato, notificación, plazo de 72 horas, aplicación automática de la sanción.
- Pérdida de todos los abonos vigentes, cancelación de solicitudes pendientes, bloqueo del cliente y expediente PDF para el propietario.
- Apelación y reversión por superusuario con auditoría.
- Criterio: sanción aplicada a las 72 horas, abonos registrados como perdidos, expediente generado, reversión posible.

## Fase 7 — Calificaciones y notificaciones

- Calificaciones por transacción, dimensiones de 1 a 10, marca de no devolución y publicación ciega.
- Notificaciones dentro de la app para validación, pagos, devoluciones, expiración, comisión y sanción.
- Criterio: ambas partes califican, publicación a los 14 días, notificaciones leídas y no leídas.

## Fase 8 — Endurecimiento y lanzamiento

- Pruebas de RLS y RPC por rol, revisión de seguridad, CSP y cabeceras.
- Respaldos, monitoreo, límites de almacenamiento y compresión de imágenes.
- Política de privacidad, términos y consentimiento.
- Revisión de SEO, rendimiento y accesibilidad.
- Criterio: auditoría de seguridad sin hallazgos críticos, pruebas verdes, despliegue productivo.
