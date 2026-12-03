-- ERP Caporales — RLS por defecto cerrado
-- Las escrituras se harán por RPC security definer en las siguientes fases.

alter table public.profiles enable row level security;
alter table public.identity_documents enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.events enable row level security;
alter table public.costumes enable row level security;
alter table public.costume_images enable row level security;
alter table public.costume_events enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_payments enable row level security;
alter table public.commission_debts enable row level security;
alter table public.platform_settings enable row level security;
alter table public.ratings enable row level security;
alter table public.admin_audit enable row level security;
alter table public.notifications enable row level security;

create policy profiles_select_self_or_superuser
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_superuser());

create policy identity_documents_select_self_or_superuser
on public.identity_documents for select to authenticated
using (profile_id = auth.uid() or public.is_superuser());

create policy payout_accounts_select_self_or_superuser
on public.payout_accounts for select to authenticated
using (owner_id = auth.uid() or public.is_superuser());

create policy events_select_approved_or_own
on public.events for select to authenticated
using (status = 'aprobado' or requested_by = auth.uid() or public.is_superuser());

create policy costumes_select_owner_or_superuser
on public.costumes for select to authenticated
using (owner_id = auth.uid() or public.is_superuser());

create policy costume_images_select_owner_or_superuser
on public.costume_images for select to authenticated
using (public.is_owner_of(costume_id) or public.is_superuser());

create policy costume_events_select_owner_or_superuser
on public.costume_events for select to authenticated
using (public.is_owner_of(costume_id) or public.is_superuser());

create policy transactions_select_parties_or_superuser
on public.transactions for select to authenticated
using (client_id = auth.uid() or owner_id = auth.uid() or public.is_superuser());

create policy transaction_payments_select_parties_or_superuser
on public.transaction_payments for select to authenticated
using (public.is_transaction_party(transaction_id) or public.is_superuser());

create policy commission_debts_select_owner_or_superuser
on public.commission_debts for select to authenticated
using (owner_id = auth.uid() or public.is_superuser());

create policy platform_settings_select_superuser
on public.platform_settings for select to authenticated
using (public.is_superuser());

create policy ratings_select_parties_or_superuser
on public.ratings for select to authenticated
using (public.is_transaction_party(transaction_id) or public.is_superuser());

create policy admin_audit_select_superuser
on public.admin_audit for select to authenticated
using (public.is_superuser());

create policy notifications_select_self
on public.notifications for select to authenticated
using (profile_id = auth.uid());

-- Superficie mínima: sin escritura directa desde el cliente.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.identity_documents to authenticated;
grant select on public.payout_accounts to authenticated;
grant select on public.events to authenticated;
grant select on public.costumes to authenticated;
grant select on public.costume_images to authenticated;
grant select on public.costume_events to authenticated;
grant select on public.transactions to authenticated;
grant select on public.transaction_payments to authenticated;
grant select on public.commission_debts to authenticated;
grant select on public.platform_settings to authenticated;
grant select on public.ratings to authenticated;
grant select on public.admin_audit to authenticated;
grant select on public.notifications to authenticated;

revoke all on function public.current_user_role() from public;
revoke all on function public.is_superuser() from public;
revoke all on function public.is_master() from public;
revoke all on function public.is_validated() from public;
revoke all on function public.is_owner_of(uuid) from public;
revoke all on function public.is_transaction_party(uuid) from public;
revoke all on function public.is_transaction_client(uuid) from public;
revoke all on function public.can_manage_payment_proof(uuid) from public;

grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_superuser() to authenticated;
grant execute on function public.is_master() to authenticated;
grant execute on function public.is_validated() to authenticated;
grant execute on function public.is_owner_of(uuid) to authenticated;
grant execute on function public.is_transaction_party(uuid) to authenticated;
grant execute on function public.is_transaction_client(uuid) to authenticated;
grant execute on function public.can_manage_payment_proof(uuid) to authenticated;
