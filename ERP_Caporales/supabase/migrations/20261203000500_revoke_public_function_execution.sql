-- Cerrar la ejecución pública de funciones internas.
-- Los helpers usados por RLS quedan disponibles solo para authenticated.

revoke all on function public.bootstrap_master(text) from public;
revoke all on function public.bootstrap_master(text) from anon;
revoke all on function public.bootstrap_master(text) from authenticated;
grant execute on function public.bootstrap_master(text) to service_role;

revoke all on function public.log_admin_action(text, text, text, jsonb, jsonb, text) from public;
revoke all on function public.log_admin_action(text, text, text, jsonb, jsonb, text) from anon;
revoke all on function public.log_admin_action(text, text, text, jsonb, jsonb, text) from authenticated;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

revoke all on function public.set_updated_at() from public;
revoke all on function public.set_updated_at() from anon;
revoke all on function public.set_updated_at() from authenticated;

revoke all on function public.prevent_audit_mutation() from public;
revoke all on function public.prevent_audit_mutation() from anon;
revoke all on function public.prevent_audit_mutation() from authenticated;

revoke all on function public.current_user_role() from anon;
revoke all on function public.is_superuser() from anon;
revoke all on function public.is_master() from anon;
revoke all on function public.is_validated() from anon;
revoke all on function public.is_owner_of(uuid) from anon;
revoke all on function public.is_transaction_party(uuid) from anon;
revoke all on function public.is_transaction_client(uuid) from anon;
revoke all on function public.can_manage_payment_proof(uuid) from anon;

alter function public.set_updated_at() set search_path = public, pg_temp;
alter function public.prevent_audit_mutation() set search_path = public, pg_temp;
