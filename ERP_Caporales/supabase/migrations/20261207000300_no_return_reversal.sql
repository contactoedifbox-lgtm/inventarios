-- Reversión de la sanción por no devolución por parte de un superusuario.

alter table public.transactions
  add column if not exists penalty_reversed_at timestamptz,
  add column if not exists penalty_reversed_by uuid references public.profiles (id) on delete set null,
  add column if not exists penalty_reversal_reason text;

-- La sanción automática no debe aplicarse si ya fue revertida.
create or replace function public.apply_no_return_penalty(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_other public.transactions%rowtype;
begin
  if auth.uid() is not null and not public.is_superuser() then
    raise exception 'Solo un superusuario o el sistema puede aplicar la sanción';
  end if;

  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.status <> 'no_devuelto' then
    return;
  end if;

  if v_transaction.penalty_applied_at is not null then
    return;
  end if;

  if v_transaction.penalty_reversed_at is not null then
    return;
  end if;

  if v_transaction.no_return_reported_at is null
    or v_transaction.no_return_reported_at > now() - interval '72 hours' then
    return;
  end if;

  update public.profiles
  set status = 'bloqueado',
      blocked_at = coalesce(blocked_at, now()),
      block_reason = coalesce(block_reason, 'No devolución de traje')
  where id = v_transaction.client_id;

  if not exists (
    select 1 from public.commission_debts
    where transaction_id = p_transaction_id and kind in ('arriendo', 'venta')
  ) then
    perform public.add_commission_debt(
      v_transaction.owner_id,
      p_transaction_id,
      'cancelacion'::public.commission_kind,
      1000
    );
  end if;

  update public.transactions
  set penalty_applied_at = now()
  where id = p_transaction_id;

  for v_other in
    select * from public.transactions
    where client_id = v_transaction.client_id
      and id <> p_transaction_id
      and status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
  loop
    update public.transactions
    set status = 'cancelada',
        cancelled_at = now(),
        cancelled_by = auth.uid(),
        cancellation_reason = 'Pérdida de abonos por no devolución'
    where id = v_other.id;

    update public.transaction_payments
    set status = 'rechazado'
    where transaction_id = v_other.id
      and status in ('pendiente', 'en_revision');

    perform public.release_costume(v_other.costume_id);

    if v_other.status in ('reservada', 'arrendada', 'entregada')
      and not exists (
        select 1 from public.commission_debts
        where transaction_id = v_other.id and kind in ('arriendo', 'venta')
      ) then
      perform public.add_commission_debt(
        v_other.owner_id,
        v_other.id,
        'cancelacion'::public.commission_kind,
        1000
      );
    end if;

    insert into public.notifications (profile_id, type, payload)
    values
      (v_other.client_id, 'transaccion_cancelada', jsonb_build_object('transaction_id', v_other.id, 'reason', 'Pérdida de abonos por no devolución')),
      (v_other.owner_id, 'transaccion_cancelada', jsonb_build_object('transaction_id', v_other.id, 'reason', 'Pérdida de abonos por no devolución'));
  end loop;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'sancion_no_devolucion',
    jsonb_build_object('transaction_id', p_transaction_id)
  );

  perform public.log_admin_action(
    'aplicar_sancion_no_devolucion',
    'transaction',
    p_transaction_id::text,
    jsonb_build_object('penalty_applied_at', null),
    jsonb_build_object('penalty_applied_at', now()),
    'Sanción automática a las 72 horas'
  );
end;
$$;

create or replace function public.apply_no_return_penalties()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  for v_transaction in
    select * from public.transactions
    where status = 'no_devuelto'
      and penalty_applied_at is null
      and penalty_reversed_at is null
      and no_return_reported_at is not null
      and no_return_reported_at <= now() - interval '72 hours'
  loop
    perform public.apply_no_return_penalty(v_transaction.id);
  end loop;
end;
$$;

-- Una sanción revertida no debe impedir el desbloqueo al confirmar la
-- devolución de otro arriendo.
create or replace function public.confirm_return(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_new_client_status public.account_status;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() then
    raise exception 'Solo el propietario puede confirmar la devolución';
  end if;

  if v_transaction.kind <> 'arriendo' then
    raise exception 'La venta no tiene devolución';
  end if;

  if v_transaction.status not in ('arrendada', 'entregada', 'no_devuelto') then
    raise exception 'La transacción no se puede completar';
  end if;

  update public.transactions
  set status = 'completada',
      returned_at = now(),
      completed_at = now()
  where id = p_transaction_id;

  perform public.release_costume(v_transaction.costume_id);

  if exists (
    select 1 from public.profiles
    where id = v_transaction.client_id and status = 'bloqueado'
  ) and not exists (
    select 1 from public.transactions
    where client_id = v_transaction.client_id
      and status = 'no_devuelto'
      and penalty_reversed_at is null
      and id <> p_transaction_id
  ) then
    v_new_client_status := case
      when exists (
        select 1 from public.identity_documents
        where profile_id = v_transaction.client_id and status = 'aprobado'
      ) then 'validado'::public.account_status
      else 'pendiente'::public.account_status
    end;

    update public.profiles
    set status = v_new_client_status,
        blocked_at = null,
        block_reason = null,
        unblocked_at = now()
    where id = v_transaction.client_id;
  end if;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'transaccion_completada',
    jsonb_build_object('transaction_id', p_transaction_id)
  );
end;
$$;

create or replace function public.reverse_no_return_penalty(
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
  v_client public.profiles%rowtype;
  v_other_sanctions integer;
  v_new_status public.account_status;
  v_reason text := nullif(trim(p_reason), '');
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede revertir la sanción';
  end if;

  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.kind <> 'arriendo' then
    raise exception 'Solo los arriendos tienen sanción por no devolución';
  end if;

  if v_transaction.no_return_reported_at is null then
    raise exception 'No hay una no devolución reportada';
  end if;

  if v_transaction.penalty_reversed_at is not null then
    raise exception 'La sanción ya fue revertida';
  end if;

  if v_reason is null then
    raise exception 'Debes indicar el motivo de la reversión';
  end if;

  update public.transactions
  set penalty_reversed_at = now(),
      penalty_reversed_by = auth.uid(),
      penalty_reversal_reason = v_reason
  where id = p_transaction_id;

  select * into v_client from public.profiles where id = v_transaction.client_id;

  select count(*) into v_other_sanctions
  from public.transactions
  where client_id = v_transaction.client_id
    and id <> p_transaction_id
    and status = 'no_devuelto'
    and no_return_reported_at is not null
    and penalty_reversed_at is null;

  if v_other_sanctions = 0 and v_client.status = 'bloqueado' then
    v_new_status := case
      when exists (
        select 1 from public.identity_documents
        where profile_id = v_transaction.client_id and status = 'aprobado'
      ) then 'validado'::public.account_status
      else 'pendiente'::public.account_status
    end;

    update public.profiles
    set status = v_new_status,
        blocked_at = null,
        block_reason = null,
        unblocked_at = now()
    where id = v_transaction.client_id;
  end if;

  insert into public.notifications (profile_id, type, payload)
  values
    (
      v_transaction.client_id,
      'sancion_revertida',
      jsonb_build_object('transaction_id', p_transaction_id, 'reason', v_reason)
    ),
    (
      v_transaction.owner_id,
      'sancion_revertida',
      jsonb_build_object('transaction_id', p_transaction_id, 'reason', v_reason)
    );

  perform public.log_admin_action(
    'revertir_sancion_no_devolucion',
    'transaction',
    p_transaction_id::text,
    jsonb_build_object(
      'penalty_applied_at', v_transaction.penalty_applied_at,
      'penalty_reversed_at', null,
      'client_status', v_client.status
    ),
    jsonb_build_object(
      'penalty_reversed_at', now(),
      'penalty_reversal_reason', v_reason,
      'client_status', case
        when v_other_sanctions = 0 and v_client.status = 'bloqueado' then v_new_status
        else v_client.status
      end
    ),
    v_reason
  );
end;
$$;

revoke all on function public.reverse_no_return_penalty(uuid, text) from public;
revoke all on function public.reverse_no_return_penalty(uuid, text) from anon;
grant execute on function public.reverse_no_return_penalty(uuid, text) to authenticated;
