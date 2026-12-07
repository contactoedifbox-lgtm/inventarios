-- Carrito multi-traje: crea varias transacciones independientes bajo un mismo
-- grupo de solicitud, de forma atómica e idempotente.

create index if not exists transactions_cart_group_id_idx
on public.transactions (cart_group_id)
where cart_group_id is not null;

create or replace function public.create_transaction_group(
  p_items jsonb,
  p_cart_group_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_client_id uuid := auth.uid();
  v_item jsonb;
  v_transaction_id uuid;
  v_ids jsonb := '[]'::jsonb;
  v_existing_ids jsonb;
  v_count integer;
begin
  if v_client_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  if p_cart_group_id is null then
    raise exception 'Falta el identificador del grupo de solicitud';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'El carrito no es válido';
  end if;

  v_count := jsonb_array_length(p_items);
  if v_count = 0 then
    raise exception 'El carrito está vacío';
  end if;
  if v_count > 20 then
    raise exception 'El carrito admite hasta 20 trajes';
  end if;

  -- Serializa reintentos del mismo grupo para no duplicar transacciones.
  perform pg_advisory_xact_lock(hashtextextended(p_cart_group_id::text, 0));

  select coalesce(jsonb_agg(id order by created_at), '[]'::jsonb)
  into v_existing_ids
  from public.transactions
  where cart_group_id = p_cart_group_id;

  if jsonb_array_length(v_existing_ids) > 0 then
    if exists (
      select 1
      from public.transactions
      where cart_group_id = p_cart_group_id
        and client_id <> v_client_id
    ) then
      raise exception 'El grupo de solicitud no te pertenece';
    end if;

    return jsonb_build_object(
      'cart_group_id', p_cart_group_id,
      'transaction_ids', v_existing_ids
    );
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_transaction_id := public.create_transaction(
      (v_item->>'costume_id')::uuid,
      (v_item->>'kind')::public.transaction_kind,
      (v_item->>'modality')::public.transaction_modality,
      nullif(v_item->>'event_id', '')::uuid,
      nullif(v_item->>'delivery_date', '')::date,
      nullif(v_item->>'return_date', '')::date
    );

    update public.transactions
    set cart_group_id = p_cart_group_id
    where id = v_transaction_id;

    v_ids := v_ids || jsonb_build_array(v_transaction_id);
  end loop;

  return jsonb_build_object(
    'cart_group_id', p_cart_group_id,
    'transaction_ids', v_ids
  );
end;
$$;

revoke all on function public.create_transaction_group(jsonb, uuid) from public;
revoke all on function public.create_transaction_group(jsonb, uuid) from anon;
grant execute on function public.create_transaction_group(jsonb, uuid) to authenticated;
