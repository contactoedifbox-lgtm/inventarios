-- Fase 2: solicitud, aprobación, rechazo y archivo de eventos.

create or replace view public.public_events
with (security_invoker = false) as
select id, name, place, start_date, end_date, description
from public.events
where status = 'aprobado'
  and archived_at is null;

grant select on public.public_events to anon, authenticated;

create or replace function public.create_event_request(
  p_name text,
  p_place text,
  p_start_date date,
  p_end_date date,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id uuid := auth.uid();
  v_event_id uuid;
  v_name text := nullif(trim(p_name), '');
  v_place text := nullif(trim(p_place), '');
begin
  if v_profile_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  if not public.is_validated() then
    raise exception 'Tu cuenta debe estar validada para solicitar eventos';
  end if;

  if v_name is null or v_place is null then
    raise exception 'El nombre y el lugar son obligatorios';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'Las fechas del evento no son válidas';
  end if;

  if p_end_date < current_date then
    raise exception 'El evento debe ser futuro o estar en curso';
  end if;

  insert into public.events (
    name, place, start_date, end_date, description, status, requested_by
  ) values (
    v_name, v_place, p_start_date, p_end_date, nullif(trim(p_description), ''),
    'pendiente', v_profile_id
  )
  returning id into v_event_id;

  insert into public.notifications (profile_id, type, payload)
  select id, 'evento_solicitado', jsonb_build_object('event_id', v_event_id, 'name', v_name)
  from public.profiles
  where role = 'superusuario'
    and status = 'validado';

  return v_event_id;
end;
$$;

create or replace function public.create_event_admin(
  p_name text,
  p_place text,
  p_start_date date,
  p_end_date date,
  p_description text default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid;
  v_name text := nullif(trim(p_name), '');
  v_place text := nullif(trim(p_place), '');
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede crear eventos';
  end if;

  if v_name is null or v_place is null then
    raise exception 'El nombre y el lugar son obligatorios';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'Las fechas del evento no son válidas';
  end if;

  insert into public.events (
    name, place, start_date, end_date, description, status,
    requested_by, approved_by
  ) values (
    v_name, v_place, p_start_date, p_end_date, nullif(trim(p_description), ''),
    'aprobado', auth.uid(), auth.uid()
  )
  returning id into v_event_id;

  perform public.log_admin_action(
    'crear_evento',
    'event',
    v_event_id::text,
    null,
    jsonb_build_object('name', v_name, 'place', v_place, 'start_date', p_start_date, 'end_date', p_end_date),
    p_reason
  );

  return v_event_id;
end;
$$;

create or replace function public.approve_event(
  p_event_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
  v_before jsonb;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede aprobar eventos';
  end if;

  select * into v_event from public.events where id = p_event_id;
  if not found then
    raise exception 'No existe el evento';
  end if;

  if v_event.archived_at is not null then
    raise exception 'El evento está archivado';
  end if;

  if v_event.status = 'aprobado' then
    return;
  end if;

  v_before := jsonb_build_object('status', v_event.status, 'approved_by', v_event.approved_by);

  update public.events
  set status = 'aprobado',
      approved_by = auth.uid(),
      rejection_reason = null
  where id = p_event_id;

  if v_event.requested_by is not null then
    insert into public.notifications (profile_id, type, payload)
    values (
      v_event.requested_by,
      'evento_aprobado',
      jsonb_build_object('event_id', p_event_id, 'name', v_event.name)
    );
  end if;

  perform public.log_admin_action(
    'aprobar_evento',
    'event',
    p_event_id::text,
    v_before,
    jsonb_build_object('status', 'aprobado', 'approved_by', auth.uid()),
    p_reason
  );
end;
$$;

create or replace function public.reject_event(
  p_event_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
  v_reason text := nullif(trim(p_reason), '');
  v_before jsonb;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede rechazar eventos';
  end if;

  if v_reason is null then
    raise exception 'Debes indicar el motivo del rechazo';
  end if;

  select * into v_event from public.events where id = p_event_id;
  if not found then
    raise exception 'No existe el evento';
  end if;

  if v_event.status <> 'pendiente' then
    raise exception 'Solo se pueden rechazar eventos pendientes';
  end if;

  v_before := jsonb_build_object('status', v_event.status, 'rejection_reason', v_event.rejection_reason);

  update public.events
  set status = 'rechazado',
      approved_by = null,
      rejection_reason = v_reason
  where id = p_event_id;

  if v_event.requested_by is not null then
    insert into public.notifications (profile_id, type, payload)
    values (
      v_event.requested_by,
      'evento_rechazado',
      jsonb_build_object('event_id', p_event_id, 'name', v_event.name, 'reason', v_reason)
    );
  end if;

  perform public.log_admin_action(
    'rechazar_evento',
    'event',
    p_event_id::text,
    v_before,
    jsonb_build_object('status', 'rechazado', 'rejection_reason', v_reason),
    v_reason
  );
end;
$$;

create or replace function public.archive_event(
  p_event_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
  v_before jsonb;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede archivar eventos';
  end if;

  select * into v_event from public.events where id = p_event_id;
  if not found then
    raise exception 'No existe el evento';
  end if;

  if v_event.archived_at is not null then
    return;
  end if;

  if exists (
    select 1 from public.transactions
    where event_id = p_event_id
      and status not in ('completada', 'rechazada', 'cancelada', 'expirada')
  ) then
    raise exception 'El evento tiene transacciones activas';
  end if;

  v_before := jsonb_build_object('status', v_event.status, 'archived_at', v_event.archived_at);

  update public.events
  set status = 'archivado',
      archived_at = now()
  where id = p_event_id;

  perform public.log_admin_action(
    'archivar_evento',
    'event',
    p_event_id::text,
    v_before,
    jsonb_build_object('status', 'archivado'),
    p_reason
  );
end;
$$;

revoke all on function public.create_event_request(text, text, date, date, text) from public;
revoke all on function public.create_event_request(text, text, date, date, text) from anon;
grant execute on function public.create_event_request(text, text, date, date, text) to authenticated;

revoke all on function public.create_event_admin(text, text, date, date, text, text) from public;
revoke all on function public.create_event_admin(text, text, date, date, text, text) from anon;
grant execute on function public.create_event_admin(text, text, date, date, text, text) to authenticated;

revoke all on function public.approve_event(uuid, text) from public;
revoke all on function public.approve_event(uuid, text) from anon;
grant execute on function public.approve_event(uuid, text) to authenticated;

revoke all on function public.reject_event(uuid, text) from public;
revoke all on function public.reject_event(uuid, text) from anon;
grant execute on function public.reject_event(uuid, text) to authenticated;

revoke all on function public.archive_event(uuid, text) from public;
revoke all on function public.archive_event(uuid, text) from anon;
grant execute on function public.archive_event(uuid, text) to authenticated;
