# Modelo de datos — ERP Caporales

Documento de diseño. La fuente de verdad serán las migraciones SQL y las funciones RPC; este documento explica las entidades y las reglas que las conectan.

## Principios

- PostgreSQL con RLS activo y denegación por defecto.
- Las escrituras pasan por funciones RPC `security definer`; el cliente no escribe tablas directamente.
- Montos en CLP enteros, sin decimales.
- Las transacciones guardan una copia de los datos comerciales que las originaron.
- Eventos, trajes y cuentas se archivan; no se eliminan.
- Toda acción administrativa y toda transición de estado quedan auditadas.

## Entidades

### `profiles`

Cuenta de una persona.

- `id` uuid, referencia a `auth.users`.
- `role`: `cliente`, `propietario` o `superusuario`.
- `is_master` boolean; índice único parcial para que exista un solo maestro.
- `status`: `pendiente`, `validado`, `rechazado`, `bloqueado`, `inactivo`.
- Datos personales: nombre, apellidos, RUT único normalizado, dirección, teléfono, correo.
- Validación: `validated_by`, `validated_at`, `rejection_reason`.
- Bloqueo: `blocked_at`, `block_reason`, `unblocked_at`.
- Consentimiento: `consent_at`, `terms_version`, `privacy_version`.
- `created_at`, `updated_at`.

Reglas: el rol, el estado y `is_master` solo cambian por RPC; el usuario edita sus datos personales, pero un cambio de RUT, carnet o datos bancarios obliga a revalidar.

### `identity_documents`

Carnet frente y trasera, en bucket privado.

- `id`, `profile_id`, `front_path`, `back_path`.
- `status`: `pendiente`, `aprobado`, `rechazado`.
- `reviewed_by`, `reviewed_at`, `rejection_reason`.

### `payout_accounts`

Datos bancarios del propietario, en bucket o tabla privada.

- `id`, `owner_id`, `bank_name`, `account_type`, `account_number`, `holder_name`, `holder_rut`.
- `updated_at`.

Los datos se copian a la transacción para que un cambio posterior no altere un pago ya acordado.

### `events`

- `id`, `name`, `place`, `start_date`, `end_date`, `description`.
- `status`: `pendiente`, `aprobado`, `rechazado`, `archivado`.
- `requested_by`, `approved_by`, `rejection_reason`.
- `created_at`, `updated_at`, `archived_at`.

Reglas: clientes y propietarios crean solicitudes pendientes; el superusuario aprueba, rechaza con motivo o crea un evento aprobado directamente. Solo los eventos aprobados, futuros o en curso, se pueden tildar en un traje. Las fechas solo cambian por RPC con motivo, vista de impacto y auditoría.

### `costumes`

Cada fila es una publicación independiente de un traje físico.

- `id`, `owner_id`.
- `category`: `macho`, `machona`, `warmi`.
- `suit_size`: `S`, `S-M`, `M`, `M-L`, `L`, `L-XL`, `XL`.
- `shoe_size`: entero de 35 a 46.
- `grouping`, `year`, `includes_bells`, `accessories` (joyas, calzón, tulmas).
- `description`, `condition`.
- `rental_price`, `sale_price`, `is_for_rent`, `is_for_sale`, `sale_delivery_date`.
- `rental_status`: `disponible`, `reservado`, `arrendado`, `no_devuelto`, `bloqueado`, `archivado`.
- `sale_status`: `no_en_venta`, `en_venta`, `reservado_venta`, `vendido`, `archivado`.
- `created_at`, `updated_at`, `archived_at`.

Reglas: cada traje se edita, se reserva y se vende por separado. El propietario solo modifica los suyos. Una publicación con transacción activa no se archiva ni se edita en los campos que invalidarían la transacción. Los cambios de precio solo afectan transacciones futuras.

### `costume_images`

- `id`, `costume_id`, `storage_path`, `position`, `alt_text`.
- Entre 3 y 6 imágenes por traje; JPEG, PNG o WebP; máximo 5 MB cada una.
- Bucket público para trajes activos; las imágenes se eliminan o despublican al archivar.

### `costume_events`

- `costume_id`, `event_id`, `created_at`; clave única compuesta.
- Solo eventos aprobados.
- El propietario puede habilitar eventos distintos por traje.

### `transactions`

- `id`, `kind`: `arriendo` o `venta`.
- `modality`: `reserva` o `total`.
- `client_id`, `owner_id`, `costume_id`, `event_id` (nulo en venta), `cart_group_id` (nulo si no viene de carrito).
- `status`: `solicitada`, `en_revision`, `reservada`, `arrendada`, `vendida`, `entregada`, `completada`, `rechazada`, `cancelada`, `expirada`, `no_devuelto`.
- `total_amount`, `abono_amount`, `balance_amount`.
- `delivery_date`, `return_date`, `original_delivery_date`, `original_return_date`, `modifications_count`.
- Copia comercial: categoría, tallas, agrupación, año, accesorios, precios, datos bancarios del propietario, identidad de contacto del cliente (nombre, RUT, correo y teléfono) y versión de términos. El contrato se arma desde esta copia.
- Expediente: el propietario accede a la identidad ampliada del cliente, sus documentos de identidad y los comprobantes mediante el RPC `get_no_return_dossier`.
- Fechas: `created_at`, `approved_at`, `delivered_at`, `returned_at`, `completed_at`, `cancelled_at`.
- Cierre: `rejection_reason`, `cancellation_reason`, `cancelled_by`, `expires_at`.
- No devolución: `no_return_reported_at`, `no_return_notified_at`, `penalty_applied_at`.

Reglas: la transacción se crea con el comprobante del primer pago y bloquea el traje; el propietario confirma o rechaza; el saldo vence antes de la entrega; la transacción expira a las 72 horas si el propietario no responde; solo el propietario marca entrega; la devolución se confirma para completar un arriendo; la venta se completa con la recepción del cliente.

### `transaction_payments`

- `id`, `transaction_id`, `kind`: `abono`, `saldo` o `pago_total`.
- `amount`, `abono_component` (10.000 cuando el pago es total), `proof_path`.
- `status`: `pendiente`, `en_revision`, `confirmado`, `rechazado`.
- `confirmed_by`, `confirmed_at`, `rejection_reason`, `created_at`.

El comprobante vive en bucket privado y solo lo ven las partes y los superusuarios.

### `commission_debts`

- `id`, `owner_id`, `transaction_id` (nulo en cancelaciones), `kind`: `arriendo`, `venta` o `cancelacion`.
- `amount`, `status`: `pendiente`, `pagada`, `anulada`, `acreditada`.
- `due_at`, `paid_at`, `marked_by`, `reference`, `notes`, `created_at`.

Reglas: 5.000 CLP por arriendo con pago total confirmado; 5% del precio de venta con mínimo 5.000; 1.000 por cada transacción cuyo abono se retiene en una cancelación o en una pérdida de abonos, salvo que ya se haya devengado la comisión por pago total. Superusuarios exentos. Una deuda impaga por más de 7 días suspende las publicaciones del propietario.

### `platform_settings`

- `key`, `value` jsonb, `updated_by`, `updated_at`.
- Valores iniciales: abono 10.000; comisión arriendo 5.000; comisión venta 5% con mínimo 5.000; comisión cancelación 1.000; expiración de solicitud 72 horas; gracia de no devolución 72 horas; gracia de comisión 7 días; publicación de calificaciones 14 días; mínimo 3 y máximo 6 fotos.

### `ratings`

- `id`, `transaction_id`, `rater_id`, `rated_profile_id`, `costume_id`, `direction`: `cliente_a_propietario` o `propietario_a_cliente`.
- `scores` jsonb:
  - Cliente a propietario: limpieza, puntualidad de entrega, velocidad de respuesta, estado de conservación.
  - Propietario a cliente: cumplimiento de plazos de devolución, estado del traje.
- `no_return` boolean.
- `created_at`, `published_at`.

Publicación ciega: ambas partes ven las calificaciones cuando ambas califican o a los 14 días, lo que ocurra primero. Sin comentario libre en v1.

### `admin_audit`

- `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `before` jsonb, `after` jsonb, `reason`, `created_at`.
- Append-only; sin `UPDATE` ni `DELETE`.

### `notifications`

- `id`, `profile_id`, `type`, `payload` jsonb, `read_at`, `created_at`.
- Notificaciones dentro de la app; el correo queda para verificación de cuenta y recuperación de contraseña.

## Estados

### Cuenta

`pendiente` → `validado` → `bloqueado` o `inactivo`; `pendiente` → `rechazado`.

### Evento

`pendiente` → `aprobado` o `rechazado`; `aprobado` → `archivado`.

### Traje

Dos dimensiones independientes:

- Arriendo: `disponible` → `reservado` → `arrendado` → `no_devuelto` → `disponible`; `bloqueado` y `archivado` como laterales.
- Venta: `no_en_venta` → `en_venta` → `reservado_venta` → `vendido`; `archivado` como lateral.

### Transacción

`solicitada` → `en_revision` → `reservada` → `arrendada` o `vendida` → `entregada` → `completada`.

Laterales: `rechazada`, `cancelada`, `expirada`, `no_devuelto`.

### Pago

`pendiente` → `en_revision` → `confirmado` o `rechazado`.

### Deuda de comisión

`pendiente` → `pagada`; `pendiente` → `anulada` o `acreditada`.

## Reglas clave

### Dinero

- Abono de 10.000 CLP en arriendo y en venta; se descuenta del total.
- El cliente paga directo al propietario y sube el comprobante; la app no mueve dinero.
- La comisión es una deuda del propietario con la plataforma.
- La suspensión por deuda oculta las publicaciones y bloquea nuevas solicitudes; las transacciones aprobadas continúan.

### No devolución

- El propietario marca `no_devuelto` inmediatamente después de la fecha pactada, con notas y evidencia.
- El cliente tiene 72 horas para devolver; si no lo hace, queda bloqueado, se cancelan sus solicitudes pendientes y pierde todos sus abonos vigentes de arriendos y ventas.
- Cada propietario retiene el abono de su transacción; el propietario del traje no devuelto recibe un expediente.
- El cliente puede apelar el reporte con un motivo; la apelación notifica a los superusuarios, queda auditada y no suspende el plazo de 72 horas.
- La sanción se aplica automáticamente a las 72 horas; un superusuario puede revertirla con motivo y auditoría. La reversión desbloquea al cliente, impide la sanción si aún no se aplicó y no restaura abonos ni transacciones canceladas.
- Si el cliente devuelve después, se desbloquea pero mantiene la pérdida.

### Reprogramación de evento

- El superusuario cambia las fechas con motivo, vista de impacto y auditoría.
- Los arriendos asociados se desplazan por el mismo delta; las partes pueden cancelar sin retención dentro de 72 horas.
- En conflictos, prevalece el arriendo con fechas originales; luego el de menos modificaciones; luego el aprobado primero. Antes de cancelar, se reasigna a otro traje del mismo propietario con la misma ficha, talla y accesorios, habilitado para el evento y libre en las fechas desplazadas. Solo se reasignan transacciones no entregadas. Si no hay reemplazo, se cancela, se libera el traje y se rechazan los pagos pendientes.
- Una venta prevalece sobre un arriendo desplazado que choque con su fecha de entrega.

### Ediciones

- Las ediciones de un traje solo afectan transacciones futuras.
- Las transacciones activas conservan una copia del precio, accesorios, fechas y eventos.
- Se bloquean ediciones que invaliden una transacción activa.

### Calificaciones

- Una evaluación por transacción completada y por cada parte.
- Dimensiones de 1 a 10.
- La marca de no devolución es booleana.
- Publicación ciega hasta que ambas partes califiquen o pasen 14 días.

## RLS y almacenamiento

- Lectura pública solo a través de vistas con columnas públicas de trajes activos y eventos aprobados.
- `profiles`, `identity_documents`, `payout_accounts`, `transactions`, `transaction_payments`, `commission_debts`, `ratings` y `admin_audit` cerrados a `anon`.
- Buckets: `costume-images` público; `identity-documents`, `payment-proofs` y `contracts` privados con URLs firmadas.
- Toda escritura pasa por RPC; las tablas base no otorgan `INSERT`, `UPDATE` ni `DELETE` directos al cliente.
- Las funciones de mantenimiento (expiración de transacciones, sanciones masivas y publicación de calificaciones) solo son ejecutables por `service_role`.
- `is_superuser()` e `is_master()` exigen un factor TOTP verificado y una sesión `aal2`; un superusuario sin MFA no accede a datos ni RPC administrativos.
- Las pruebas de RLS y RPC viven en `supabase/tests/rls_rpc.sql` y terminan en `ROLLBACK`.

## RPC principales

- Cuentas: crear perfil, validar, rechazar, cambiar rol, invitar superusuario, bloquear, desbloquear.
- Eventos: solicitar, aprobar, rechazar, reprogramar, archivar.
- Trajes: crear, editar, archivar, habilitar evento, fijar fecha de venta.
- Transacciones: crear, subir comprobante, confirmar pago, rechazar pago, aprobar, rechazar, marcar entrega, confirmar devolución, cancelar, calificar.
- Carrito: `create_transaction_group` crea varias transacciones bajo el mismo `cart_group_id` de forma atómica e idempotente; si un traje falla, no se crea ninguna.
- No devolución: reportar, aplicar sanción, revertir sanción, generar expediente.
- Comisiones: registrar, marcar pagada, anular, acreditar.
- Administración: auditar, suspender, reactivar.
