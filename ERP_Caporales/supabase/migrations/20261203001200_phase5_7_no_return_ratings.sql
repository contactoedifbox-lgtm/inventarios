-- Fases 5 a 7: no devolución, comisiones, calificaciones y notificaciones.

create or replace function public.report_no_return(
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
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() and not public.is_superuser() then
    raise exception 'Solo el propietario puede reportar la no devolución';
  end if;

  if v_transaction.kind <> 'arriendo' then
    raise exception 'Solo los arriendos tienen devolución';
  end if;

  if v_transaction.status not in ('arrendada', 'entregada') then
    raise exception 'La transacción no está en curso';
  end if;

  if v_transaction.return_date is not null and current_date < v_transaction.return_date then
    raise exception 'Aún no vence la fecha de devolución';
  end if;

  select * into v_client from public.profiles where id = v_transaction.client_id;

  update public.transactions
  set status = 'no_devuelto',
      no_return_reported_at = now(),
      no_return_notified_at = now()
  where id = p_transaction_id;

  update public.profiles
  set status = 'bloqueado',
      blocked_at = now(),
      block_reason = coalesce(nullif(trim(p_reason), ''), 'No devolución de traje')
  where id = v_transaction.client_id;

  insert into public.notifications (profile_id, type, payload)
  values (
    v_transaction.client_id,
    'no_devolucion_reportada',
    jsonb_build_object('transaction_id', p_transaction_id, 'owner', v_transaction.owner_id)
  );

  perform public.log_admin_action(
    'reportar_no_devolucion',
    'transaction',
    p_transaction_id::text,
    jsonb_build_object('status', v_transaction.status),
    jsonb_build_object('status', 'no_devuelto'),
    p_reason
  );
end;
$$;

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
      and no_return_reported_at is not null
      and no_return_reported_at <= now() - interval '72 hours'
  loop
    perform public.apply_no_return_penalty(v_transaction.id);
  end loop;
end;
$$;

create or replace function public.rate_transaction(
  p_transaction_id uuid,
  p_scores jsonb,
  p_no_return boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_direction public.rating_direction;
  v_rated_profile uuid;
  v_no_return boolean := false;
  v_count integer;
begin
  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.status not in ('completada', 'no_devuelto') then
    raise exception 'La transacción aún no se puede calificar';
  end if;

  if auth.uid() = v_transaction.client_id then
    v_direction := 'cliente_a_propietario';
    v_rated_profile := v_transaction.owner_id;
    if (p_scores->>'limpieza') is null
      or (p_scores->>'puntualidad') is null
      or (p_scores->>'respuesta') is null
      or (p_scores->>'estado') is null then
      raise exception 'Faltan dimensiones de la calificación';
    end if;
    if (p_scores->>'limpieza')::integer not between 1 and 10
      or (p_scores->>'puntualidad')::integer not between 1 and 10
      or (p_scores->>'respuesta')::integer not between 1 and 10
      or (p_scores->>'estado')::integer not between 1 and 10 then
      raise exception 'Las notas deben estar entre 1 y 10';
    end if;
  elsif auth.uid() = v_transaction.owner_id then
    v_direction := 'propietario_a_cliente';
    v_rated_profile := v_transaction.client_id;
    v_no_return := coalesce(p_no_return, false);
    if (p_scores->>'plazos') is null or (p_scores->>'estado') is null then
      raise exception 'Faltan dimensiones de la calificación';
    end if;
    if (p_scores->>'plazos')::integer not between 1 and 10
      or (p_scores->>'estado')::integer not between 1 and 10 then
      raise exception 'Las notas deben estar entre 1 y 10';
    end if;
  else
    raise exception 'No participaste en esta transacción';
  end if;

  insert into public.ratings (
    transaction_id, rater_id, rated_profile_id, costume_id, direction, scores, no_return
  ) values (
    p_transaction_id, auth.uid(), v_rated_profile, v_transaction.costume_id,
    v_direction, p_scores, v_no_return
  );

  select count(*) into v_count
  from public.ratings
  where transaction_id = p_transaction_id;

  if v_count >= 2 then
    update public.ratings
    set published_at = now()
    where transaction_id = p_transaction_id
      and published_at is null;
  end if;
end;
$$;

create or replace function public.publish_due_ratings()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.ratings
  set published_at = now()
  where published_at is null
    and created_at <= now() - interval '14 days';
end;
$$;

create or replace function public.mark_commission_paid(
  p_debt_id uuid,
  p_reference text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_debt public.commission_debts%rowtype;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede marcar la comisión';
  end if;

  select * into v_debt from public.commission_debts where id = p_debt_id;
  if not found then
    raise exception 'No existe la deuda';
  end if;

  update public.commission_debts
  set status = 'pagada',
      paid_at = now(),
      marked_by = auth.uid(),
      reference = nullif(trim(p_reference), '')
  where id = p_debt_id;

  perform public.log_admin_action(
    'pagar_comision',
    'commission_debt',
    p_debt_id::text,
    jsonb_build_object('status', v_debt.status),
    jsonb_build_object('status', 'pagada'),
    p_reference
  );
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.notifications
  set read_at = now()
  where id = p_notification_id
    and profile_id = auth.uid();
end;
$$;

create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.notifications
  set read_at = now()
  where profile_id = auth.uid()
    and read_at is null;
end;
$$;

create or replace view public.public_costumes
with (security_invoker = false) as
select
  c.id,
  c.category,
  c.suit_size,
  c.shoe_size,
  c.grouping,
  c.year,
  c.includes_bells,
  c.accessories,
  c.description,
  c.condition,
  c.rental_price,
  c.sale_price,
  c.is_for_rent,
  c.is_for_sale,
  c.sale_delivery_date,
  c.rental_status,
  c.sale_status,
  c.created_at,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object('path', ci.storage_path, 'position', ci.position)
        order by ci.position
      )
      from public.costume_images ci
      where ci.costume_id = c.id
    ),
    '[]'::jsonb
  ) as images,
  coalesce(
    (
      select array_agg(ce.event_id order by ce.event_id)
      from public.costume_events ce
      where ce.costume_id = c.id
    ),
    '{}'::uuid[]
  ) as event_ids,
  (
    select round(
      avg(
        (
          (r.scores->>'limpieza')::numeric
          + (r.scores->>'puntualidad')::numeric
          + (r.scores->>'respuesta')::numeric
          + (r.scores->>'estado')::numeric
        ) / 4.0
      ),
      1
    )
    from public.ratings r
    where r.costume_id = c.id
      and r.direction = 'cliente_a_propietario'
      and r.published_at is not null
  ) as rating_avg,
  (
    select count(*)
    from public.ratings r
    where r.costume_id = c.id
      and r.direction = 'cliente_a_propietario'
      and r.published_at is not null
  ) as rating_count
from public.costumes c
where c.archived_at is null
  and c.rental_status <> 'archivado'
  and c.sale_status <> 'archivado'
  and not public.is_owner_suspended(c.owner_id);

grant select on public.public_costumes to anon, authenticated;

revoke all on function public.report_no_return(uuid, text) from public;
revoke all on function public.report_no_return(uuid, text) from anon;
grant execute on function public.report_no_return(uuid, text) to authenticated;

revoke all on function public.apply_no_return_penalty(uuid) from public;
revoke all on function public.apply_no_return_penalty(uuid) from anon;
grant execute on function public.apply_no_return_penalty(uuid) to authenticated;
grant execute on function public.apply_no_return_penalty(uuid) to service_role;

revoke all on function public.apply_no_return_penalties() from public;
revoke all on function public.apply_no_return_penalties() from anon;
grant execute on function public.apply_no_return_penalties() to service_role;

revoke all on function public.rate_transaction(uuid, jsonb, boolean) from public;
revoke all on function public.rate_transaction(uuid, jsonb, boolean) from anon;
grant execute on function public.rate_transaction(uuid, jsonb, boolean) to authenticated;

revoke all on function public.publish_due_ratings() from public;
revoke all on function public.publish_due_ratings() from anon;
grant execute on function public.publish_due_ratings() to service_role;

revoke all on function public.mark_commission_paid(uuid, text) from public;
revoke all on function public.mark_commission_paid(uuid, text) from anon;
grant execute on function public.mark_commission_paid(uuid, text) to authenticated;

revoke all on function public.mark_notification_read(uuid) from public;
revoke all on function public.mark_notification_read(uuid) from anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;

revoke all on function public.mark_all_notifications_read() from public;
revoke all on function public.mark_all_notifications_read() from anon;
grant execute on function public.mark_all_notifications_read() to authenticated;
