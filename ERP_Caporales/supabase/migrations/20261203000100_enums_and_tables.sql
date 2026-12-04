-- ERP Caporales — enums y tablas base
-- Todos los montos están en CLP enteros.

create extension if not exists pgcrypto;

create type public.user_role as enum ('cliente', 'propietario', 'superusuario');
create type public.account_status as enum ('pendiente', 'validado', 'rechazado', 'bloqueado', 'inactivo');
create type public.identity_status as enum ('pendiente', 'aprobado', 'rechazado');
create type public.event_status as enum ('pendiente', 'aprobado', 'rechazado', 'archivado');
create type public.costume_category as enum ('macho', 'machona', 'warmi');
create type public.suit_size as enum ('S', 'S-M', 'M', 'M-L', 'L', 'L-XL', 'XL');
create type public.rental_status as enum ('disponible', 'reservado', 'arrendado', 'no_devuelto', 'bloqueado', 'archivado');
create type public.sale_status as enum ('no_en_venta', 'en_venta', 'reservado_venta', 'vendido', 'archivado');
create type public.transaction_kind as enum ('arriendo', 'venta');
create type public.transaction_modality as enum ('reserva', 'total');
create type public.transaction_status as enum (
  'solicitada', 'en_revision', 'reservada', 'arrendada', 'vendida',
  'entregada', 'completada', 'rechazada', 'cancelada', 'expirada', 'no_devuelto'
);
create type public.payment_kind as enum ('abono', 'saldo', 'pago_total');
create type public.payment_status as enum ('pendiente', 'en_revision', 'confirmado', 'rechazado');
create type public.commission_kind as enum ('arriendo', 'venta', 'cancelacion');
create type public.commission_status as enum ('pendiente', 'pagada', 'anulada', 'acreditada');
create type public.rating_direction as enum ('cliente_a_propietario', 'propietario_a_cliente');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  rut text,
  address text,
  phone text,
  role public.user_role not null default 'cliente',
  is_master boolean not null default false,
  status public.account_status not null default 'pendiente',
  validated_by uuid references public.profiles (id) on delete set null,
  validated_at timestamptz,
  rejection_reason text,
  blocked_at timestamptz,
  block_reason text,
  unblocked_at timestamptz,
  consent_at timestamptz,
  terms_version text,
  privacy_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_email_key on public.profiles (lower(email));
create unique index profiles_rut_key on public.profiles (rut) where rut is not null;
create unique index profiles_one_master on public.profiles ((is_master)) where is_master;

create table public.identity_documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  front_path text not null,
  back_path text not null,
  status public.identity_status not null default 'pendiente',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payout_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  bank_name text not null,
  account_type text not null,
  account_number text not null,
  holder_name text not null,
  holder_rut text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  place text not null,
  start_date date not null,
  end_date date not null,
  description text,
  status public.event_status not null default 'pendiente',
  requested_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint events_dates_check check (end_date >= start_date)
);

create table public.costumes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  category public.costume_category not null,
  suit_size public.suit_size not null,
  shoe_size smallint not null check (shoe_size between 35 and 46),
  grouping text not null,
  year smallint not null check (year between 1900 and 2100),
  includes_bells boolean not null default false,
  accessories jsonb not null default '{}'::jsonb,
  description text,
  condition text,
  rental_price integer not null default 0 check (rental_price >= 0),
  sale_price integer check (sale_price >= 10000),
  is_for_rent boolean not null default true,
  is_for_sale boolean not null default false,
  sale_delivery_date date,
  rental_status public.rental_status not null default 'disponible',
  sale_status public.sale_status not null default 'no_en_venta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint costumes_rent_price_check check (not is_for_rent or rental_price > 0),
  constraint costumes_sale_fields_check check (not is_for_sale or (sale_price is not null and sale_delivery_date is not null)),
  constraint costumes_warmi_accessories_check check (category = 'warmi' or accessories = '{}'::jsonb),
  constraint costumes_warmi_bells_check check (category <> 'warmi' or includes_bells = false)
);

create index costumes_owner_id_idx on public.costumes (owner_id);
create index costumes_public_idx on public.costumes (is_for_rent, is_for_sale, archived_at);

create table public.costume_images (
  id uuid primary key default gen_random_uuid(),
  costume_id uuid not null references public.costumes (id) on delete cascade,
  storage_path text not null,
  position smallint not null check (position between 1 and 6),
  alt_text text,
  created_at timestamptz not null default now(),
  unique (costume_id, position)
);

create index costume_images_costume_id_idx on public.costume_images (costume_id);

create table public.costume_events (
  costume_id uuid not null references public.costumes (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (costume_id, event_id)
);

create index costume_events_event_id_idx on public.costume_events (event_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  kind public.transaction_kind not null,
  modality public.transaction_modality not null,
  client_id uuid not null references public.profiles (id),
  owner_id uuid not null references public.profiles (id),
  costume_id uuid not null references public.costumes (id),
  event_id uuid references public.events (id),
  cart_group_id uuid,
  status public.transaction_status not null default 'solicitada',
  total_amount integer not null check (total_amount > 0),
  abono_amount integer not null default 10000 check (abono_amount > 0),
  balance_amount integer not null default 0 check (balance_amount >= 0),
  delivery_date date,
  return_date date,
  original_delivery_date date,
  original_return_date date,
  modifications_count integer not null default 0 check (modifications_count >= 0),
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  delivered_at timestamptz,
  returned_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid references public.profiles (id),
  rejection_reason text,
  expires_at timestamptz,
  no_return_reported_at timestamptz,
  no_return_notified_at timestamptz,
  penalty_applied_at timestamptz,
  constraint transactions_distinct_parties_check check (client_id <> owner_id),
  constraint transactions_amounts_check check (total_amount >= abono_amount and total_amount >= balance_amount),
  constraint transactions_event_check check ((kind = 'arriendo' and event_id is not null) or kind = 'venta')
);

create index transactions_client_id_idx on public.transactions (client_id);
create index transactions_owner_id_idx on public.transactions (owner_id);
create index transactions_costume_id_idx on public.transactions (costume_id);
create index transactions_status_idx on public.transactions (status);

create table public.transaction_payments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  kind public.payment_kind not null,
  amount integer not null check (amount > 0),
  abono_component integer not null default 0 check (abono_component >= 0 and abono_component <= amount),
  proof_path text not null,
  status public.payment_status not null default 'en_revision',
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index transaction_payments_transaction_id_idx on public.transaction_payments (transaction_id);

create table public.commission_debts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  transaction_id uuid references public.transactions (id) on delete set null,
  kind public.commission_kind not null,
  amount integer not null check (amount > 0),
  status public.commission_status not null default 'pendiente',
  due_at timestamptz not null default (now() + interval '7 days'),
  paid_at timestamptz,
  marked_by uuid references public.profiles (id),
  reference text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index commission_debts_owner_id_idx on public.commission_debts (owner_id);
create index commission_debts_status_idx on public.commission_debts (status);

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  rater_id uuid not null references public.profiles (id),
  rated_profile_id uuid not null references public.profiles (id),
  costume_id uuid not null references public.costumes (id),
  direction public.rating_direction not null,
  scores jsonb not null,
  no_return boolean not null default false,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (transaction_id, direction)
);

create index ratings_costume_id_idx on public.ratings (costume_id);
create index ratings_rated_profile_id_idx on public.ratings (rated_profile_id);

create table public.admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_profile_id_idx on public.notifications (profile_id, read_at);
