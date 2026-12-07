-- Contrato y expediente: copia de identidad del cliente en la transacción
-- y acceso del propietario al expediente de no devolución.

-- 1. Guardar la identidad del cliente al crear la transacción. El contrato se
--    genera después a partir de esta copia comercial y no depende de RLS.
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
    'client', jsonb_build_object(
      'first_name', v_profile.first_name,
      'last_name', v_profile.last_name,
      'rut', v_profile.rut,
      'email', v_profile.email,
      'phone', v_profile.phone
    ),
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

-- 2. Completar la copia en transacciones anteriores a esta migración.
update public.transactions t
set snapshot = coalesce(t.snapshot, '{}'::jsonb) || jsonb_build_object(
  'client', jsonb_build_object(
    'first_name', p.first_name,
    'last_name', p.last_name,
    'rut', p.rut,
    'email', p.email,
    'phone', p.phone
  )
)
from public.profiles p
where p.id = t.client_id
  and not (coalesce(t.snapshot, '{}'::jsonb) ? 'client');

-- 3. Expediente de no devolución para el propietario y los superusuarios.
create or replace function public.get_no_return_dossier(p_transaction_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.transactions%rowtype;
  v_client public.profiles%rowtype;
  v_identity public.identity_documents%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_transaction from public.transactions where id = p_transaction_id;
  if not found then
    raise exception 'No existe la transacción';
  end if;

  if v_transaction.owner_id <> auth.uid() and not public.is_superuser() then
    raise exception 'No puedes ver el expediente de esta transacción';
  end if;

  if v_transaction.no_return_reported_at is null then
    raise exception 'El expediente aún no está disponible';
  end if;

  select * into v_client from public.profiles where id = v_transaction.client_id;
  select * into v_identity
  from public.identity_documents
  where profile_id = v_transaction.client_id;

  return jsonb_build_object(
    'transaction', to_jsonb(v_transaction),
    'client', jsonb_build_object(
      'id', v_client.id,
      'first_name', v_client.first_name,
      'last_name', v_client.last_name,
      'rut', v_client.rut,
      'email', v_client.email,
      'phone', v_client.phone,
      'address', v_client.address,
      'status', v_client.status,
      'block_reason', v_client.block_reason,
      'blocked_at', v_client.blocked_at
    ),
    'identity', case
      when v_identity.id is null then null
      else jsonb_build_object(
        'front_path', v_identity.front_path,
        'back_path', v_identity.back_path,
        'status', v_identity.status,
        'reviewed_at', v_identity.reviewed_at
      )
    end,
    'payments', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'kind', p.kind,
          'amount', p.amount,
          'abono_component', p.abono_component,
          'proof_path', p.proof_path,
          'status', p.status,
          'created_at', p.created_at
        )
        order by p.created_at
      )
      from public.transaction_payments p
      where p.transaction_id = v_transaction.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_no_return_dossier(uuid) from public;
revoke all on function public.get_no_return_dossier(uuid) from anon;
grant execute on function public.get_no_return_dossier(uuid) to authenticated;

-- 4. El propietario puede leer los documentos de identidad del cliente que no
--    devolvió un traje, únicamente para armar el expediente legal.
drop policy if exists identity_documents_no_return_owner_read on storage.objects;

create policy identity_documents_no_return_owner_read
on storage.objects for select to authenticated
using (
  bucket_id = 'identity-documents'
  and exists (
    select 1
    from public.transactions t
    where t.client_id::text = (storage.foldername(name))[1]
      and t.owner_id = auth.uid()
      and t.no_return_reported_at is not null
  )
);
