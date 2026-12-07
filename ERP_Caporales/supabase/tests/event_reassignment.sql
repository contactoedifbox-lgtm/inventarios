-- Pruebas de reasignación automática por reprogramación de evento.
--
-- Ejecutar en el SQL Editor de Supabase. Todo corre dentro de una transacción
-- y termina en ROLLBACK.
--
-- Escenarios:
--   1. Conflicto de fechas con un traje equivalente disponible: reasigna.
--   2. Conflicto de fechas sin reemplazo: cancela y libera.
--   3. Conflicto con la fecha de venta: reasigna a otro traje equivalente.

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

-- 1. Datos de prueba.
insert into auth.users (id, email, raw_user_meta_data, created_at, updated_at)
values
  ('9b000000-0000-4000-8000-000000000001','reassign-client1@test.invalid','{"first_name":"Cliente","last_name":"Uno"}'::jsonb,now(),now()),
  ('9b000000-0000-4000-8000-000000000002','reassign-owner@test.invalid','{"first_name":"Propietario","last_name":"Uno","account_type":"propietario"}'::jsonb,now(),now()),
  ('9b000000-0000-4000-8000-000000000003','reassign-super@test.invalid','{"first_name":"Super","last_name":"Uno"}'::jsonb,now(),now()),
  ('9b000000-0000-4000-8000-000000000004','reassign-client2@test.invalid','{"first_name":"Cliente","last_name":"Dos"}'::jsonb,now(),now());

update public.profiles set status = 'validado', rut = '91000000-1' where id = '9b000000-0000-4000-8000-000000000001';
update public.profiles set status = 'validado', rut = '91000001-2' where id = '9b000000-0000-4000-8000-000000000002';
update public.profiles set status = 'validado', role = 'superusuario', rut = '91000002-3' where id = '9b000000-0000-4000-8000-000000000003';
update public.profiles set status = 'validado', rut = '91000003-4' where id = '9b000000-0000-4000-8000-000000000004';

insert into auth.mfa_factors (
  id, user_id, friendly_name, factor_type, status, created_at, updated_at,
  secret
) values (
  '9b000000-0000-4000-8000-000000000090',
  '9b000000-0000-4000-8000-000000000003',
  'Prueba reasignación',
  'totp',
  'verified',
  now(),
  now(),
  'JBSWY3DPEHPK3PXP'
);

insert into public.events (id, name, place, start_date, end_date, status, requested_by)
values
  ('9b000000-0000-4000-8000-000000000010','Evento reasignación 1','Santiago',current_date + 30,current_date + 30,'aprobado','9b000000-0000-4000-8000-000000000003'),
  ('9b000000-0000-4000-8000-000000000011','Evento reasignación 2','Santiago',current_date + 30,current_date + 30,'aprobado','9b000000-0000-4000-8000-000000000003'),
  ('9b000000-0000-4000-8000-000000000012','Evento reasignación 3','Santiago',current_date + 30,current_date + 30,'aprobado','9b000000-0000-4000-8000-000000000003');

insert into public.costumes (
  id, owner_id, category, suit_size, shoe_size, grouping, year,
  includes_bells, accessories, rental_price, is_for_rent,
  is_for_sale, sale_price, sale_delivery_date, sale_status, rental_status
) values
  (
    '9b000000-0000-4000-8000-000000000020',
    '9b000000-0000-4000-8000-000000000002',
    'macho','M',40,'Agrupación Reasignación',2026,true,'{}'::jsonb,
    30000,true,false,null,null,'no_en_venta','reservado'
  ),
  (
    '9b000000-0000-4000-8000-000000000021',
    '9b000000-0000-4000-8000-000000000002',
    'macho','M',40,'Agrupación Reasignación',2026,true,'{}'::jsonb,
    30000,true,false,null,null,'no_en_venta','disponible'
  ),
  (
    '9b000000-0000-4000-8000-000000000022',
    '9b000000-0000-4000-8000-000000000002',
    'macho','M',40,'Agrupación Reasignación',2026,true,'{}'::jsonb,
    30000,true,false,null,null,'no_en_venta','reservado'
  ),
  (
    '9b000000-0000-4000-8000-000000000023',
    '9b000000-0000-4000-8000-000000000002',
    'macho','M',40,'Agrupación Reasignación',2026,true,'{}'::jsonb,
    30000,true,true,50000,current_date + 29,'reservado_venta','reservado'
  ),
  (
    '9b000000-0000-4000-8000-000000000024',
    '9b000000-0000-4000-8000-000000000002',
    'macho','M',40,'Agrupación Reasignación',2026,true,'{}'::jsonb,
    30000,true,false,null,null,'no_en_venta','disponible'
  );

insert into public.costume_events (costume_id, event_id) values
  ('9b000000-0000-4000-8000-000000000020','9b000000-0000-4000-8000-000000000010'),
  ('9b000000-0000-4000-8000-000000000021','9b000000-0000-4000-8000-000000000010'),
  ('9b000000-0000-4000-8000-000000000022','9b000000-0000-4000-8000-000000000011'),
  ('9b000000-0000-4000-8000-000000000023','9b000000-0000-4000-8000-000000000012'),
  ('9b000000-0000-4000-8000-000000000024','9b000000-0000-4000-8000-000000000012');

select set_config(
  'test.snapshot',
  '{"costume":{"category":"macho","suit_size":"M","shoe_size":40,"grouping":"Agrupación Reasignación","year":2026,"includes_bells":true,"accessories":{}},"terms_version":"test"}'::text,
  true
);

insert into public.transactions (
  id, kind, modality, client_id, owner_id, costume_id, event_id, status,
  total_amount, abono_amount, balance_amount, delivery_date, return_date,
  original_delivery_date, original_return_date, modifications_count,
  snapshot, created_at, expires_at
) values
  (
    '9b000000-0000-4000-8000-000000000030',
    'arriendo','reserva',
    '9b000000-0000-4000-8000-000000000001',
    '9b000000-0000-4000-8000-000000000002',
    '9b000000-0000-4000-8000-000000000020',
    '9b000000-0000-4000-8000-000000000010',
    'reservada',30000,10000,20000,
    current_date + 30,current_date + 30,
    current_date + 30,current_date + 30,0,
    current_setting('test.snapshot')::jsonb,
    now() - interval '2 hours',now() + interval '72 hours'
  ),
  (
    '9b000000-0000-4000-8000-000000000031',
    'arriendo','reserva',
    '9b000000-0000-4000-8000-000000000004',
    '9b000000-0000-4000-8000-000000000002',
    '9b000000-0000-4000-8000-000000000020',
    '9b000000-0000-4000-8000-000000000010',
    'reservada',30000,10000,20000,
    current_date + 30,current_date + 30,
    current_date + 30,current_date + 30,1,
    current_setting('test.snapshot')::jsonb,
    now() - interval '1 hour',now() + interval '72 hours'
  ),
  (
    '9b000000-0000-4000-8000-000000000032',
    'arriendo','reserva',
    '9b000000-0000-4000-8000-000000000001',
    '9b000000-0000-4000-8000-000000000002',
    '9b000000-0000-4000-8000-000000000022',
    '9b000000-0000-4000-8000-000000000011',
    'reservada',30000,10000,20000,
    current_date + 30,current_date + 30,
    current_date + 30,current_date + 30,0,
    current_setting('test.snapshot')::jsonb,
    now() - interval '2 hours',now() + interval '72 hours'
  ),
  (
    '9b000000-0000-4000-8000-000000000033',
    'arriendo','reserva',
    '9b000000-0000-4000-8000-000000000004',
    '9b000000-0000-4000-8000-000000000002',
    '9b000000-0000-4000-8000-000000000022',
    '9b000000-0000-4000-8000-000000000011',
    'reservada',30000,10000,20000,
    current_date + 30,current_date + 30,
    current_date + 30,current_date + 30,1,
    current_setting('test.snapshot')::jsonb,
    now() - interval '1 hour',now() + interval '72 hours'
  ),
  (
    '9b000000-0000-4000-8000-000000000034',
    'arriendo','reserva',
    '9b000000-0000-4000-8000-000000000001',
    '9b000000-0000-4000-8000-000000000002',
    '9b000000-0000-4000-8000-000000000023',
    '9b000000-0000-4000-8000-000000000012',
    'reservada',30000,10000,20000,
    current_date + 30,current_date + 30,
    current_date + 30,current_date + 30,0,
    current_setting('test.snapshot')::jsonb,
    now() - interval '1 hour',now() + interval '72 hours'
  );

insert into public.transaction_payments (
  transaction_id, kind, amount, abono_component, proof_path, status
) values
  ('9b000000-0000-4000-8000-000000000030','abono',10000,10000,'','pendiente'),
  ('9b000000-0000-4000-8000-000000000031','abono',10000,10000,'','pendiente'),
  ('9b000000-0000-4000-8000-000000000032','abono',10000,10000,'','pendiente'),
  ('9b000000-0000-4000-8000-000000000033','abono',10000,10000,'','pendiente'),
  ('9b000000-0000-4000-8000-000000000034','abono',10000,10000,'','pendiente');

-- 2. Escenario 1: conflicto de fechas con reemplazo disponible.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public.update_event(
  '9b000000-0000-4000-8000-000000000010',
  'Evento reasignación 1 reprogramado',
  'Santiago',
  current_date + 31,
  current_date + 31,
  'Reprogramación de prueba',
  'Cambio de fecha del evento'
);
reset role;

select public._test_assert(
  (select costume_id = '9b000000-0000-4000-8000-000000000021'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000031'),
  'la transacción perdedora debe reasignarse al traje equivalente'
);
select public._test_assert(
  (select status = 'reservada'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000031'),
  'la transacción reasignada debe seguir reservada'
);
select public._test_assert(
  (select costume_id = '9b000000-0000-4000-8000-000000000020'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000030'),
  'la transacción ganadora debe conservar su traje'
);
select public._test_assert(
  (
    select snapshot->'reassignment'->>'to_costume_id'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000031'
  ) = '9b000000-0000-4000-8000-000000000021',
  'la reasignación debe quedar en el snapshot'
);
select public._test_assert(
  (select rental_status = 'reservado'
    from public.costumes where id = '9b000000-0000-4000-8000-000000000021'),
  'el traje reasignado debe quedar reservado'
);
select public._test_assert(
  (
    select count(*) from public.notifications
    where type = 'transaccion_reasignada'
      and payload->>'transaction_id' = '9b000000-0000-4000-8000-000000000031'
  ) = 2,
  'las dos partes deben recibir la notificación de reasignación'
);
select public._test_assert(
  (
    select count(*) from public.admin_audit
    where action = 'reasignar_transaccion'
      and entity_id = '9b000000-0000-4000-8000-000000000031'
  ) = 1,
  'la reasignación debe quedar auditada'
);
select public._test_assert(
  (
    select (after->>'transactions_reassigned')::integer
    from public.admin_audit
    where action = 'editar_evento'
      and entity_id = '9b000000-0000-4000-8000-000000000010'
    order by created_at desc limit 1
  ) = 1,
  'la auditoría del evento debe contar una reasignación'
);

-- 3. Escenario 2: conflicto de fechas sin reemplazo.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public.update_event(
  '9b000000-0000-4000-8000-000000000011',
  'Evento reasignación 2 reprogramado',
  'Santiago',
  current_date + 31,
  current_date + 31,
  'Reprogramación de prueba',
  'Cambio de fecha del evento'
);
reset role;

select public._test_assert(
  (select status = 'cancelada'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000033'),
  'sin reemplazo, la transacción perdedora debe cancelarse'
);
select public._test_assert(
  (
    select cancellation_reason like 'Conflicto de fechas%'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000033'
  ),
  'la cancelación debe indicar el conflicto de fechas'
);
select public._test_assert(
  (select status = 'rechazado'
    from public.transaction_payments
    where transaction_id = '9b000000-0000-4000-8000-000000000033'),
  'los pagos pendientes de la transacción cancelada deben rechazarse'
);
select public._test_assert(
  (select status = 'reservada'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000032'),
  'la transacción ganadora debe seguir reservada'
);
select public._test_assert(
  (
    select count(*) from public.notifications
    where type = 'transaccion_cancelada'
      and payload->>'transaction_id' = '9b000000-0000-4000-8000-000000000033'
  ) = 2,
  'las dos partes deben recibir la notificación de cancelación'
);
select public._test_assert(
  (
    select count(*) from public.admin_audit
    where action = 'cancelar_transaccion_por_evento'
      and entity_id = '9b000000-0000-4000-8000-000000000033'
  ) = 1,
  'la cancelación debe quedar auditada'
);
select public._test_assert(
  (
    select (after->>'transactions_cancelled')::integer
    from public.admin_audit
    where action = 'editar_evento'
      and entity_id = '9b000000-0000-4000-8000-000000000011'
    order by created_at desc limit 1
  ) = 1,
  'la auditoría del evento debe contar una cancelación'
);

-- 4. Escenario 3: conflicto con la fecha de venta.
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select public.update_event(
  '9b000000-0000-4000-8000-000000000012',
  'Evento reasignación 3 reprogramado',
  'Santiago',
  current_date + 31,
  current_date + 31,
  'Reprogramación de prueba',
  'Cambio de fecha del evento'
);
reset role;

select public._test_assert(
  (select costume_id = '9b000000-0000-4000-8000-000000000024'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000034'),
  'el conflicto con la venta debe resolverse reasignando el arriendo'
);
select public._test_assert(
  (select status = 'reservada'
    from public.transactions where id = '9b000000-0000-4000-8000-000000000034'),
  'la transacción reasignada por venta debe seguir reservada'
);
select public._test_assert(
  (select rental_status = 'reservado'
    from public.costumes where id = '9b000000-0000-4000-8000-000000000024'),
  'el traje de reemplazo debe quedar reservado'
);
select public._test_assert(
  (
    select count(*) from public.admin_audit
    where action = 'reasignar_transaccion'
      and entity_id = '9b000000-0000-4000-8000-000000000034'
  ) = 1,
  'la reasignación por venta debe quedar auditada'
);

rollback;

-- Resultado esperado: la ejecución termina sin errores y el ROLLBACK deja la
-- base exactamente como estaba.
