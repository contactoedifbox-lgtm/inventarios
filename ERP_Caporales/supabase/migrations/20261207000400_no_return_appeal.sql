-- Apelación del cliente a un reporte de no devolución.

alter table public.transactions
  add column if not exists appeal_requested_at timestamptz,
  add column if not exists appeal_reason text;

create or replace function public.request_no_return_appeal(
  p_transaction_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_reason text := nullif(trim(p_reason), '');
  v_superuser record;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.client_id <> auth.uid() then
    raise exception 'Solo el cliente puede apelar la sanción';
  end if;

  if v_transaction.kind <> 'arriendo' then
    raise exception 'Solo los arriendos tienen apelación por no devolución';
  end if;

  if v_transaction.no_return_reported_at is null then
    raise exception 'No hay una no devolución reportada';
  end if;

  if v_transaction.penalty_reversed_at is not null then
    raise exception 'La sanción ya fue revertida';
  end if;

  if v_transaction.appeal_requested_at is not null then
    raise exception 'La apelación ya fue enviada';
  end if;

  if v_reason is null then
    raise exception 'Debes indicar el motivo de la apelación';
  end if;

  if length(v_reason) > 1000 then
    raise exception 'El motivo de la apelación es demasiado largo';
  end if;

  update public.transactions
  set appeal_requested_at = now(),
      appeal_reason = v_reason
  where id = p_transaction_id;

  for v_superuser in
    select id from public.profiles where role = 'superusuario'
  loop
    insert into public.notifications (profile_id, type, payload)
    values (
      v_superuser.id,
      'apelacion_no_devolucion',
      jsonb_build_object(
        'transaction_id', p_transaction_id,
        'client_id', v_transaction.client_id,
        'reason', v_reason
      )
    );
  end loop;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'apelacion_registrada',
    jsonb_build_object('transaction_id', p_transaction_id, 'reason', v_reason)
  );

  perform public.log_admin_action(
    'solicitar_apelacion_no_devolucion',
    'transaction',
    p_transaction_id::text,
    jsonb_build_object('appeal_requested_at', null),
    jsonb_build_object('appeal_requested_at', now(), 'appeal_reason', v_reason),
    v_reason
  );
end;
$$;

revoke all on function public.request_no_return_appeal(uuid, text) from public;
revoke all on function public.request_no_return_appeal(uuid, text) from anon;
grant execute on function public.request_no_return_appeal(uuid, text) to authenticated;
