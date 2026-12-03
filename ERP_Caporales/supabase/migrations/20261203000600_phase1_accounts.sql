-- Fase 1: onboarding, KYC, validación de cuentas y roles.

alter table public.profiles
  add column if not exists requested_role public.user_role,
  add column if not exists onboarding_completed_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_requested_role_check;

alter table public.profiles
  add constraint profiles_requested_role_check
  check (requested_role is null or requested_role = 'propietario');

create or replace function public.rut_is_valid(p_rut text)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_clean text;
  v_body text;
  v_dv text;
  v_sum integer := 0;
  v_mult integer := 2;
  v_mod integer;
  v_expected text;
  i integer;
begin
  if p_rut is null then
    return false;
  end if;

  v_clean := upper(regexp_replace(p_rut, '[^0-9Kk]', '', 'g'));

  if length(v_clean) < 2 then
    return false;
  end if;

  v_body := left(v_clean, length(v_clean) - 1);
  v_dv := right(v_clean, 1);

  if v_body !~ '^[0-9]+$' then
    return false;
  end if;

  for i in reverse length(v_body)..1 loop
    v_sum := v_sum + (substr(v_body, i, 1)::integer * v_mult);
    v_mult := v_mult + 1;
    if v_mult > 7 then
      v_mult := 2;
    end if;
  end loop;

  v_mod := 11 - (v_sum % 11);
  v_expected := case
    when v_mod = 11 then '0'
    when v_mod = 10 then 'K'
    else v_mod::text
  end;

  return v_dv = v_expected;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, requested_role)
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
      when new.raw_user_meta_data ->> 'requested_role' = 'propietario'
        then 'propietario'::public.user_role
      else null
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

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
  p_holder_rut text default null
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
  v_first_name text := nullif(trim(p_first_name), '');
  v_last_name text := nullif(trim(p_last_name), '');
  v_address text := nullif(trim(p_address), '');
  v_phone text := nullif(trim(p_phone), '');
  v_requires_bank boolean;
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

  if v_phone is null or length(regexp_replace(v_phone, '[^0-9+]', '', 'g')) < 8 then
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

  v_requires_bank := (v_profile.role = 'propietario' or p_request_owner)
    and v_profile.role <> 'superusuario';

  if v_requires_bank then
    if nullif(trim(p_bank_name), '') is null
      or nullif(trim(p_account_type), '') is null
      or nullif(trim(p_account_number), '') is null
      or nullif(trim(p_holder_name), '') is null
      or nullif(trim(p_holder_rut), '') is null then
      raise exception 'Los datos bancarios son obligatorios para propietarios';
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
  end if;

  v_identity_status := case
    when v_profile.role = 'superusuario' then 'aprobado'::public.identity_status
    else 'pendiente'::public.identity_status
  end;

  insert into public.identity_documents (
    profile_id, front_path, back_path, status, reviewed_by, reviewed_at, rejection_reason
  ) values (
    v_profile_id,
    p_front_path,
    p_back_path,
    v_identity_status,
    case when v_profile.role = 'superusuario' then v_profile_id else null end,
    case when v_profile.role = 'superusuario' then now() else null end,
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
      status = case
        when v_profile.role = 'superusuario' then 'validado'::public.account_status
        else 'pendiente'::public.account_status
      end,
      validated_by = case when v_profile.role = 'superusuario' then v_profile_id else null end,
      validated_at = case when v_profile.role = 'superusuario' then now() else null end,
      rejection_reason = null,
      consent_at = now(),
      terms_version = '2026-12-03-v1',
      privacy_version = '2026-12-03-v1',
      requested_role = case
        when v_profile.role = 'superusuario' then null
        when v_profile.role = 'propietario' then null
        when p_request_owner then 'propietario'::public.user_role
        else null
      end,
      onboarding_completed_at = now()
  where id = v_profile_id;
end;
$$;

create or replace function public.review_identity_document(
  p_profile_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target public.profiles%rowtype;
  v_document public.identity_documents%rowtype;
  v_before jsonb;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede revisar cuentas';
  end if;

  if p_profile_id = auth.uid() then
    raise exception 'No puedes revisar tu propio carnet';
  end if;

  select * into v_target from public.profiles where id = p_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_target.is_master then
    raise exception 'La cuenta maestra no se revisa desde aquí';
  end if;

  if v_target.role = 'superusuario' and not public.is_master() then
    raise exception 'Solo el maestro puede revisar a un superusuario';
  end if;

  if v_target.status in ('bloqueado', 'inactivo') then
    raise exception 'La cuenta está bloqueada o inactiva';
  end if;

  select * into v_document from public.identity_documents where profile_id = p_profile_id;
  if not found then
    raise exception 'No hay carnet para revisar';
  end if;

  if p_approve is false and nullif(trim(p_reason), '') is null then
    raise exception 'Debes indicar el motivo del rechazo';
  end if;

  v_before := jsonb_build_object(
    'status', v_target.status,
    'identity_status', v_document.status
  );

  if p_approve then
    update public.identity_documents
    set status = 'aprobado',
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        rejection_reason = null
    where profile_id = p_profile_id;

    update public.profiles
    set status = 'validado',
        validated_by = auth.uid(),
        validated_at = now(),
        rejection_reason = null
    where id = p_profile_id;
  else
    update public.identity_documents
    set status = 'rechazado',
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        rejection_reason = trim(p_reason)
    where profile_id = p_profile_id;

    update public.profiles
    set status = 'rechazado',
        validated_by = null,
        validated_at = null,
        rejection_reason = trim(p_reason)
    where id = p_profile_id;
  end if;

  perform public.log_admin_action(
    case when p_approve then 'aprobar_cuenta' else 'rechazar_cuenta' end,
    'profile',
    p_profile_id::text,
    v_before,
    jsonb_build_object(
      'status', case when p_approve then 'validado' else 'rechazado' end,
      'identity_status', case when p_approve then 'aprobado' else 'rechazado' end
    ),
    p_reason
  );
end;
$$;

create or replace function public.change_user_role(
  p_profile_id uuid,
  p_role public.user_role,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target public.profiles%rowtype;
  v_before jsonb;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede cambiar roles';
  end if;

  if p_profile_id = auth.uid() then
    raise exception 'No puedes cambiar tu propio rol';
  end if;

  select * into v_target from public.profiles where id = p_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_target.is_master then
    raise exception 'No se puede cambiar el rol de la cuenta maestra';
  end if;

  if (p_role = 'superusuario' or v_target.role = 'superusuario')
    and not public.is_master() then
    raise exception 'Solo el maestro puede gestionar superusuarios';
  end if;

  if p_role = v_target.role then
    update public.profiles set requested_role = null where id = p_profile_id;
    return;
  end if;

  if p_role = 'propietario' then
    if v_target.status <> 'validado' then
      raise exception 'La cuenta debe estar validada antes de ser propietario';
    end if;
    if not exists (
      select 1 from public.payout_accounts where owner_id = p_profile_id
    ) then
      raise exception 'Faltan los datos bancarios del propietario';
    end if;
    if not exists (
      select 1 from public.identity_documents
      where profile_id = p_profile_id and status = 'aprobado'
    ) then
      raise exception 'El carnet debe estar aprobado';
    end if;
  end if;

  if p_role = 'cliente' then
    if exists (
      select 1 from public.costumes
      where owner_id = p_profile_id and archived_at is null
    ) then
      raise exception 'Archiva sus trajes antes de cambiar el rol';
    end if;

    if exists (
      select 1 from public.transactions
      where owner_id = p_profile_id
        and status not in ('completada', 'rechazada', 'cancelada', 'expirada')
    ) then
      raise exception 'Tiene transacciones activas; ciérralas antes de cambiar el rol';
    end if;
  end if;

  v_before := jsonb_build_object('role', v_target.role, 'requested_role', v_target.requested_role);

  update public.profiles
  set role = p_role,
      requested_role = null
  where id = p_profile_id;

  perform public.log_admin_action(
    'cambiar_rol',
    'profile',
    p_profile_id::text,
    v_before,
    jsonb_build_object('role', p_role, 'requested_role', null),
    p_reason
  );
end;
$$;

create or replace function public.block_user(
  p_profile_id uuid,
  p_block boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target public.profiles%rowtype;
  v_before jsonb;
  v_new_status public.account_status;
begin
  if not public.is_superuser() then
    raise exception 'Solo un superusuario puede bloquear cuentas';
  end if;

  if p_profile_id = auth.uid() then
    raise exception 'No puedes bloquear tu propia cuenta';
  end if;

  select * into v_target from public.profiles where id = p_profile_id;
  if not found then
    raise exception 'No existe el perfil';
  end if;

  if v_target.is_master then
    raise exception 'No se puede bloquear la cuenta maestra';
  end if;

  if v_target.role = 'superusuario' and not public.is_master() then
    raise exception 'Solo el maestro puede bloquear a un superusuario';
  end if;

  v_before := jsonb_build_object('status', v_target.status, 'block_reason', v_target.block_reason);

  if p_block then
    if nullif(trim(p_reason), '') is null then
      raise exception 'Debes indicar el motivo del bloqueo';
    end if;

    update public.profiles
    set status = 'bloqueado',
        blocked_at = now(),
        block_reason = trim(p_reason),
        unblocked_at = null
    where id = p_profile_id;

    v_new_status := 'bloqueado';
  else
    v_new_status := case
      when exists (
        select 1 from public.identity_documents
        where profile_id = p_profile_id and status = 'aprobado'
      ) then 'validado'::public.account_status
      else 'pendiente'::public.account_status
    end;

    update public.profiles
    set status = v_new_status,
        blocked_at = null,
        block_reason = null,
        unblocked_at = now()
    where id = p_profile_id;
  end if;

  perform public.log_admin_action(
    case when p_block then 'bloquear_cuenta' else 'desbloquear_cuenta' end,
    'profile',
    p_profile_id::text,
    v_before,
    jsonb_build_object('status', v_new_status, 'block_reason', case when p_block then trim(p_reason) else null end),
    p_reason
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
    raise exception 'Solo un cliente puede solicitar ser propietario';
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
  set requested_role = 'propietario'
  where id = v_profile_id;
end;
$$;

revoke all on function public.rut_is_valid(text) from public;
revoke all on function public.rut_is_valid(text) from anon;
revoke all on function public.rut_is_valid(text) from authenticated;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) from public;
revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) from anon;
grant execute on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) to authenticated;

revoke all on function public.review_identity_document(uuid, boolean, text) from public;
revoke all on function public.review_identity_document(uuid, boolean, text) from anon;
grant execute on function public.review_identity_document(uuid, boolean, text) to authenticated;

revoke all on function public.change_user_role(uuid, public.user_role, text) from public;
revoke all on function public.change_user_role(uuid, public.user_role, text) from anon;
grant execute on function public.change_user_role(uuid, public.user_role, text) to authenticated;

revoke all on function public.block_user(uuid, boolean, text) from public;
revoke all on function public.block_user(uuid, boolean, text) from anon;
grant execute on function public.block_user(uuid, boolean, text) to authenticated;

revoke all on function public.request_owner_upgrade(text, text, text, text, text) from public;
revoke all on function public.request_owner_upgrade(text, text, text, text, text) from anon;
grant execute on function public.request_owner_upgrade(text, text, text, text, text) to authenticated;
