-- Normalización de teléfonos chilenos y datos bancarios para superusuarios.

create or replace function public.normalize_phone_cl(p_phone text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_digits text;
begin
  if p_phone is null then
    return null;
  end if;

  v_digits := regexp_replace(p_phone, '[^0-9]', '', 'g');

  if v_digits = '' then
    return null;
  end if;

  if left(v_digits, 4) = '0056' then
    v_digits := substr(v_digits, 5);
  elsif left(v_digits, 2) = '56' and length(v_digits) >= 11 then
    v_digits := substr(v_digits, 3);
  end if;

  if length(v_digits) = 10 and left(v_digits, 1) = '9' then
    v_digits := substr(v_digits, 2);
  end if;

  if length(v_digits) = 8 then
    v_digits := '9' || v_digits;
  end if;

  if length(v_digits) = 9 and left(v_digits, 1) = '9' then
    return '+56' || v_digits;
  end if;

  return null;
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
  v_phone text;
  v_holder_rut text;
  v_has_bank_input boolean;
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

  v_has_bank_input := nullif(trim(p_bank_name), '') is not null
    or nullif(trim(p_account_type), '') is not null
    or nullif(trim(p_account_number), '') is not null
    or nullif(trim(p_holder_name), '') is not null
    or nullif(trim(p_holder_rut), '') is not null;

  if (v_profile.role = 'superusuario' and v_has_bank_input)
    or (v_profile.role <> 'superusuario' and (v_profile.role = 'propietario' or p_request_owner)) then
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

update public.profiles
set phone = public.normalize_phone_cl(phone)
where phone is not null
  and public.normalize_phone_cl(phone) is not null;

revoke all on function public.normalize_phone_cl(text) from public;
revoke all on function public.normalize_phone_cl(text) from anon;
revoke all on function public.normalize_phone_cl(text) from authenticated;

revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) from public;
revoke all on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) from anon;
grant execute on function public.complete_onboarding(text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text) to authenticated;
