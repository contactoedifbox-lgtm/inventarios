-- ERP Caporales — configuración base y buckets de almacenamiento

insert into public.platform_settings (key, value) values
  ('abono_amount', '10000'::jsonb),
  ('commission_rental', '5000'::jsonb),
  ('commission_sale_percent', '5'::jsonb),
  ('commission_sale_min', '5000'::jsonb),
  ('commission_cancellation', '1000'::jsonb),
  ('reservation_expiry_hours', '72'::jsonb),
  ('no_return_grace_hours', '72'::jsonb),
  ('commission_grace_days', '7'::jsonb),
  ('rating_publish_days', '14'::jsonb),
  ('photo_min', '3'::jsonb),
  ('photo_max', '6'::jsonb)
on conflict (key) do update set value = excluded.value;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('costume-images', 'costume-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('identity-documents', 'identity-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('contracts', 'contracts', false, 10485760, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy costume_images_public_read
on storage.objects for select
using (bucket_id = 'costume-images');

create policy costume_images_owner_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'costume-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy costume_images_owner_update
on storage.objects for update to authenticated
using (
  bucket_id = 'costume-images'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'costume-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy costume_images_owner_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'costume-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy identity_documents_self_or_superuser_read
on storage.objects for select to authenticated
using (
  bucket_id = 'identity-documents'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_superuser()
  )
);

create policy identity_documents_self_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'identity-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy identity_documents_self_update
on storage.objects for update to authenticated
using (
  bucket_id = 'identity-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'identity-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy identity_documents_self_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'identity-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy payment_proofs_parties_read
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and (
    public.is_transaction_party(((storage.foldername(name))[1])::uuid)
    or public.is_superuser()
  )
);

create policy payment_proofs_client_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment-proofs'
  and public.is_transaction_client(((storage.foldername(name))[1])::uuid)
);

create policy payment_proofs_client_update
on storage.objects for update to authenticated
using (
  bucket_id = 'payment-proofs'
  and public.can_manage_payment_proof(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'payment-proofs'
  and public.can_manage_payment_proof(((storage.foldername(name))[1])::uuid)
);

create policy contracts_parties_read
on storage.objects for select to authenticated
using (
  bucket_id = 'contracts'
  and (
    public.is_transaction_party(((storage.foldername(name))[1])::uuid)
    or public.is_superuser()
  )
);
