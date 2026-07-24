-- Bucket público de imagens: fotos dos pets e logo do petshop.
-- Convenção de caminho: <tenant_id>/pets/<arquivo> e <tenant_id>/branding/<arquivo>.
-- O limite de 5 MB e a lista de tipos ficam no bucket, para que o Storage
-- recuse o upload mesmo se a validação da aplicação for contornada.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pet-photos',
  'pet-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public             = excluded.public,
    file_size_limit    = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy camu_nfc_pet_photos_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'pet-photos');

create policy camu_nfc_pet_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = camu_nfc_current_tenant_id()::text
  );

create policy camu_nfc_pet_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = camu_nfc_current_tenant_id()::text
  )
  with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = camu_nfc_current_tenant_id()::text
  );

create policy camu_nfc_pet_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = camu_nfc_current_tenant_id()::text
  );
