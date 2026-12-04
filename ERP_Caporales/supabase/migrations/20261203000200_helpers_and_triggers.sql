-- ERP Caporales — funciones auxiliares, triggers y bootstrap

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'admin_audit es append-only';
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data ->> 'given_name'),
    coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data ->> 'family_name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles where id = auth.uid();
$$;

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
  );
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
  );
$$;

create or replace function public.is_validated()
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
      and status = 'validado'
  );
$$;

create or replace function public.is_owner_of(p_costume_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.costumes
    where id = p_costume_id
      and owner_id = auth.uid()
  );
$$;

create or replace function public.is_transaction_party(p_transaction_id uuid)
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
      and (client_id = auth.uid() or owner_id = auth.uid())
  );
$$;

create or replace function public.is_transaction_client(p_transaction_id uuid)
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
  );
$$;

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
      and status in ('solicitada', 'en_revision')
  );
$$;

create or replace function public.log_admin_action(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_before jsonb,
  p_after jsonb,
  p_reason text default null
)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.admin_audit (actor_id, action, entity_type, entity_id, before, after, reason)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_before, p_after, p_reason);
$$;

create or replace function public.bootstrap_master(p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.profiles
    where is_master and lower(email) <> lower(p_email)
  ) then
    raise exception 'Ya existe un superusuario maestro';
  end if;

  update public.profiles
  set role = 'superusuario',
      is_master = true,
      status = 'validado',
      validated_at = now()
  where lower(email) = lower(p_email);

  if not found then
    raise exception 'No existe un perfil con el correo %', p_email;
  end if;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create trigger identity_documents_set_updated_at before update on public.identity_documents
for each row execute function public.set_updated_at();

create trigger payout_accounts_set_updated_at before update on public.payout_accounts
for each row execute function public.set_updated_at();

create trigger events_set_updated_at before update on public.events
for each row execute function public.set_updated_at();

create trigger costumes_set_updated_at before update on public.costumes
for each row execute function public.set_updated_at();

create trigger transactions_set_updated_at before update on public.transactions
for each row execute function public.set_updated_at();

create trigger transaction_payments_set_updated_at before update on public.transaction_payments
for each row execute function public.set_updated_at();

create trigger commission_debts_set_updated_at before update on public.commission_debts
for each row execute function public.set_updated_at();

create trigger platform_settings_set_updated_at before update on public.platform_settings
for each row execute function public.set_updated_at();

create trigger admin_audit_no_update before update or delete on public.admin_audit
for each row execute function public.prevent_audit_mutation();

revoke all on function public.log_admin_action(text, text, text, jsonb, jsonb, text) from public;
revoke all on function public.bootstrap_master(text) from public;
grant execute on function public.bootstrap_master(text) to service_role;
