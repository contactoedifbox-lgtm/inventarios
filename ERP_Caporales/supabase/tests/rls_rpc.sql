-- Pruebas de RLS y RPC por rol para ERP Caporales.
--
-- Ejecutar en el SQL Editor de Supabase. Todo corre dentro de una transacción
-- y termina en ROLLBACK: no deja usuarios, trajes, transacciones ni permisos.
--
-- Si una aserción falla, el script se detiene con el mensaje "FALLO: ...".
-- Después de un fallo, ejecutar ROLLBACK; en el editor suele cerrarse la
-- transacción automáticamente.

begin;

create or replace function public._test_assert(
  p_condition boolean,
  p_message text
)
returns void
language plpgsql
as $$
begin
  if p_condition is not true then
    raise exception 'FALLO: %', p_message;
  end if;
end;
$$;

grant execute on function public._test_assert(boolean, text) to authenticated;

-- 1. Datos de prueba autocontenidos.
insert into auth.users (id, email, raw_user_meta_data, created_at, updated_at)
values
  (
    '9a000000-0000-4000-8000-000000000001',
    'rls-client@test.invalid',
    '{"first_name":"Cliente","last_name":"Rls"}'::jsonb,
    now(),
    now()
  ),
  (
    '9a000000-0000-4000-8000-000000000002',
    'rls-owner@test.invalid',
    '{"first_name":"Propietario","last_name":"Rls","account_type":"propietario"}'::jsonb,
    now(),
    now()
  ),
  (
    '9a000000-0000-4000-8000-000000000003',
    'rls-super@test.invalid',
    '{"first_name":"Super","last_name":"Rls"}'::jsonb,
    now(),
    now()
  ),
  (
    '9a000000-0000-4000-8000-000000000004',
    'rls-cart@test.invalid',
    '{"first_name":"Carrito","last_name":"Rls"}'::jsonb,
    now(),
    now()
  );

update public.profiles
set status = 'validado', rut = '90000000-1'
where id = '9a000000-0000-4000-8000-000000000001';

update public.profiles
set status = 'validado', rut = '90000001-2'
where id = '9a000000-0000-4000-8000-000000000002';

update public.profiles
set status = 'validado', role = 'superusuario', rut = '90000002-3'
where id = '9a000000-0000-4000-8000-000000000003';

update public.profiles
set status = 'validado', rut = '90000003-4'
where id = '9a000000-0000-4000-8000-000000000004';

insert into public.identity_documents (profile_id, front_path, back_path, status)
values (
  '9a000000-0000-4000-8000-000000000001',
  '9a000000-0000-4000-8000-000000000001/frente.webp',
  '9a000000-0000-4000-8000-000000000001/reverso.webp',
  'aprobado'
);

insert into public.payout_accounts (
  owner_id, bank_name, account_type, account_number, holder_name, holder_rut
) values (
  '9a000000-0000-4000-8000-000000000002',
  'Banco Prueba',
  'Cuenta vista',
  '000123456',
  'Propietario Rls',
  '90000001-2'
);

insert into public.events (
  id, name, place, start_date, end_date, status, requested_by
) values
  (
    '9a000000-0000-4000-8000-000000000010',
    'Evento pasado de prueba',
    'Santiago',
    current_date - 10,
    current_date - 10,
    'aprobado',
    '9a000000-0000-4000-8000-000000000003'
  ),
  (
    '9a000000-0000-4000-8000-000000000011',
    'Evento futuro de prueba',
    'Valparaíso',
    current_date + 30,
    current_date + 30,
    'aprobado',
    '9a000000-0000-4000-8000-000000000003'
  );

insert into public.costumes (
  id, owner_id, category, suit_size, shoe_size, grouping, year,
  includes_bells, rental_price, is_for_rent
) values
  (
    '9a000000-0000-4000-8000-000000000020',
    '9a000000-0000-4000-8000-000000000002',
    'macho', 'M', 40, 'Agrupación RLS', 2026, true, 30000, true
  ),
  (
    '9a000000-0000-4000-8000-000000000021',
    '9a000000-0000-4000-8000-000000000002',
    'macho', 'M', 40, 'Agrupación RLS', 2026, true, 30000, true
  );

insert into public.costume_events (costume_id, event_id) values
  (
    '9a000000-0000-4000-8000-000000000020',
    '9a000000-0000-4000-8000-000000000010'
  ),
  (
    '9a000000-0000-4000-8000-000000000021',
    '9a000000-0000-4000-8000-000000000011'
  );

-- 1.b MFA: sin factor no se opera; con factor se exige aal2.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public._test_assert(
  not public.has_mfa_enabled(),
  'sin factor verificado no debe haber MFA'
);
select public._test_assert(
  not public.is_superuser(),
  'un superusuario sin factor no debe operar'
);

reset role;

insert into auth.mfa_factors (
  id, user_id, friendly_name, factor_type, status, created_at, updated_at,
  secret
) values (
  '9a000000-0000-4000-8000-000000000090',
  '9a000000-0000-4000-8000-000000000003',
  'Prueba RLS',
  'totp',
  'verified',
  now(),
  now(),
  'JBSWY3DPEHPK3PXP'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
select public._test_assert(
  public.has_mfa_enabled(),
  'el factor verificado debe detectarse'
);
select public._test_assert(
  not public.is_superuser(),
  'con factor pero aal1 no debe operar'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public._test_assert(
  public.is_superuser(),
  'con factor y aal2 debe operar'
);
select public.register_mfa_enrollment(
  '9a000000-0000-4000-8000-000000000090'
);

reset role;
select public._test_assert(
  (
    select count(*) from public.admin_audit
    where action = 'mfa_activado'
      and actor_id = '9a000000-0000-4000-8000-000000000003'
  ) = 1,
  'el enrolamiento MFA debe quedar auditado'
);

-- 2. Permisos de tablas, RLS, políticas y buckets.
select public._test_assert(
  not has_table_privilege('anon', 'public.profiles', 'select'),
  'anon no debe leer profiles'
);
select public._test_assert(
  not has_table_privilege('anon', 'public.transactions', 'select'),
  'anon no debe leer transactions'
);
select public._test_assert(
  not has_table_privilege('anon', 'public.identity_documents', 'select'),
  'anon no debe leer identity_documents'
);
select public._test_assert(
  not has_table_privilege('anon', 'public.notifications', 'select'),
  'anon no debe leer notifications'
);
select public._test_assert(
  has_table_privilege('anon', 'public.public_costumes', 'select'),
  'anon debe leer el catálogo público de trajes'
);
select public._test_assert(
  has_table_privilege('anon', 'public.public_events', 'select'),
  'anon debe leer el catálogo público de eventos'
);
select public._test_assert(
  has_table_privilege('authenticated', 'public.profiles', 'select'),
  'authenticated debe leer profiles'
);
select public._test_assert(
  not has_table_privilege('authenticated', 'public.profiles', 'update'),
  'authenticated no debe actualizar profiles directamente'
);
select public._test_assert(
  not has_table_privilege('authenticated', 'public.transactions', 'insert'),
  'authenticated no debe insertar transactions directamente'
);
select public._test_assert(
  not has_table_privilege('authenticated', 'public.transactions', 'update'),
  'authenticated no debe actualizar transactions directamente'
);
select public._test_assert(
  not has_table_privilege('authenticated', 'public.transactions', 'delete'),
  'authenticated no debe borrar transactions directamente'
);

select public._test_assert(
  (
    select bool_and(c.relrowsecurity)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'profiles', 'identity_documents', 'payout_accounts', 'events',
        'costumes', 'costume_images', 'costume_events', 'transactions',
        'transaction_payments', 'commission_debts', 'platform_settings',
        'ratings', 'admin_audit', 'notifications'
      )
  ),
  'RLS debe estar activo en todas las tablas sensibles'
);

select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_self_or_superuser'
  ),
  'falta la política profiles_select_self_or_superuser'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'transactions'
      and policyname = 'transactions_select_parties_or_superuser'
  ),
  'falta la política transactions_select_parties_or_superuser'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'transaction_payments'
      and policyname = 'transaction_payments_select_parties_or_superuser'
  ),
  'falta la política de lectura de pagos'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'identity_documents'
      and policyname = 'identity_documents_select_self_or_superuser'
  ),
  'falta la política de lectura de identidad'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'costume_images_public_read'
  ),
  'falta la política pública de imágenes de trajes'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'payment_proofs_parties_read'
  ),
  'falta la política de comprobantes para las partes'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'contracts_parties_read'
  ),
  'falta la política de contratos para las partes'
);
select public._test_assert(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'identity_documents_no_return_owner_read'
  ),
  'falta la política de identidad para el expediente'
);

select public._test_assert(
  (
    select allowed_mime_types @> array['image/webp']::text[]
    from storage.buckets where id = 'costume-images'
  ),
  'costume-images debe permitir WebP'
);
select public._test_assert(
  (
    select allowed_mime_types @> array['image/webp']::text[]
    from storage.buckets where id = 'identity-documents'
  ),
  'identity-documents debe permitir WebP'
);
select public._test_assert(
  (
    select allowed_mime_types @> array['application/pdf']::text[]
    from storage.buckets where id = 'payment-proofs'
  ),
  'payment-proofs debe permitir PDF'
);

-- 3. Permisos de ejecución de RPC.
select public._test_assert(
  not has_function_privilege(
    'anon',
    'public.create_transaction(uuid,public.transaction_kind,public.transaction_modality,uuid,date,date)',
    'execute'
  ),
  'anon no debe crear transacciones'
);
select public._test_assert(
  has_function_privilege(
    'authenticated',
    'public.create_transaction(uuid,public.transaction_kind,public.transaction_modality,uuid,date,date)',
    'execute'
  ),
  'authenticated debe crear transacciones'
);
select public._test_assert(
  not has_function_privilege(
    'authenticated', 'public.expire_stale_transactions()', 'execute'
  ),
  'authenticated no debe ejecutar la expiración de cron'
);
select public._test_assert(
  not has_function_privilege(
    'authenticated', 'public.apply_no_return_penalties()', 'execute'
  ),
  'authenticated no debe ejecutar sanciones masivas'
);
select public._test_assert(
  not has_function_privilege(
    'authenticated', 'public.apply_no_return_penalty(uuid)', 'execute'
  ),
  'authenticated no debe aplicar sanciones directamente'
);
select public._test_assert(
  not has_function_privilege(
    'authenticated', 'public.publish_due_ratings()', 'execute'
  ),
  'authenticated no debe publicar calificaciones'
);
select public._test_assert(
  has_function_privilege(
    'service_role', 'public.expire_stale_transactions()', 'execute'
  ),
  'service_role debe ejecutar la expiración de cron'
);
select public._test_assert(
  has_function_privilege(
    'service_role', 'public.apply_no_return_penalties()', 'execute'
  ),
  'service_role debe ejecutar las sanciones masivas'
);
select public._test_assert(
  not has_function_privilege(
    'anon', 'public.reverse_no_return_penalty(uuid,text)', 'execute'
  ),
  'anon no debe revertir sanciones'
);
select public._test_assert(
  has_function_privilege(
    'authenticated', 'public.reverse_no_return_penalty(uuid,text)', 'execute'
  ),
  'authenticated debe invocar la reversión (protegida por rol)'
);
select public._test_assert(
  not has_function_privilege(
    'anon', 'public.request_no_return_appeal(uuid,text)', 'execute'
  ),
  'anon no debe apelar'
);
select public._test_assert(
  has_function_privilege(
    'authenticated', 'public.request_no_return_appeal(uuid,text)', 'execute'
  ),
  'authenticated debe apelar'
);
select public._test_assert(
  not has_function_privilege(
    'anon', 'public.create_transaction_group(jsonb,uuid)', 'execute'
  ),
  'anon no debe usar el carrito'
);
select public._test_assert(
  has_function_privilege(
    'authenticated', 'public.create_transaction_group(jsonb,uuid)', 'execute'
  ),
  'authenticated debe usar el carrito'
);
select public._test_assert(
  has_function_privilege(
    'authenticated', 'public.get_no_return_dossier(uuid)', 'execute'
  ),
  'authenticated debe abrir el expediente (protegido por rol)'
);

-- 4. RLS de perfiles e identidad.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select public._test_assert(
  (select count(*) from public.profiles
    where id = '9a000000-0000-4000-8000-000000000001') = 1,
  'el cliente debe verse a sí mismo'
);
select public._test_assert(
  (select count(*) from public.profiles
    where id = '9a000000-0000-4000-8000-000000000002') = 0,
  'el cliente no debe ver el perfil del propietario'
);
select public._test_assert(
  (select count(*) from public.identity_documents
    where profile_id = '9a000000-0000-4000-8000-000000000001') = 1,
  'el cliente debe ver su propio carnet'
);
select public._test_assert(
  (select count(*) from public.payout_accounts
    where owner_id = '9a000000-0000-4000-8000-000000000002') = 0,
  'el cliente no debe ver los datos bancarios del propietario'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select public._test_assert(
  (select count(*) from public.profiles
    where id = '9a000000-0000-4000-8000-000000000001') = 0,
  'el propietario no debe ver el perfil del cliente'
);
select public._test_assert(
  (select count(*) from public.identity_documents
    where profile_id = '9a000000-0000-4000-8000-000000000001') = 0,
  'el propietario no debe leer el carnet del cliente directamente'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public._test_assert(
  (select count(*) from public.profiles
    where id in (
      '9a000000-0000-4000-8000-000000000001',
      '9a000000-0000-4000-8000-000000000002'
    )) = 2,
  'el superusuario debe ver todos los perfiles'
);
select public._test_assert(
  (select count(*) from public.identity_documents
    where profile_id = '9a000000-0000-4000-8000-000000000001') = 1,
  'el superusuario debe ver el carnet del cliente'
);

-- 5. Ciclo de no devolución: crear, reportar, apelar, expediente y revertir.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select set_config(
  'test.tx1',
  public.create_transaction(
    '9a000000-0000-4000-8000-000000000020',
    'arriendo',
    'reserva',
    '9a000000-0000-4000-8000-000000000010',
    current_date - 10,
    current_date - 10
  )::text,
  true
);

reset role;
update public.transactions
set status = 'arrendada'
where id = current_setting('test.tx1')::uuid;

-- El cliente no puede reportar la no devolución.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
do $$
declare
  v_message text;
begin
  begin
    perform public.report_no_return(
      current_setting('test.tx1')::uuid,
      'Intento del cliente'
    );
    raise exception 'FALLO: el cliente pudo reportar la no devolución';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'Solo el propietario puede reportar la no devolución' then
    raise exception 'FALLO: mensaje inesperado al reportar: %', v_message;
  end if;
end;
$$;

-- El propietario reporta la no devolución.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select public.report_no_return(
  current_setting('test.tx1')::uuid,
  'No devolvió el traje de prueba'
);

reset role;
select public._test_assert(
  (select no_return_reported_at is not null
    from public.transactions where id = current_setting('test.tx1')::uuid),
  'el reporte de no devolución debe quedar registrado'
);
select public._test_assert(
  (select status = 'bloqueado'
    from public.profiles where id = '9a000000-0000-4000-8000-000000000001'),
  'el cliente debe quedar bloqueado tras el reporte'
);

-- El cliente apela.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select public.request_no_return_appeal(
  current_setting('test.tx1')::uuid,
  'Devolví el traje el mismo día; el reporte es erróneo'
);
select public._test_assert(
  (select appeal_requested_at is not null
    from public.transactions where id = current_setting('test.tx1')::uuid),
  'la apelación debe quedar registrada'
);

-- Una segunda apelación se rechaza.
do $$
declare
  v_message text;
begin
  begin
    perform public.request_no_return_appeal(
      current_setting('test.tx1')::uuid,
      'Segunda apelación'
    );
    raise exception 'FALLO: se permitió una segunda apelación';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'La apelación ya fue enviada' then
    raise exception 'FALLO: mensaje inesperado en la segunda apelación: %', v_message;
  end if;
end;
$$;

-- El cliente no puede abrir el expediente.
do $$
declare
  v_message text;
begin
  begin
    perform public.get_no_return_dossier(current_setting('test.tx1')::uuid);
    raise exception 'FALLO: el cliente pudo abrir el expediente';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'No puedes ver el expediente de esta transacción' then
    raise exception 'FALLO: mensaje inesperado del expediente: %', v_message;
  end if;
end;
$$;

-- El propietario y el superusuario pueden abrir el expediente.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select public._test_assert(
  (
    public.get_no_return_dossier(current_setting('test.tx1')::uuid)
      -> 'client' ->> 'id'
  ) = '9a000000-0000-4000-8000-000000000001',
  'el propietario debe ver los datos del cliente en el expediente'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public._test_assert(
  (
    public.get_no_return_dossier(current_setting('test.tx1')::uuid)
      -> 'client' ->> 'id'
  ) = '9a000000-0000-4000-8000-000000000001',
  'el superusuario debe ver el expediente'
);

-- El propietario no puede revertir la sanción.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
do $$
declare
  v_message text;
begin
  begin
    perform public.reverse_no_return_penalty(
      current_setting('test.tx1')::uuid,
      'Intento del propietario'
    );
    raise exception 'FALLO: el propietario pudo revertir la sanción';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'Solo un superusuario puede revertir la sanción' then
    raise exception 'FALLO: mensaje inesperado al revertir: %', v_message;
  end if;
end;
$$;

-- El superusuario revierte.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public.reverse_no_return_penalty(
  current_setting('test.tx1')::uuid,
  'Reporte erróneo confirmado'
);

reset role;
select public._test_assert(
  (select penalty_reversed_at is not null
    from public.transactions where id = current_setting('test.tx1')::uuid),
  'la reversión debe quedar registrada'
);
select public._test_assert(
  (select status = 'validado'
    from public.profiles where id = '9a000000-0000-4000-8000-000000000001'),
  'el cliente debe desbloquearse al revertir'
);
select public._test_assert(
  (select blocked_at is null and block_reason is null
    from public.profiles where id = '9a000000-0000-4000-8000-000000000001'),
  'el bloqueo debe limpiarse al revertir'
);
select public._test_assert(
  (select count(*) from public.admin_audit
    where action = 'solicitar_apelacion_no_devolucion'
      and entity_id = current_setting('test.tx1')) = 1,
  'la apelación debe quedar auditada'
);
select public._test_assert(
  (select count(*) from public.admin_audit
    where action = 'revertir_sancion_no_devolucion'
      and entity_id = current_setting('test.tx1')) = 1,
  'la reversión debe quedar auditada'
);
select public._test_assert(
  (select count(*) from public.notifications
    where type = 'apelacion_no_devolucion'
      and profile_id = '9a000000-0000-4000-8000-000000000003') = 1,
  'el superusuario debe recibir la notificación de apelación'
);
select public._test_assert(
  (select count(*) from public.notifications
    where type = 'sancion_revertida'
      and profile_id = '9a000000-0000-4000-8000-000000000001') = 1,
  'el cliente debe recibir la notificación de reversión'
);

-- Revertir impide la sanción automática futura.
update public.transactions
set no_return_reported_at = now() - interval '73 hours'
where id = current_setting('test.tx1')::uuid;

-- Simula el cron: sin usuario autenticado.
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select public.apply_no_return_penalties();

select public._test_assert(
  (select penalty_applied_at is null
    from public.transactions where id = current_setting('test.tx1')::uuid),
  'una sanción revertida no debe aplicarse a las 72 horas'
);
select public._test_assert(
  (select status = 'validado'
    from public.profiles where id = '9a000000-0000-4000-8000-000000000001'),
  'el cliente debe seguir desbloqueado tras el cron'
);

-- 6. Carrito multi-traje y visibilidad entre terceros.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
select set_config(
  'test.tx2',
  public.create_transaction_group(
    jsonb_build_array(
      jsonb_build_object(
        'costume_id', '9a000000-0000-4000-8000-000000000021',
        'kind', 'arriendo',
        'modality', 'reserva',
        'event_id', '9a000000-0000-4000-8000-000000000011',
        'delivery_date', (current_date + 30)::text,
        'return_date', (current_date + 30)::text
      )
    ),
    '9a000000-0000-4000-8000-000000000030'
  ) -> 'transaction_ids' ->> 0,
  true
);
select public._test_assert(
  (select cart_group_id = '9a000000-0000-4000-8000-000000000030'
    from public.transactions where id = current_setting('test.tx2')::uuid),
  'el carrito debe asignar cart_group_id'
);

-- Reintento idempotente: no duplica.
select public.create_transaction_group(
  jsonb_build_array(
    jsonb_build_object(
      'costume_id', '9a000000-0000-4000-8000-000000000021',
      'kind', 'arriendo',
      'modality', 'reserva',
      'event_id', '9a000000-0000-4000-8000-000000000011',
      'delivery_date', (current_date + 30)::text,
      'return_date', (current_date + 30)::text
    )
  ),
  '9a000000-0000-4000-8000-000000000030'
);
select public._test_assert(
  (select count(*) from public.transactions
    where cart_group_id = '9a000000-0000-4000-8000-000000000030') = 1,
  'el reintento del carrito no debe duplicar transacciones'
);

-- Un tercero no ve la transacción del carrito.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select public._test_assert(
  (select count(*) from public.transactions
    where id = current_setting('test.tx2')::uuid) = 0,
  'un cliente ajeno no debe ver la transacción del carrito'
);
select public._test_assert(
  (select count(*) from public.transaction_payments
    where transaction_id = current_setting('test.tx2')::uuid) = 0,
  'un cliente ajeno no debe ver los pagos del carrito'
);

-- El cliente del carrito no ve la transacción de no devolución.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
select public._test_assert(
  (select count(*) from public.transactions
    where id = current_setting('test.tx1')::uuid) = 0,
  'el cliente del carrito no debe ver la transacción ajena'
);

-- Un cliente ajeno no puede apelar la transacción del carrito.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
do $$
declare
  v_message text;
begin
  begin
    perform public.request_no_return_appeal(
      current_setting('test.tx2')::uuid,
      'Apelación de un tercero'
    );
    raise exception 'FALLO: un tercero pudo apelar';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'Solo el cliente puede apelar la sanción' then
    raise exception 'FALLO: mensaje inesperado en la apelación ajena: %', v_message;
  end if;
end;
$$;

-- Carrito vacío.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
do $$
declare
  v_message text;
begin
  begin
    perform public.create_transaction_group(
      '[]'::jsonb,
      '9a000000-0000-4000-8000-000000000031'
    );
    raise exception 'FALLO: se permitió un carrito vacío';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'El carrito está vacío' then
    raise exception 'FALLO: mensaje inesperado del carrito vacío: %', v_message;
  end if;
end;
$$;

-- Un grupo ajeno no se puede reutilizar.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
do $$
declare
  v_message text;
begin
  begin
    perform public.create_transaction_group(
      jsonb_build_array(
        jsonb_build_object(
          'costume_id', '9a000000-0000-4000-8000-000000000021',
          'kind', 'arriendo',
          'modality', 'reserva',
          'event_id', '9a000000-0000-4000-8000-000000000011',
          'delivery_date', (current_date + 30)::text,
          'return_date', (current_date + 30)::text
        )
      ),
      '9a000000-0000-4000-8000-000000000030'
    );
    raise exception 'FALLO: otro usuario pudo reutilizar el grupo';
  exception when others then
    v_message := sqlerrm;
  end;

  if v_message <> 'El grupo de solicitud no te pertenece' then
    raise exception 'FALLO: mensaje inesperado del grupo ajeno: %', v_message;
  end if;
end;
$$;

-- 7. Notificaciones y auditoría no se filtran entre usuarios.
select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select public._test_assert(
  (select count(*) from public.notifications
    where profile_id = '9a000000-0000-4000-8000-000000000002') = 0,
  'el cliente no debe ver notificaciones del propietario'
);
select public._test_assert(
  (select count(*) from public.admin_audit) = 0,
  'el cliente no debe ver la auditoría'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public._test_assert(
  (select count(*) from public.admin_audit
    where entity_id = current_setting('test.tx1')) >= 2,
  'el superusuario debe ver la auditoría de la transacción'
);

reset role;

rollback;

-- Resultado esperado: la ejecución termina sin errores y el ROLLBACK deja la
-- base exactamente como estaba.
