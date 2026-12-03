-- Tipo de cuenta elegido por el usuario y edición/reprogramación de eventos.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'first_name',
      new.raw_user_meta_data ->> 'given_name',
      new.raw_user_meta_data ->> 'name'
    ),
    coalesce(
      new.raw_user_meta_data ->> 'last_name',
      new.raw_user_meta_data ->> 'family_name'
    ),
    case
      when new.raw_user_meta_data ->> 'account_type' = 'propietario'
        or new.raw_user_meta_data ->> 'requested_role' = 'propietario'
        then 'propietario'::public.user_role
      else 'cliente'::public.user_role
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop function if exists public.complete_onboarding(
  text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text
);

create or replace function public.complete_onboarding(
  p_first_name text,
  p_last_name text,
  p_rut text,
  p_address text,
  p_phone text,
  p_front_path text,
  p_back_path text,
  p_consent boolean,
  p_request_owner boolean default false,
  p_bank_name text default null,
  p_account_type text default null,
  p_account_number text default null,
  p_holder_name text default null,
  p_holder_rut text default null,
  p_role public.user_role default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_rut text;
  v_phone text;
  v_holder_rut text;
  v_has_bank_input boolean;
  v_new_role public.user_role;
  v_first_name text := nullif(trim(p_first_name), '');
  v_last_name text := nullif(trim(p_last_name), '');
  v_address text := nullif(trim(p_address), '');
  v_identity_status public.identity_status;
begin
  if v_profile_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_profile from public.profiles where id = v_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_profile.status in ('bloqueado', 'inactivo') then
    raise exception 'La cuenta está bloqueada o inactiva';
  end if;

  if v_first_name is null or v_last_name is null then
    raise exception 'Nombre y apellidos son obligatorios';
  end if;

  if v_address is null or length(v_address) < 5 then
    raise exception 'La dirección es obligatoria';
  end if;

  v_phone := public.normalize_phone_cl(p_phone);
  if v_phone is null then
    raise exception 'El teléfono no es válido';
  end if;

  if p_consent is not true then
    raise exception 'Debes aceptar los términos y el tratamiento de datos';
  end if;

  if p_front_path is null or p_back_path is null then
    raise exception 'Debes adjuntar el carnet por ambos lados';
  end if;

  v_rut := upper(regexp_replace(p_rut, '[^0-9Kk]', '', 'g'));
  if not public.rut_is_valid(v_rut) then
    raise exception 'El RUT no es válido';
  end if;
  v_rut := left(v_rut, length(v_rut) - 1) || '-' || right(v_rut, 1);

  if exists (
    select 1 from public.profiles
    where rut = v_rut and id <> v_profile_id
  ) then
    raise exception 'El RUT ya está registrado';
  end if;

  v_new_role := coalesce(
    p_role,
    case when p_request_owner then 'propietario'::public.user_role else v_profile.role end
  );

  if v_new_role = 'superusuario' and v_profile.role <> 'superusuario' then
    raise exception 'Tipo de cuenta inválido';
  end if;

  if v_profile.role = 'superusuario' then
    v_new_role := 'superusuario';
  elsif v_new_role not in ('cliente', 'propietario') then
    raise exception 'Tipo de cuenta inválido';
  end if;

  v_has_bank_input := nullif(trim(p_bank_name), '') is not null
    or nullif(trim(p_account_type), '') is not null
    or nullif(trim(p_account_number), '') is not null
    or nullif(trim(p_holder_name), '') is not null
    or nullif(trim(p_holder_rut), '') is not null;

  if v_new_role = 'propietario' or v_has_bank_input then
    if nullif(trim(p_bank_name), '') is null
      or nullif(trim(p_account_type), '') is null
      or nullif(trim(p_account_number), '') is null
      or nullif(trim(p_holder_name), '') is null
      or nullif(trim(p_holder_rut), '') is null then
      raise exception 'Los datos bancarios están incompletos';
    end if;

    v_holder_rut := upper(regexp_replace(p_holder_rut, '[^0-9Kk]', '', 'g'));
    if not public.rut_is_valid(v_holder_rut) then
      raise exception 'El RUT del titular bancario no es válido';
    end if;

    insert into public.payout_accounts (
      owner_id, bank_name, account_type, account_number, holder_name, holder_rut
    ) values (
      v_profile_id,
      trim(p_bank_name),
      trim(p_account_type),
      trim(p_account_number),
      trim(p_holder_name),
      v_holder_rut
    )
    on conflict (owner_id) do update
    set bank_name = excluded.bank_name,
        account_type = excluded.account_type,
        account_number = excluded.account_number,
        holder_name = excluded.holder_name,
        holder_rut = excluded.holder_rut;
  end if;

  v_identity_status := case
    when v_new_role = 'superusuario' then 'aprobado'::public.identity_status
    else 'pendiente'::public.identity_status
  end;

  insert into public.identity_documents (
    profile_id, front_path, back_path, status, reviewed_by, reviewed_at, rejection_reason
  ) values (
    v_profile_id,
    p_front_path,
    p_back_path,
    v_identity_status,
    case when v_new_role = 'superusuario' then v_profile_id else null end,
    case when v_new_role = 'superusuario' then now() else null end,
    null
  )
  on conflict (profile_id) do update
  set front_path = excluded.front_path,
      back_path = excluded.back_path,
      status = excluded.status,
      reviewed_by = excluded.reviewed_by,
      reviewed_at = excluded.reviewed_at,
      rejection_reason = null;

  update public.profiles
  set first_name = v_first_name,
      last_name = v_last_name,
      rut = v_rut,
      address = v_address,
      phone = v_phone,
      role = v_new_role,
      status = case
        when v_new_role = 'superusuario' then 'validado'::public.account_status
        else 'pendiente'::public.account_status
      end,
      validated_by = case when v_new_role = 'superusuario' then v_profile_id else null end,
      validated_at = case when v_new_role = 'superusuario' then now() else null end,
      rejection_reason = null,
      consent_at = now(),
      terms_version = '2026-12-03-v1',
      privacy_version = '2026-12-03-v1',
      requested_role = null,
      onboarding_completed_at = now()
  where id = v_profile_id;
end;
$$;

create or replace function public.update_my_account_type(
  p_role public.user_role
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_profile_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_profile from public.profiles where id = v_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_profile.role = 'superusuario' then
    raise exception 'El rol de superusuario no se cambia desde aquí';
  end if;

  if p_role not in ('cliente', 'propietario') then
    raise exception 'Tipo de cuenta inválido';
  end if;

  if p_role = v_profile.role then
    return;
  end if;

  if p_role = 'propietario' then
    if v_profile.status <> 'validado' then
      raise exception 'Tu cuenta debe estar validada';
    end if;

    if not exists (
      select 1 from public.payout_accounts where owner_id = v_profile_id
    ) then
      raise exception 'Agrega tus datos bancarios antes de ser propietario';
    end if;

    if not exists (
      select 1 from public.identity_documents
      where profile_id = v_profile_id and status = 'aprobado'
    ) then
      raise exception 'Tu carnet debe estar aprobado';
    end if;
  else
    if exists (
      select 1 from public.costumes
      where owner_id = v_profile_id and archived_at is null
    ) then
      raise exception 'Archiva tus trajes antes de cambiar a cliente';
    end if;

    if exists (
      select 1 from public.transactions
      where owner_id = v_profile_id
        and status not in ('completada', 'rechazada', 'cancelada', 'expirada')
    ) then
      raise exception 'Tiene transacciones activas; ciérralas antes de cambiar a cliente';
    end if;
  end if;

  update public.profiles
  set role = p_role,
      requested_role = null
  where id = v_profile_id;

  perform public.log_admin_action(
    'cambio_tipo_cuenta',
    'profile',
    v_profile_id::text,
    jsonb_build_object('role', v_profile.role),
    jsonb_build_object('role', p_role),
    null
  );
end;
$$;

create or replace function public.request_owner_upgrade(
  p_bank_name text,
  p_account_type text,
  p_account_number text,
  p_holder_name text,
  p_holder_rut text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_profile_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_profile from public.profiles where id = v_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_profile.role <> 'cliente' then
    raise exception 'Solo un cliente puede convertirse en propietario';
  end if;

  if v_profile.status <> 'validado' then
    raise exception 'Tu cuenta debe estar validada';
  end if;

  if v_profile.requested_role = 'propietario' then
    raise exception 'Ya tienes una solicitud pendiente';
  end if;

  if nullif(trim(p_bank_name), '') is null
    or nullif(trim(p_account_type), '') is null
    or nullif(trim(p_account_number), '') is null
    or nullif(trim(p_holder_name), '') is null
    or nullif(trim(p_holder_rut), '') is null then
    raise exception 'Completa todos los datos bancarios';
  end if;

  if not public.rut_is_valid(p_holder_rut) then
    raise exception 'El RUT del titular bancario no es válido';
  end if;

  insert into public.payout_accounts (
    owner_id, bank_name, account_type, account_number, holder_name, holder_rut
  ) values (
    v_profile_id,
    trim(p_bank_name),
    trim(p_account_type),
    trim(p_account_number),
    trim(p_holder_name),
    upper(regexp_replace(p_holder_rut, '[^0-9Kk]', '', 'g'))
  )
  on conflict (owner_id) do update
  set bank_name = excluded.bank_name,
      account_type = excluded.account_type,
      account_number = excluded.account_number,
      holder_name = excluded.holder_name,
      holder_rut = excluded.holder_rut;

  update public.profiles
  set role = 'propietario',
      requested_role = null
  where id = v_profile_id;

  perform public.log_admin_action(
    'convertir_propietario',
    'profile',
    v_profile_id::text,
    jsonb_build_object('role', 'cliente'),
    jsonb_build_object('role', 'propietario'),
    null
  );
end;
$$;

create or replace function public.update_event(
  p_event_id uuid,
  p_name text,
  p_place text,
  p_start_date date,
  p_end_date date,
  p_description text default null,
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
  v_start_delta integer;
  v_end_delta integer;
  v_affected integer := 0;
  v_cancelled integer := 0;
  v_sale_cancelled integer := 0;
  v_name text := nullif(trim(p_name), '');
  v_place text := nullif(trim(p_place), '');
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede editar eventos';
  end if;

  select * into v_event from public.events where id = p_event_id;
  if not found then
    raise exception 'No existe el evento';
  end if;

  if v_event.archived_at is not null then
    raise exception 'El evento está archivado';
  end if;

  if v_name is null or v_place is null then
    raise exception 'El nombre y el lugar son obligatorios';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'Las fechas del evento no son válidas';
  end if;

  v_start_delta := p_start_date - v_event.start_date;
  v_end_delta := p_end_date - v_event.end_date;

  v_before := jsonb_build_object(
    'name', v_event.name,
    'place', v_event.place,
    'start_date', v_event.start_date,
    'end_date', v_event.end_date,
    'description', v_event.description
  );

  update public.events
  set name = v_name,
      place = v_place,
      start_date = p_start_date,
      end_date = p_end_date,
      description = nullif(trim(p_description), '')
  where id = p_event_id;

  if v_start_delta <> 0 or v_end_delta <> 0 then
    update public.transactions
    set original_delivery_date = coalesce(original_delivery_date, delivery_date),
        original_return_date = coalesce(original_return_date, return_date),
        delivery_date = case
          when delivery_date is not null then delivery_date + v_start_delta
          else null
        end,
        return_date = case
          when return_date is not null then return_date + v_end_delta
          else null
        end,
        modifications_count = modifications_count + 1
    where event_id = p_event_id
      and status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada');

    get diagnostics v_affected = row_count;

    update public.transactions t
    set status = 'cancelada',
        cancellation_reason = 'Conflicto con fecha de venta por edición del evento',
        cancelled_by = auth.uid(),
        cancelled_at = now()
    where t.event_id = p_event_id
      and t.status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
      and exists (
        select 1 from public.costumes c
        where c.id = t.costume_id
          and c.sale_delivery_date is not null
          and c.sale_delivery_date < t.return_date
      );

    get diagnostics v_sale_cancelled = row_count;
    v_cancelled := v_cancelled + v_sale_cancelled;

    update public.transactions t
    set status = 'cancelada',
        cancellation_reason = 'Conflicto de fechas por edición del evento',
        cancelled_by = auth.uid(),
        cancelled_at = now()
    where t.event_id = p_event_id
      and t.status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
      and exists (
        select 1 from public.transactions t2
        where t2.costume_id = t.costume_id
          and t2.id <> t.id
          and t2.status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
          and t2.delivery_date is not null
          and t2.return_date is not null
          and t2.delivery_date <= t.return_date
          and t.delivery_date <= t2.return_date
          and (
            t2.modifications_count < t.modifications_count
            or (t2.modifications_count = t.modifications_count and t2.created_at < t.created_at)
          )
      );

    get diagnostics v_sale_cancelled = row_count;
    v_cancelled := v_cancelled + v_sale_cancelled;
  end if;

  if v_affected > 0 then
    insert into public.notifications (profile_id, type, payload)
    select distinct t.client_id, 'evento_editado', jsonb_build_object('event_id', p_event_id, 'name', v_name)
    from public.transactions t
    where t.event_id = p_event_id
    union
    select distinct t.owner_id, 'evento_editado', jsonb_build_object('event_id', p_event_id, 'name', v_name)
    from public.transactions t
    where t.event_id = p_event_id;
  end if;

  perform public.log_admin_action(
    'editar_evento',
    'event',
    p_event_id::text,
    v_before,
    jsonb_build_object(
      'name', v_name,
      'place', v_place,
      'start_date', p_start_date,
      'end_date', p_end_date,
      'description', nullif(trim(p_description), ''),
      'transactions_affected', v_affected,
      'transactions_cancelled', v_cancelled
    ),
    p_reason
  );
end;
$$;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text, public.user_role) from public;
revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text, public.user_role) from anon;
grant execute on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text, public.user_role) to authenticated;

revoke all on function public.update_my_account_type(public.user_role) from public;
revoke all on function public.update_my_account_type(public.user_role) from anon;
grant execute on function public.update_my_account_type(public.user_role) to authenticated;

revoke all on function public.update_event(uuid, text, text, date, date, text, text) from public;
revoke all on function public.update_event(uuid, text, text, date, date, text, text) from anon;
grant execute on function public.update_event(uuid, text, text, date, date, text, text) to authenticated;
