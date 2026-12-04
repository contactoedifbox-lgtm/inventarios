-- Fase 4: transacciones, comprobantes, aprobación y ciclo de estados.

create or replace function public.can_manage_payment_proof(p_transaction_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.transactions
    where id = p_transaction_id
      and client_id = auth.uid()
      and status in ('solicitada', 'en_revision', 'reservada')
  );
$$;

create or replace function public.add_commission_debt(
  p_owner_id uuid,
  p_transaction_id uuid,
  p_kind public.commission_kind,
  p_amount integer
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_amount is null or p_amount <= 0 then
    return;
  end if;

  if not exists (
    select 1 from public.commission_debts
    where transaction_id = p_transaction_id and kind = p_kind
  ) then
    insert into public.commission_debts (owner_id, transaction_id, kind, amount)
    values (p_owner_id, p_transaction_id, p_kind, p_amount);
  end if;
end;
$$;

create or replace function public.release_costume(p_costume_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.transactions
    where costume_id = p_costume_id
      and status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada', 'no_devuelto')
  ) then
    return;
  end if;

  update public.costumes
  set rental_status = case
        when is_for_rent and rental_status <> 'archivado' then 'disponible'::public.rental_status
        else rental_status
      end,
      sale_status = case
        when is_for_sale and sale_status <> 'vendido' and sale_status <> 'archivado' then 'en_venta'::public.sale_status
        else sale_status
      end
  where id = p_costume_id;
end;
$$;

create or replace function public.create_transaction(
  p_costume_id uuid,
  p_kind public.transaction_kind,
  p_modality public.transaction_modality,
  p_event_id uuid default null,
  p_delivery_date date default null,
  p_return_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_client_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_costume public.costumes%rowtype;
  v_event public.events%rowtype;
  v_transaction_id uuid;
  v_total integer;
  v_abono integer := 10000;
  v_balance integer;
  v_payment_kind public.payment_kind;
  v_payment_amount integer;
  v_snapshot jsonb;
begin
  if v_client_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_profile from public.profiles where id = v_client_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_profile.status <> 'validado' then
    raise exception 'Tu cuenta debe estar validada';
  end if;

  select * into v_costume from public.costumes where id = p_costume_id;
  if not found then
    raise exception 'No existe el traje';
  end if;

  if v_costume.archived_at is not null then
    raise exception 'El traje está archivado';
  end if;

  if v_costume.owner_id = v_client_id then
    raise exception 'No puedes arrendar o comprar tu propio traje';
  end if;

  if public.is_owner_suspended(v_costume.owner_id) then
    raise exception 'El propietario está suspendido por comisión';
  end if;

  if p_kind = 'arriendo' then
    if not v_costume.is_for_rent then
      raise exception 'El traje no está disponible para arriendo';
    end if;
    if p_event_id is null then
      raise exception 'Debes elegir un evento';
    end if;
    select * into v_event from public.events where id = p_event_id;
    if not found or v_event.status <> 'aprobado' or v_event.archived_at is not null then
      raise exception 'El evento no está aprobado';
    end if;
    if not exists (
      select 1 from public.costume_events
      where costume_id = p_costume_id and event_id = p_event_id
    ) then
      raise exception 'El traje no está habilitado para ese evento';
    end if;
    if p_delivery_date is null or p_return_date is null or p_return_date < p_delivery_date then
      raise exception 'Las fechas de entrega y devolución no son válidas';
    end if;
    if p_delivery_date > v_event.start_date or p_return_date < v_event.end_date then
      raise exception 'Las fechas deben cubrir el evento';
    end if;
    if v_costume.rental_status in ('no_devuelto', 'bloqueado', 'archivado') then
      raise exception 'El traje no está disponible';
    end if;
    if exists (
      select 1 from public.transactions
      where costume_id = p_costume_id
        and kind = 'arriendo'
        and status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada', 'no_devuelto')
        and delivery_date <= p_return_date
        and p_delivery_date <= return_date
    ) then
      raise exception 'El traje ya tiene un compromiso en esas fechas';
    end if;
    if v_costume.sale_delivery_date is not null and v_costume.sale_delivery_date < p_return_date then
      raise exception 'El traje está comprometido para venta antes de la devolución';
    end if;
    v_total := v_costume.rental_price;
  else
    if not v_costume.is_for_sale or v_costume.sale_status <> 'en_venta' then
      raise exception 'El traje no está disponible para venta';
    end if;
    if p_event_id is not null then
      raise exception 'La venta no se asocia a un evento';
    end if;
    if exists (
      select 1 from public.transactions
      where costume_id = p_costume_id
        and kind = 'venta'
        and status in ('solicitada', 'en_revision', 'reservada', 'entregada', 'completada')
    ) then
      raise exception 'El traje ya tiene una venta en curso';
    end if;
    p_delivery_date := v_costume.sale_delivery_date;
    p_return_date := null;
    v_total := coalesce(v_costume.sale_price, 0);
  end if;

  if v_total < v_abono then
    raise exception 'El precio debe ser de al menos 10.000 CLP';
  end if;

  v_balance := case when p_modality = 'reserva' then v_total - v_abono else 0 end;
  v_payment_kind := case when p_modality = 'reserva' then 'abono'::public.payment_kind else 'pago_total'::public.payment_kind end;
  v_payment_amount := case when p_modality = 'reserva' then v_abono else v_total end;

  v_snapshot := jsonb_build_object(
    'costume', jsonb_build_object(
      'category', v_costume.category,
      'suit_size', v_costume.suit_size,
      'shoe_size', v_costume.shoe_size,
      'grouping', v_costume.grouping,
      'year', v_costume.year,
      'includes_bells', v_costume.includes_bells,
      'accessories', v_costume.accessories
    ),
    'rental_price', v_costume.rental_price,
    'sale_price', v_costume.sale_price,
    'event', case
      when p_event_id is not null then (
        select jsonb_build_object('id', id, 'name', name, 'place', place, 'start_date', start_date, 'end_date', end_date)
        from public.events where id = p_event_id
      )
      else null
    end,
    'payout', (
      select jsonb_build_object(
        'bank_name', bank_name,
        'account_type', account_type,
        'account_number', account_number,
        'holder_name', holder_name,
        'holder_rut', holder_rut
      )
      from public.payout_accounts where owner_id = v_costume.owner_id
    ),
    'terms_version', '2026-12-03-v1'
  );

  insert into public.transactions (
    kind, modality, client_id, owner_id, costume_id, event_id,
    status, total_amount, abono_amount, balance_amount,
    delivery_date, return_date, original_delivery_date, original_return_date,
    snapshot, expires_at
  ) values (
    p_kind, p_modality, v_client_id, v_costume.owner_id, p_costume_id, p_event_id,
    'solicitada', v_total, v_abono, v_balance,
    p_delivery_date, p_return_date, p_delivery_date, p_return_date,
    v_snapshot, now() + interval '72 hours'
  )
  returning id into v_transaction_id;

  insert into public.transaction_payments (
    transaction_id, kind, amount, abono_component, proof_path, status
  ) values (
    v_transaction_id, v_payment_kind, v_payment_amount, v_abono, '', 'pendiente'
  );

  if p_kind = 'arriendo' then
    update public.costumes set rental_status = 'reservado' where id = p_costume_id;
  else
    update public.costumes set sale_status = 'reservado_venta' where id = p_costume_id;
  end if;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_costume.owner_id,
    'solicitud_recibida',
    jsonb_build_object('transaction_id', v_transaction_id, 'costume_id', p_costume_id, 'kind', p_kind)
  );

  return v_transaction_id;
end;
$$;

create or replace function public.attach_payment_proof(
  p_transaction_id uuid,
  p_proof_path text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.client_id <> auth.uid() then
    raise exception 'Solo el cliente puede subir el comprobante';
  end if;

  if v_transaction.status <> 'solicitada' then
    raise exception 'La solicitud ya fue procesada';
  end if;

  if nullif(trim(p_proof_path), '') is null then
    raise exception 'El comprobante es obligatorio';
  end if;

  update public.transaction_payments
  set proof_path = p_proof_path,
      status = 'en_revision'
  where transaction_id = p_transaction_id
    and status = 'pendiente';

  update public.transactions
  set status = 'en_revision'
  where id = p_transaction_id;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.owner_id,
    'pago_en_revision',
    jsonb_build_object('transaction_id', p_transaction_id)
  );
end;
$$;

create or replace function public.approve_transaction(
  p_transaction_id uuid,
  p_delivery_date date default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_payment public.transaction_payments%rowtype;
  v_new_status public.transaction_status;
  v_commission integer;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() then
    raise exception 'Solo el propietario puede aprobar';
  end if;

  if v_transaction.status <> 'en_revision' then
    raise exception 'La transacción no está en revisión';
  end if;

  select * into v_payment from public.transaction_payments
  where transaction_id = p_transaction_id and status = 'en_revision'
  limit 1;

  if not found then
    raise exception 'No hay un pago en revisión';
  end if;

  update public.transaction_payments
  set status = 'confirmado',
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = v_payment.id;

  v_new_status := case
    when v_transaction.kind = 'arriendo' and v_transaction.modality = 'total' then 'arrendada'::public.transaction_status
    when v_transaction.kind = 'arriendo' then 'reservada'::public.transaction_status
    when v_transaction.kind = 'venta' and v_transaction.modality = 'total' then 'vendida'::public.transaction_status
    else 'reservada'::public.transaction_status
  end;

  update public.transactions
  set status = v_new_status,
      approved_at = now(),
      delivery_date = coalesce(p_delivery_date, delivery_date)
  where id = p_transaction_id;

  if v_transaction.kind = 'arriendo' then
    update public.costumes
    set rental_status = case when v_new_status = 'arrendada' then 'arrendado'::public.rental_status else 'reservado'::public.rental_status end
    where id = v_transaction.costume_id;
  else
    update public.costumes
    set sale_status = case when v_new_status = 'vendida' then 'vendido'::public.sale_status else 'reservado_venta'::public.sale_status end
    where id = v_transaction.costume_id;
  end if;

  if v_transaction.modality = 'total' then
    v_commission := case
      when v_transaction.kind = 'arriendo' then 5000
      else greatest(5000, round(v_transaction.total_amount * 0.05)::integer)
    end;
    perform public.add_commission_debt(
      v_transaction.owner_id,
      p_transaction_id,
      case when v_transaction.kind = 'arriendo' then 'arriendo'::public.commission_kind else 'venta'::public.commission_kind end,
      v_commission
    );
  end if;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'transaccion_aprobada',
    jsonb_build_object('transaction_id', p_transaction_id, 'status', v_new_status)
  );
end;
$$;

create or replace function public.reject_transaction(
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
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() then
    raise exception 'Solo el propietario puede rechazar';
  end if;

  if v_transaction.status not in ('solicitada', 'en_revision') then
    raise exception 'La transacción no se puede rechazar en este estado';
  end if;

  if nullif(trim(p_reason), '') is null then
    raise exception 'Debes indicar el motivo del rechazo';
  end if;

  update public.transactions
  set status = 'rechazada',
      rejection_reason = trim(p_reason)
  where id = p_transaction_id;

  update public.transaction_payments
  set status = 'rechazado',
      rejection_reason = trim(p_reason)
  where transaction_id = p_transaction_id
    and status in ('pendiente', 'en_revision');

  perform public.release_costume(v_transaction.costume_id);

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'transaccion_rechazada',
    jsonb_build_object('transaction_id', p_transaction_id, 'reason', trim(p_reason))
  );
end;
$$;

create or replace function public.submit_balance_payment(
  p_transaction_id uuid,
  p_proof_path text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.client_id <> auth.uid() then
    raise exception 'Solo el cliente puede pagar el saldo';
  end if;

  if v_transaction.status <> 'reservada' or v_transaction.balance_amount <= 0 then
    raise exception 'No hay un saldo pendiente';
  end if;

  if nullif(trim(p_proof_path), '') is null then
    raise exception 'El comprobante es obligatorio';
  end if;

  if exists (
    select 1 from public.transaction_payments
    where transaction_id = p_transaction_id
      and kind = 'saldo'
      and status in ('en_revision', 'confirmado')
  ) then
    raise exception 'El saldo ya fue enviado';
  end if;

  insert into public.transaction_payments (
    transaction_id, kind, amount, abono_component, proof_path, status
  ) values (
    p_transaction_id, 'saldo', v_transaction.balance_amount, 0, p_proof_path, 'en_revision'
  );

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.owner_id,
    'saldo_en_revision',
    jsonb_build_object('transaction_id', p_transaction_id)
  );
end;
$$;

create or replace function public.confirm_balance_payment(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_payment public.transaction_payments%rowtype;
  v_new_status public.transaction_status;
  v_commission integer;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() then
    raise exception 'Solo el propietario puede confirmar';
  end if;

  if v_transaction.status <> 'reservada' then
    raise exception 'La transacción no está reservada';
  end if;

  select * into v_payment from public.transaction_payments
  where transaction_id = p_transaction_id and kind = 'saldo' and status = 'en_revision'
  limit 1;

  if not found then
    raise exception 'No hay un saldo en revisión';
  end if;

  update public.transaction_payments
  set status = 'confirmado',
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = v_payment.id;

  v_new_status := case
    when v_transaction.kind = 'arriendo' then 'arrendada'::public.transaction_status
    else 'vendida'::public.transaction_status
  end;

  update public.transactions
  set status = v_new_status
  where id = p_transaction_id;

  if v_transaction.kind = 'arriendo' then
    update public.costumes set rental_status = 'arrendado' where id = v_transaction.costume_id;
  else
    update public.costumes set sale_status = 'vendido' where id = v_transaction.costume_id;
  end if;

  v_commission := case
    when v_transaction.kind = 'arriendo' then 5000
    else greatest(5000, round(v_transaction.total_amount * 0.05)::integer)
  end;

  perform public.add_commission_debt(
    v_transaction.owner_id,
    p_transaction_id,
    case when v_transaction.kind = 'arriendo' then 'arriendo'::public.commission_kind else 'venta'::public.commission_kind end,
    v_commission
  );

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'saldo_confirmado',
    jsonb_build_object('transaction_id', p_transaction_id, 'status', v_new_status)
  );
end;
$$;

create or replace function public.mark_delivered(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() then
    raise exception 'Solo el propietario puede marcar la entrega';
  end if;

  if v_transaction.status not in ('arrendada', 'vendida') then
    raise exception 'La transacción no está lista para entregar';
  end if;

  update public.transactions
  set status = 'entregada',
      delivered_at = now()
  where id = p_transaction_id;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'transaccion_entregada',
    jsonb_build_object('transaction_id', p_transaction_id)
  );
end;
$$;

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

create or replace function public.confirm_receipt(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.client_id <> auth.uid() then
    raise exception 'Solo el cliente puede confirmar la recepción';
  end if;

  if v_transaction.kind <> 'venta' then
    raise exception 'Solo las ventas se confirman por recepción';
  end if;

  if v_transaction.status <> 'entregada' then
    raise exception 'La venta no está entregada';
  end if;

  update public.transactions
  set status = 'completada',
      completed_at = now()
  where id = p_transaction_id;

  update public.costumes
  set sale_status = 'vendido'
  where id = v_transaction.costume_id;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.owner_id,
    'venta_recibida',
    jsonb_build_object('transaction_id', p_transaction_id)
  );
end;
$$;

create or replace function public.cancel_transaction(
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
  v_has_full_commission boolean;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if auth.uid() <> v_transaction.client_id
    and auth.uid() <> v_transaction.owner_id
    and not public.is_superuser() then
    raise exception 'No puedes cancelar esta transacción';
  end if;

  if v_transaction.status in ('completada', 'rechazada', 'cancelada', 'expirada', 'no_devuelto') then
    raise exception 'La transacción no se puede cancelar en este estado';
  end if;

  v_has_full_commission := exists (
    select 1 from public.commission_debts
    where transaction_id = p_transaction_id and kind in ('arriendo', 'venta')
  );

  update public.transactions
  set status = 'cancelada',
      cancelled_at = now(),
      cancelled_by = auth.uid(),
      cancellation_reason = coalesce(nullif(trim(p_reason), ''), 'Cancelada por las partes')
  where id = p_transaction_id;

  update public.transaction_payments
  set status = 'rechazado'
  where transaction_id = p_transaction_id
    and status in ('pendiente', 'en_revision');

  perform public.release_costume(v_transaction.costume_id);

  if v_transaction.status in ('reservada', 'arrendada', 'vendida', 'entregada')
    and not v_has_full_commission then
    perform public.add_commission_debt(
      v_transaction.owner_id,
      p_transaction_id,
      'cancelacion'::public.commission_kind,
      1000
    );
  end if;

  insert into public.notifications (profile_id, type, payload)
  select
    case when auth.uid() = v_transaction.client_id then v_transaction.owner_id else v_transaction.client_id end,
    'transaccion_cancelada',
    jsonb_build_object('transaction_id', p_transaction_id, 'reason', coalesce(nullif(trim(p_reason), ''), 'Cancelada por las partes'));
end;
$$;

create or replace function public.expire_stale_transactions()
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
    where status in ('solicitada', 'en_revision')
      and expires_at < now()
  loop
    update public.transactions
    set status = 'expirada',
        cancellation_reason = 'Sin respuesta del propietario en 72 horas'
    where id = v_transaction.id;

    update public.transaction_payments
    set status = 'rechazado'
    where transaction_id = v_transaction.id
      and status in ('pendiente', 'en_revision');

    perform public.release_costume(v_transaction.costume_id);

    insert into public.notifications (profile_id, type, payload)
    values
      (v_transaction.client_id, 'transaccion_expirada', jsonb_build_object('transaction_id', v_transaction.id)),
      (v_transaction.owner_id, 'transaccion_expirada', jsonb_build_object('transaction_id', v_transaction.id));
  end loop;
end;
$$;

revoke all on function public.add_commission_debt(uuid, uuid, public.commission_kind, integer) from public;
revoke all on function public.add_commission_debt(uuid, uuid, public.commission_kind, integer) from anon;
revoke all on function public.add_commission_debt(uuid, uuid, public.commission_kind, integer) from authenticated;

revoke all on function public.release_costume(uuid) from public;
revoke all on function public.release_costume(uuid) from anon;
revoke all on function public.release_costume(uuid) from authenticated;

revoke all on function public.create_transaction(uuid, public.transaction_kind, public.transaction_modality, uuid, date, date) from public;
revoke all on function public.create_transaction(uuid, public.transaction_kind, public.transaction_modality, uuid, date, date) from anon;
grant execute on function public.create_transaction(uuid, public.transaction_kind, public.transaction_modality, uuid, date, date) to authenticated;

revoke all on function public.attach_payment_proof(uuid, text) from public;
revoke all on function public.attach_payment_proof(uuid, text) from anon;
grant execute on function public.attach_payment_proof(uuid, text) to authenticated;

revoke all on function public.approve_transaction(uuid, date) from public;
revoke all on function public.approve_transaction(uuid, date) from anon;
grant execute on function public.approve_transaction(uuid, date) to authenticated;

revoke all on function public.reject_transaction(uuid, text) from public;
revoke all on function public.reject_transaction(uuid, text) from anon;
grant execute on function public.reject_transaction(uuid, text) to authenticated;

revoke all on function public.submit_balance_payment(uuid, text) from public;
revoke all on function public.submit_balance_payment(uuid, text) from anon;
grant execute on function public.submit_balance_payment(uuid, text) to authenticated;

revoke all on function public.confirm_balance_payment(uuid) from public;
revoke all on function public.confirm_balance_payment(uuid) from anon;
grant execute on function public.confirm_balance_payment(uuid) to authenticated;

revoke all on function public.mark_delivered(uuid) from public;
revoke all on function public.mark_delivered(uuid) from anon;
grant execute on function public.mark_delivered(uuid) to authenticated;

revoke all on function public.confirm_return(uuid) from public;
revoke all on function public.confirm_return(uuid) from anon;
grant execute on function public.confirm_return(uuid) to authenticated;

revoke all on function public.confirm_receipt(uuid) from public;
revoke all on function public.confirm_receipt(uuid) from anon;
grant execute on function public.confirm_receipt(uuid) to authenticated;

revoke all on function public.cancel_transaction(uuid, text) from public;
revoke all on function public.cancel_transaction(uuid, text) from anon;
grant execute on function public.cancel_transaction(uuid, text) to authenticated;

revoke all on function public.expire_stale_transactions() from public;
revoke all on function public.expire_stale_transactions() from anon;
grant execute on function public.expire_stale_transactions() to service_role;
