-- Fase 3: publicación de trajes y catálogo público.

create or replace function public.is_owner_suspended(p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.commission_debts
    where owner_id = p_owner_id
      and status = 'pendiente'
      and due_at < now()
  );
$$;

create or replace function public.create_costume(
  p_id uuid,
  p_category public.costume_category,
  p_suit_size public.suit_size,
  p_shoe_size smallint,
  p_grouping text,
  p_year smallint,
  p_includes_bells boolean,
  p_accessories jsonb,
  p_description text,
  p_condition text,
  p_rental_price integer,
  p_sale_price integer,
  p_is_for_rent boolean,
  p_is_for_sale boolean,
  p_sale_delivery_date date,
  p_event_ids uuid[],
  p_image_paths text[]
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_event_count integer;
  i integer;
begin
  if v_owner_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  if not public.is_validated() then
    raise exception 'Tu cuenta debe estar validada';
  end if;

  select * into v_profile from public.profiles where id = v_owner_id;
  if v_profile.role not in ('propietario', 'superusuario') then
    raise exception 'Solo un propietario puede publicar trajes';
  end if;

  if v_profile.role = 'propietario' and not exists (
    select 1 from public.payout_accounts where owner_id = v_owner_id
  ) then
    raise exception 'Debes registrar tus datos bancarios antes de publicar';
  end if;

  if public.is_owner_suspended(v_owner_id) then
    raise exception 'Tienes una deuda de comisión pendiente';
  end if;

  if nullif(trim(p_grouping), '') is null then
    raise exception 'La agrupación es obligatoria';
  end if;

  if p_image_paths is null or cardinality(p_image_paths) < 3 or cardinality(p_image_paths) > 6 then
    raise exception 'Debes subir entre 3 y 6 imágenes';
  end if;

  if p_event_ids is null then
    p_event_ids := '{}'::uuid[];
  end if;

  select count(*) into v_event_count
  from public.events
  where id = any(p_event_ids)
    and status = 'aprobado'
    and archived_at is null;

  if v_event_count <> cardinality(p_event_ids) then
    raise exception 'Todos los eventos deben estar aprobados';
  end if;

  if p_category = 'warmi' and p_includes_bells then
    raise exception 'Los trajes warmi no incluyen cascabeles';
  end if;

  insert into public.costumes (
    id, owner_id, category, suit_size, shoe_size, grouping, year,
    includes_bells, accessories, description, condition,
    rental_price, sale_price, is_for_rent, is_for_sale, sale_delivery_date,
    rental_status, sale_status
  ) values (
    p_id, v_owner_id, p_category, p_suit_size, p_shoe_size, trim(p_grouping), p_year,
    p_includes_bells, coalesce(p_accessories, '{}'::jsonb), nullif(trim(p_description), ''),
    nullif(trim(p_condition), ''), coalesce(p_rental_price, 0), p_sale_price,
    coalesce(p_is_for_rent, true), coalesce(p_is_for_sale, false), p_sale_delivery_date,
    'disponible',
    case when coalesce(p_is_for_sale, false) then 'en_venta'::public.sale_status else 'no_en_venta'::public.sale_status end
  );

  for i in 1..cardinality(p_image_paths) loop
    insert into public.costume_images (costume_id, storage_path, position)
    values (p_id, p_image_paths[i], i);
  end loop;

  insert into public.costume_events (costume_id, event_id)
  select p_id, unnest(p_event_ids)
  on conflict do nothing;

  perform public.log_admin_action(
    'crear_traje',
    'costume',
    p_id::text,
    null,
    jsonb_build_object(
      'category', p_category,
      'suit_size', p_suit_size,
      'shoe_size', p_shoe_size,
      'grouping', p_grouping,
      'rental_price', p_rental_price,
      'sale_price', p_sale_price
    ),
    null
  );
end;
$$;

create or replace function public.update_costume(
  p_id uuid,
  p_category public.costume_category,
  p_suit_size public.suit_size,
  p_shoe_size smallint,
  p_grouping text,
  p_year smallint,
  p_includes_bells boolean,
  p_accessories jsonb,
  p_description text,
  p_condition text,
  p_rental_price integer,
  p_sale_price integer,
  p_is_for_rent boolean,
  p_is_for_sale boolean,
  p_sale_delivery_date date,
  p_event_ids uuid[] default null,
  p_image_paths text[] default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_id uuid := auth.uid();
  v_costume public.costumes%rowtype;
  v_event_count integer;
  i integer;
begin
  if v_owner_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_costume from public.costumes where id = p_id;
  if not found then
    raise exception 'No existe el traje';
  end if;

  if v_costume.owner_id <> v_owner_id and not public.is_superuser() then
    raise exception 'No puedes editar un traje que no es tuyo';
  end if;

  if exists (
    select 1 from public.transactions
    where costume_id = p_id
      and status not in ('completada', 'rechazada', 'cancelada', 'expirada')
  ) then
    raise exception 'No puedes editar un traje con transacciones activas';
  end if;

  if p_image_paths is not null and (cardinality(p_image_paths) < 3 or cardinality(p_image_paths) > 6) then
    raise exception 'Debes mantener entre 3 y 6 imágenes';
  end if;

  if p_event_ids is not null then
    select count(*) into v_event_count
    from public.events
    where id = any(p_event_ids)
      and status = 'aprobado'
      and archived_at is null;

    if v_event_count <> cardinality(p_event_ids) then
      raise exception 'Todos los eventos deben estar aprobados';
    end if;
  end if;

  update public.costumes
  set category = p_category,
      suit_size = p_suit_size,
      shoe_size = p_shoe_size,
      grouping = trim(p_grouping),
      year = p_year,
      includes_bells = p_includes_bells,
      accessories = coalesce(p_accessories, '{}'::jsonb),
      description = nullif(trim(p_description), ''),
      condition = nullif(trim(p_condition), ''),
      rental_price = coalesce(p_rental_price, 0),
      sale_price = p_sale_price,
      is_for_rent = coalesce(p_is_for_rent, true),
      is_for_sale = coalesce(p_is_for_sale, false),
      sale_delivery_date = p_sale_delivery_date,
      sale_status = case
        when coalesce(p_is_for_sale, false) then 'en_venta'::public.sale_status
        else 'no_en_venta'::public.sale_status
      end
  where id = p_id;

  if p_image_paths is not null then
    delete from public.costume_images where costume_id = p_id;
    for i in 1..cardinality(p_image_paths) loop
      insert into public.costume_images (costume_id, storage_path, position)
      values (p_id, p_image_paths[i], i);
    end loop;
  end if;

  if p_event_ids is not null then
    delete from public.costume_events where costume_id = p_id;
    insert into public.costume_events (costume_id, event_id)
    select p_id, unnest(p_event_ids)
    on conflict do nothing;
  end if;

  perform public.log_admin_action(
    'editar_traje',
    'costume',
    p_id::text,
    jsonb_build_object('grouping', v_costume.grouping, 'rental_price', v_costume.rental_price),
    jsonb_build_object('grouping', p_grouping, 'rental_price', p_rental_price),
    null
  );
end;
$$;

create or replace function public.archive_costume(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_costume public.costumes%rowtype;
begin
  select * into v_costume from public.costumes where id = p_id;
  if not found then
    raise exception 'No existe el traje';
  end if;

  if v_costume.owner_id <> auth.uid() and not public.is_superuser() then
    raise exception 'No puedes archivar un traje que no es tuyo';
  end if;

  if exists (
    select 1 from public.transactions
    where costume_id = p_id
      and status not in ('completada', 'rechazada', 'cancelada', 'expirada')
  ) then
    raise exception 'No puedes archivar un traje con transacciones activas';
  end if;

  update public.costumes
  set archived_at = now(),
      rental_status = 'archivado',
      sale_status = 'archivado'
  where id = p_id;

  perform public.log_admin_action(
    'archivar_traje',
    'costume',
    p_id::text,
    jsonb_build_object('archived_at', v_costume.archived_at),
    jsonb_build_object('archived_at', now()),
    null
  );
end;
$$;

create or replace view public.public_costumes
with (security_invoker = false) as
select
  c.id,
  c.category,
  c.suit_size,
  c.shoe_size,
  c.grouping,
  c.year,
  c.includes_bells,
  c.accessories,
  c.description,
  c.condition,
  c.rental_price,
  c.sale_price,
  c.is_for_rent,
  c.is_for_sale,
  c.sale_delivery_date,
  c.rental_status,
  c.sale_status,
  c.created_at,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object('path', ci.storage_path, 'position', ci.position)
        order by ci.position
      )
      from public.costume_images ci
      where ci.costume_id = c.id
    ),
    '[]'::jsonb
  ) as images,
  coalesce(
    (
      select array_agg(ce.event_id order by ce.event_id)
      from public.costume_events ce
      where ce.costume_id = c.id
    ),
    '{}'::uuid[]
  ) as event_ids
from public.costumes c
where c.archived_at is null
  and c.rental_status <> 'archivado'
  and c.sale_status <> 'archivado'
  and not public.is_owner_suspended(c.owner_id);

grant select on public.public_costumes to anon, authenticated;

revoke all on function public.is_owner_suspended(uuid) from public;
revoke all on function public.is_owner_suspended(uuid) from anon;
revoke all on function public.is_owner_suspended(uuid) from authenticated;

revoke all on function public.create_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) from public;
revoke all on function public.create_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) from anon;
grant execute on function public.create_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) to authenticated;

revoke all on function public.update_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) from public;
revoke all on function public.update_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) from anon;
grant execute on function public.update_costume(uuid, public.costume_category, public.suit_size, smallint, text, smallint, boolean, jsonb, text, text, integer, integer, boolean, boolean, date, uuid[], text[]) to authenticated;

revoke all on function public.archive_costume(uuid) from public;
revoke all on function public.archive_costume(uuid) from anon;
grant execute on function public.archive_costume(uuid) to authenticated;
