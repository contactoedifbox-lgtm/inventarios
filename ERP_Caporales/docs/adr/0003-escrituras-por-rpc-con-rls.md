# Escrituras solo por RPC con RLS

Todas las tablas tienen RLS activo y denegación por defecto. Las escrituras y las transiciones de estado pasan por funciones RPC `security definer` con `search_path` fijo; el cliente nunca escribe tablas directamente ni usa `service_role`. La seguridad se apoya en RLS y en las reglas de transición del servidor, no en la interfaz. Se descartó el CRUD directo con RLS porque permitiría combinaciones de columnas y transiciones inválidas que RLS no puede expresar sin duplicar reglas.

## Consequences

- Cada flujo crítico tiene una función SQL versionada y auditable.
- Los errores de permisos se detectan en pruebas de RLS y RPC, no solo en la UI.
- El SQL es la fuente de verdad de las reglas de negocio, no el código del cliente.
