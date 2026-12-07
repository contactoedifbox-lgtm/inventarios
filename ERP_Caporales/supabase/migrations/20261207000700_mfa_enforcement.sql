-- Exigir segundo factor TOTP a superusuarios y maestro.
--
-- Un superusuario sin factor verificado, o con una sesión aal1, pierde
-- is_superuser()/is_master() y por lo tanto todas las políticas y RPC
-- administrativas. El enrolamiento se hace en la app (Auth API) y no
-- depende de estas funciones.

create or replace function public.has_mfa_enabled()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from auth.mfa_factors
    where user_id = auth.uid()
      and factor_type = 'totp'
      and status = 'verified'
  );
$$;

revoke all on function public.has_mfa_enabled() from public;
revoke all on function public.has_mfa_enabled() from anon;
grant execute on function public.has_mfa_enabled() to authenticated;

create or replace function public.is_superuser()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'superusuario'
      and status = 'validado'
  )
  and public.has_mfa_enabled()
  and coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2';
$$;

create or replace function public.is_master()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'superusuario'
      and is_master
      and status = 'validado'
  )
  and public.has_mfa_enabled()
  and coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2';
$$;

create or replace function public.register_mfa_enrollment(p_factor_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;

  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' then
    raise exception 'Debes verificar tu segundo factor';
  end if;

  if p_factor_id is null or not exists (
    select 1
    from auth.mfa_factors
    where id = p_factor_id
      and user_id = auth.uid()
      and factor_type = 'totp'
      and status = 'verified'
  ) then
    raise exception 'El factor no está verificado';
  end if;

  perform public.log_admin_action(
    'mfa_activado',
    'profile',
    auth.uid()::text,
    null,
    jsonb_build_object('factor_id', p_factor_id),
    'Enrolamiento TOTP'
  );
end;
$$;

revoke all on function public.register_mfa_enrollment(uuid) from public;
revoke all on function public.register_mfa_enrollment(uuid) from anon;
grant execute on function public.register_mfa_enrollment(uuid) to authenticated;
