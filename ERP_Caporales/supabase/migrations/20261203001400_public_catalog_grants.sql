-- La vista pública de trajes usa esta función para ocultar propietarios suspendidos.
grant execute on function public.is_owner_suspended(uuid) to anon;
grant execute on function public.is_owner_suspended(uuid) to authenticated;
