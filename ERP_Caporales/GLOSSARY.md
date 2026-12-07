# ERP Caporales

Marketplace de arriendo y venta de trajes de caporales. Conecta propietarios que publican trajes con clientes que los reservan, arriendan o compran; un superusuario administra la plataforma y valida a las partes.

## Language

### Personas y roles

**Cliente**:
Usuario validado que reserva, arrienda o compra **Trajes**.
_Avoid_: Usuario, comprador, arrendatario

**Propietario**:
Usuario validado que publica **Trajes** para arriendo o venta y hereda las capacidades de **Cliente**.
_Avoid_: Dueño, arrendador, vendedor

**Superusuario**:
Usuario con permisos administrativos para validar cuentas, aprobar o rechazar **Eventos**, intervenir **Transacciones** y gestionar el catálogo. Puede publicar **Trajes** como **Propietario** y está exento de **Comisión**.
_Avoid_: Administrador, admin

**Superusuario maestro**:
**Superusuario** único que además puede crear **Superusuarios** y cambiar roles.
_Avoid_: Super admin, root

**Validación de cuenta**:
Aprobación de una cuenta por un **Superusuario**; sin ella el usuario no puede reservar, arrendar, comprar ni publicar.
_Avoid_: Verificación, aprobación

### Catálogo

**Traje**:
Publicación independiente de un conjunto físico de vestuario de caporal, con **Categoría de traje**, **Talla de traje**, **Talla de calzado**, **Agrupación**, año, accesorios, eventos y precios propios. Cada traje se edita, se reserva y se vende por separado.
_Avoid_: Producto, artículo, prenda, unidad, stock, lote

**Categoría de traje**:
Macho, machona o warmi.
_Avoid_: Tipo, género

**Talla de traje**:
S, S-M, M, M-L, L, L-XL o XL.
_Avoid_: Talla de conjunto

**Talla de calzado**:
Número de botas o tacos, de 35 a 46.
_Avoid_: Talla de bota, talla de taco

**Agrupación**:
Comparsa o fraternidad de danza a la que pertenece un **Traje**.
_Avoid_: Grupo, agrupación folclórica

**Cascabeles**:
Elemento sonoro que puede incluir un **Traje** de macho o machona.
_Avoid_: Sonajas

**Accesorios**:
Joyas, calzón y tulmas que puede incluir un **Traje** de warmi.
_Avoid_: Adornos

**Tildar**:
Seleccionar los **Eventos** o **Accesorios** que corresponden a un **Traje**.
_Avoid_: Ticket, marcar

**Catálogo público**:
Vitrina de **Trajes** en arriendo y venta visible sin sesión.
_Avoid_: Inventario público, escaparate

**Precio de arriendo**:
Monto en CLP fijado por el **Propietario** para arrendar un **Traje**.
_Avoid_: Tarifa

**Precio de venta**:
Monto en CLP fijado por el **Propietario** para vender un **Traje**.
_Avoid_: Valor

**Estado de arriendo**:
Situación de un **Traje** frente al arriendo: disponible, reservado, arrendado, no devuelto, bloqueado o archivado.
_Avoid_: Estado del traje

**Estado de venta**:
Situación de un **Traje** frente a la venta: no en venta, en venta, reservado para venta, vendido o archivado.
_Avoid_: Estado del traje

### Eventos y fechas

**Evento**:
Ocasión con nombre, lugar, rango de fechas y descripción para la que se arriendan **Trajes**; requiere aprobación de un **Superusuario**.
_Avoid_: Fiesta

**Solicitud de evento**:
Petición de un **Cliente** o **Propietario** para crear un **Evento**; un **Superusuario** la aprueba o rechaza con motivo.
_Avoid_: Propuesta, pedido de evento

**Entrega**:
Acto por el cual el **Propietario** entrega el **Traje** al **Cliente**.
_Avoid_: Despacho

**Devolución**:
Acto por el cual el **Cliente** devuelve el **Traje** y el **Propietario** lo confirma.
_Avoid_: Retorno

**Fecha de entrega**:
Fecha fijada por el **Propietario** para la **Entrega**.
_Avoid_: Fecha de despacho

**Fecha de devolución**:
Fecha ingresada por el **Cliente** para la **Devolución**.
_Avoid_: Fecha de retorno

**Reprogramación de evento**:
Cambio de fechas de un **Evento** por un **Superusuario**; los **Arriendos** asociados se desplazan por el mismo delta.
_Avoid_: Cambio de fecha, postergación

**Conflicto de fechas**:
Superposición que surge cuando un **Arriendo** desplazado choca con otro compromiso del mismo **Traje**; prevalece el **Arriendo** con fechas originales.
_Avoid_: Choque, cruce

**Arriendo modificado**:
**Arriendo** cuyas fechas cambiaron por una **Reprogramación de evento**; tiene menor prioridad que un **Arriendo** con fechas originales.
_Avoid_: Arriendo desplazado

### Transacciones y pagos

**Solicitud**:
Intención inicial de un **Cliente** de reservar, arrendar o comprar uno o más **Trajes**; cada traje genera su propia **Transacción**.
_Avoid_: Pedido, request

**Transacción**:
Registro de una **Reserva**, **Arriendo** o **Venta**, con su estado, pagos, fechas y partes.
_Avoid_: Orden, pedido

**Reserva**:
Modalidad de **Transacción** en la que el **Cliente** paga solo el **Abono** para bloquear un **Traje**; el saldo se paga después.
_Avoid_: Hold, bloqueo

**Arriendo**:
Modalidad de **Transacción** en la que el **Cliente** paga el total del **Precio de arriendo** para usar un **Traje** durante un **Evento**.
_Avoid_: Alquiler, renta

**Venta**:
Modalidad de **Transacción** en la que el **Cliente** paga el total del **Precio de venta** para quedarse con un **Traje**.
_Avoid_: Compra

**Abono**:
Pago parcial no reembolsable una vez que el **Propietario** confirma la **Reserva**, el **Arriendo** o la **Venta**, salvo en una **Cancelación sin retención**; se descuenta del total. Es de 10.000 CLP tanto en arriendo como en venta. También se pierde en una **Pérdida de abonos**.
_Avoid_: Depósito, seña, anticipo

**Comprobante**:
Imagen de la transferencia bancaria que el **Cliente** sube para acreditar un pago.
_Avoid_: Recibo, voucher

**Comisión**:
Monto que el **Propietario** adeuda a la plataforma cuando se paga la totalidad de un **Arriendo** o una **Venta**: 5.000 CLP fijos en arriendo y 5% del precio de venta con un mínimo de 5.000 CLP. No se descuenta del pago; se registra como **Deuda de comisión**. Los **Superusuarios** están exentos.
_Avoid_: Fee, cargo

**Deuda de comisión**:
Registro acumulado de **Comisiones** pendientes de pago por un **Propietario**. Mientras esté impaga, sus publicaciones quedan suspendidas; se liberan cuando un **Superusuario** la marca como pagada.
_Avoid_: Factura, cobro

**Suspensión de publicaciones**:
Estado de un **Propietario** con **Deuda de comisión** impaga: sus **Trajes** se ocultan del catálogo y no reciben nuevas solicitudes; las **Transacciones** aprobadas continúan hasta que la deuda se paga.
_Avoid_: Bloqueo, veto

**Cancelación con retención**:
Cancelación ordinaria después de que el **Propietario** confirma la **Reserva**, el **Arriendo** o la **Venta**; el **Propietario** retiene el **Abono** y la plataforma registra una **Comisión por cancelación**.
_Avoid_: Cancelación normal

**Cancelación sin retención**:
Cancelación que solo procede cuando un **Evento** modifica sus fechas; no hay penalización ni retención, el **Abono** se devuelve y la **Comisión** se anula.
_Avoid_: Cancelación gratuita

**Comisión por cancelación**:
**Comisión** de 1.000 CLP que la plataforma registra por cada transacción cuyo **Abono** se retiene en una **Cancelación con retención** o en una **Pérdida de abonos**, salvo que ya se haya devengado la **Comisión** por pago total.
_Avoid_: Multa, penalización

**Pérdida de abonos**:
Sanción que sufre el **Cliente** cuando un **Arriendo** pasa a **No devuelto** y no se resuelve dentro de las 72 horas; pierde todos sus **Abonos** vigentes de arriendos y ventas, y cada **Propietario** retiene el abono de su transacción.
_Avoid_: Confiscación, castigo

**No devuelto**:
Estado de un **Arriendo** en el que el **Cliente** no devolvió el **Traje** dentro de las 72 horas posteriores a la **Fecha de devolución**; el **Cliente** queda bloqueado para nuevas transacciones, pierde todos sus **Abonos** vigentes y el **Propietario** recibe un **Expediente**. Si la **Devolución** ocurre después, el **Cliente** se desbloquea pero mantiene la pérdida. Un **Superusuario** puede revertir la sanción con auditoría; la reversión desbloquea al **Cliente** pero no restaura los abonos ni las transacciones canceladas.
_Avoid_: No entregado, pérdida

**Apelación de no devolución**:
Solicitud del **Cliente** para que un **Superusuario** revise un reporte de **No devuelto**. Queda registrada con fecha y motivo, y notifica a los superusuarios; no suspende el plazo de 72 horas. Se resuelve con la reversión de la sanción o con su confirmación tácita.
_Avoid_: Reclamo, recurso

**Expediente**:
Documento que recibe el **Propietario** cuando un **Arriendo** pasa a **No devuelto**, con los datos de la transacción, la identidad del **Cliente** y los comprobantes, para iniciar acciones legales.
_Avoid_: Carpeta, informe

**Contrato**:
Documento PDF generado al crear una **Transacción** con los términos, fechas, **Traje**, partes y aceptación del **Cliente**.
_Avoid_: Acuerdo, comprobante

### Calificaciones

**Calificación**:
Evaluación numérica de 1 a 10 que **Cliente** y **Propietario** se hacen tras una **Transacción** completada.
_Avoid_: Puntuación, reseña

**Calificación al propietario**:
Limpieza del **Traje**, puntualidad de **Entrega**, velocidad de respuesta y estado de conservación, cada una de 1 a 10.
_Avoid_: Review del dueño

**Calificación al cliente**:
Cumplimiento de plazos de **Devolución** y estado del **Traje**, cada una de 1 a 10, más la marca de no devolución.
_Avoid_: Review del cliente
