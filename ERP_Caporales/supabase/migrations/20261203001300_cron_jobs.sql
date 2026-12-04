-- Trabajos programados de la plataforma.
create extension if not exists pg_cron;

do $$
begin
  if not exists (select 1 from cron.job where jobname = 'erp-expire-transactions') then
    perform cron.schedule(
      'erp-expire-transactions',
      '*/15 * * * *',
      'select public.expire_stale_transactions();'
    );
  end if;

  if not exists (select 1 from cron.job where jobname = 'erp-no-return-penalties') then
    perform cron.schedule(
      'erp-no-return-penalties',
      '0 * * * *',
      'select public.apply_no_return_penalties();'
    );
  end if;

  if not exists (select 1 from cron.job where jobname = 'erp-publish-ratings') then
    perform cron.schedule(
      'erp-publish-ratings',
      '0 3 * * *',
      'select public.publish_due_ratings();'
    );
  end if;
end $$;
