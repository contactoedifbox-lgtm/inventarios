-- Reasignación automática en conflictos por reprogramación de evento.
--
-- Antes de cancelar un arriendo desplazado, se busca otro traje del mismo
-- propietario con la misma ficha, talla y accesorios, habilitado para el
-- evento y libre en las fechas desplazadas. Si no hay reemplazo, se cancela
-- como antes, liberando el traje y rechazando los pagos pendientes.

create index if not exists costumes_reassignment_idx
on public.costumes (owner_id, category, suit_size, shoe_size, grouping, year)
where archived_at is null;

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
  v_reassigned integer := 0;
  v_loser public.transactions%rowtype;
  v_original public.costumes%rowtype;
  v_alt public.costumes%rowtype;
  v_snapshot_costume jsonb;
  v_category public.costume_category;
  v_suit_size public.suit_size;
  v_shoe_size smallint;
  v_grouping text;
  v_year smallint;
  v_includes_bells boolean;
  v_accessories jsonb;
  v_old_costume uuid;
  v_sale_conflict boolean;
  v_cancel_reason text;
  v_reassigned_ok boolean;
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

    for v_loser in
      select t.*
      from public.transactions t
      where t.event_id = p_event_id
        and t.status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
        and (
          exists (
            select 1
            from public.costumes c
            where c.id = t.costume_id
              and t.return_date is not null
              and c.sale_delivery_date is not null
              and c.sale_delivery_date < t.return_date
          )
          or exists (
            select 1
            from public.transactions t2
            where t2.costume_id = t.costume_id
              and t2.id <> t.id
              and t2.status in ('solicitada', 'en_revision', 'reservada', 'arrendada', 'entregada')
              and t2.delivery_date is not null
              and t2.return_date is not null
              and t.delivery_date is not null
              and t.return_date is not null
              and t2.delivery_date <= t.return_date
              and t.delivery_date <= t2.return_date
              and (
                t2.modifications_count < t.modifications_count
                or (
                  t2.modifications_count = t.modifications_count
                  and t2.created_at < t.created_at
                )
              )
          )
        )
      order by t.created_at, t.id
    loop
      v_reassigned_ok := false;

      select exists (
        select 1
        from public.costumes c
        where c.id = v_loser.costume_id
          and v_loser.return_date is not null
          and c.sale_delivery_date is not null
          and c.sale_delivery_date < v_loser.return_date
      ) into v_sale_conflict;

      -- Solo se reasignan transacciones que aún no fueron entregadas.
      if v_loser.status in ('solicitada', 'en_revision', 'reservada', 'arrendada')
        and v_loser.delivery_date is not null
        and v_loser.return_date is not null then
        select * into v_original
        from public.costumes
        where id = v_loser.costume_id;

        v_snapshot_costume := coalesce(v_loser.snapshot->'costume', '{}'::jsonb);
        v_category := coalesce(
          nullif(v_snapshot_costume->>'category', '')::public.costume_category,
          v_original.category
        );
        v_suit_size := coalesce(
          nullif(v_snapshot_costume->>'suit_size', '')::public.suit_size,
          v_original.suit_size
        );
        v_shoe_size := coalesce(
          nullif(v_snapshot_costume->>'shoe_size', '')::smallint,
          v_original.shoe_size
        );
        v_grouping := coalesce(
          nullif(v_snapshot_costume->>'grouping', ''),
          v_original.grouping
        );
        v_year := coalesce(
          nullif(v_snapshot_costume->>'year', '')::smallint,
          v_original.year
        );
        v_includes_bells := coalesce(
          (v_snapshot_costume->>'includes_bells')::boolean,
          v_original.includes_bells
        );
        v_accessories := coalesce(
          v_snapshot_costume->'accessories',
          v_original.accessories
        );

        select alt.* into v_alt
        from public.costumes alt
        where alt.id <> v_loser.costume_id
          and alt.owner_id = v_loser.owner_id
          and alt.archived_at is null
          and alt.is_for_rent
          and alt.rental_status not in ('no_devuelto', 'bloqueado', 'archivado')
          and alt.sale_status <> 'vendido'
          and alt.category = v_category
          and alt.suit_size = v_suit_size
          and alt.shoe_size = v_shoe_size
          and alt.grouping = v_grouping
          and alt.year = v_year
          and alt.includes_bells = v_includes_bells
          and coalesce(alt.accessories, '{}'::jsonb) = coalesce(v_accessories, '{}'::jsonb)
          and exists (
            select 1
            from public.costume_events ce
            where ce.costume_id = alt.id
              and ce.event_id = p_event_id
          )
          and (
            alt.sale_delivery_date is null
            or alt.sale_delivery_date >= v_loser.return_date
          )
          and not exists (
            select 1
            from public.transactions t2
            where t2.costume_id = alt.id
              and t2.id <> v_loser.id
              and t2.kind = 'arriendo'
              and t2.status in (
                'solicitada', 'en_revision', 'reservada', 'arrendada',
                'entregada', 'no_devuelto'
              )
              and t2.delivery_date is not null
              and t2.return_date is not null
              and t2.delivery_date <= v_loser.return_date
              and v_loser.delivery_date <= t2.return_date
          )
        order by alt.created_at, alt.id
        limit 1;

        if found then
          v_old_costume := v_loser.costume_id;

          update public.transactions
          set costume_id = v_alt.id,
              snapshot = jsonb_set(
                coalesce(snapshot, '{}'::jsonb),
                '{reassignment}',
                jsonb_build_object(
                  'from_costume_id', v_old_costume,
                  'to_costume_id', v_alt.id,
                  'at', now(),
                  'reason', coalesce(
                    nullif(trim(p_reason), ''),
                    'Reprogramación de evento'
                  )
                ),
                true
              )
          where id = v_loser.id;

          perform public.release_costume(v_old_costume);

          if v_alt.rental_status = 'disponible' then
            update public.costumes
            set rental_status = case
              when v_loser.status = 'arrendada'
                then 'arrendado'::public.rental_status
              else 'reservado'::public.rental_status
            end
            where id = v_alt.id;
          end if;

          insert into public.notifications (profile_id, type, payload)
          values
            (
              v_loser.client_id,
              'transaccion_reasignada',
              jsonb_build_object(
                'transaction_id', v_loser.id,
                'from_costume_id', v_old_costume,
                'to_costume_id', v_alt.id,
                'reason', 'Reprogramación de evento'
              )
            ),
            (
              v_loser.owner_id,
              'transaccion_reasignada',
              jsonb_build_object(
                'transaction_id', v_loser.id,
                'from_costume_id', v_old_costume,
                'to_costume_id', v_alt.id,
                'reason', 'Reprogramación de evento'
              )
            );

          perform public.log_admin_action(
            'reasignar_transaccion',
            'transaction',
            v_loser.id::text,
            jsonb_build_object('costume_id', v_old_costume),
            jsonb_build_object('costume_id', v_alt.id),
            coalesce(nullif(trim(p_reason), ''), 'Reprogramación de evento')
          );

          v_reassigned := v_reassigned + 1;
          v_reassigned_ok := true;
        end if;
      end if;

      if not v_reassigned_ok then
        v_cancel_reason := case
          when v_sale_conflict
            then 'Conflicto con fecha de venta por edición del evento'
          else 'Conflicto de fechas por edición del evento'
        end;

        update public.transactions
        set status = 'cancelada',
            cancellation_reason = v_cancel_reason,
            cancelled_by = auth.uid(),
            cancelled_at = now()
        where id = v_loser.id;

        update public.transaction_payments
        set status = 'rechazado'
        where transaction_id = v_loser.id
          and status in ('pendiente', 'en_revision');

        perform public.release_costume(v_loser.costume_id);

        insert into public.notifications (profile_id, type, payload)
        values
          (
            v_loser.client_id,
            'transaccion_cancelada',
            jsonb_build_object(
              'transaction_id', v_loser.id,
              'reason', v_cancel_reason
            )
          ),
          (
            v_loser.owner_id,
            'transaccion_cancelada',
            jsonb_build_object(
              'transaction_id', v_loser.id,
              'reason', v_cancel_reason
            )
          );

        perform public.log_admin_action(
          'cancelar_transaccion_por_evento',
          'transaction',
          v_loser.id::text,
          jsonb_build_object(
            'status', v_loser.status,
            'costume_id', v_loser.costume_id
          ),
          jsonb_build_object(
            'status', 'cancelada',
            'reason', v_cancel_reason
          ),
          p_reason
        );

        v_cancelled := v_cancelled + 1;
      end if;
    end loop;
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
      'transactions_cancelled', v_cancelled,
      'transactions_reassigned', v_reassigned
    ),
    p_reason
  );
end;
$$;
