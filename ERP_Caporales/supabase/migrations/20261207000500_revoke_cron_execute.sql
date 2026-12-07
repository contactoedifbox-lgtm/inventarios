-- Cerrar la ejecución de funciones de mantenimiento desde sesiones de usuario.
-- Los trabajos de pg_cron y los administradores del sistema las ejecutan con
-- service_role o como propietario de la base.

revoke execute on function public.expire_stale_transactions() from authenticated;
revoke execute on function public.apply_no_return_penalties() from authenticated;
revoke execute on function public.publish_due_ratings() from authenticated;
revoke execute on function public.apply_no_return_penalty(uuid) from authenticated;
