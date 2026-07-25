-- Escrita do camu_admin sobre os dados de qualquer cliente (design D5).
--
-- As policies de `camu_nfc_pets` já reconheciam o platform admin; duas
-- fronteiras ficaram de fora e é o que esta migration corrige:
--   1. camu_nfc_pet_fields, cuja policy de escrita só comparava com
--      camu_nfc_current_tenant_id() — nulo para quem não tem vínculo;
--   2. as policies do bucket `pet-photos`, com o mesmo problema.
--
-- Na prática, sem isto o admin criava o pet mas falhava ao salvar campos
-- personalizados e ao subir a foto.

-- -------------------------------------------------------------- pet_fields --

drop policy if exists camu_nfc_pet_fields_write_member on camu_nfc_pet_fields;

create policy camu_nfc_pet_fields_write_member on camu_nfc_pet_fields
  for all to authenticated
  using (
    exists (
      select 1 from camu_nfc_pets p
      where p.id = camu_nfc_pet_fields.pet_id
        and (
          p.tenant_id = camu_nfc_current_tenant_id()
          or camu_nfc_is_platform_admin()
        )
    )
  )
  with check (
    exists (
      select 1 from camu_nfc_pets p
      where p.id = camu_nfc_pet_fields.pet_id
        and (
          p.tenant_id = camu_nfc_current_tenant_id()
          or camu_nfc_is_platform_admin()
        )
    )
  );

-- ----------------------------------------------------------------- storage --
-- O admin escreve em qualquer pasta de cliente, mas só em pastas que
-- correspondem a um tenant existente: `or camu_nfc_is_platform_admin()` solto
-- liberaria caminhos órfãos no bucket.

create or replace function camu_nfc_can_write_tenant_folder(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (storage.foldername(p_name))[1] = camu_nfc_current_tenant_id()::text
    or (
      camu_nfc_is_platform_admin()
      and exists (
        select 1 from camu_nfc_tenants t
        where t.id::text = (storage.foldername(p_name))[1]
      )
    );
$$;

revoke all on function camu_nfc_can_write_tenant_folder(text) from public;
grant execute on function camu_nfc_can_write_tenant_folder(text) to authenticated;

drop policy if exists camu_nfc_pet_photos_insert on storage.objects;
drop policy if exists camu_nfc_pet_photos_update on storage.objects;
drop policy if exists camu_nfc_pet_photos_delete on storage.objects;

create policy camu_nfc_pet_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pet-photos'
    and camu_nfc_can_write_tenant_folder(name)
  );

create policy camu_nfc_pet_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pet-photos'
    and camu_nfc_can_write_tenant_folder(name)
  )
  with check (
    bucket_id = 'pet-photos'
    and camu_nfc_can_write_tenant_folder(name)
  );

create policy camu_nfc_pet_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pet-photos'
    and camu_nfc_can_write_tenant_folder(name)
  );

-- ----------------------------------------------------------------- auditoria --
/*
 * Trilha das escritas que a Camu faz nos dados de um cliente pelo dashboard
 * (design D6). Existe porque, para o platform admin, o escopo por cliente passa
 * a ser garantido pela aplicação, não pelas policies.
 *
 * `entity_id` é texto e sem FK de propósito: o registro da exclusão de um pet
 * precisa sobreviver ao pet.
 */
create table if not exists camu_nfc_admin_audit (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tenant_id  uuid not null references camu_nfc_tenants (id) on delete cascade,
  entity     text not null,
  entity_id  text,
  action     text not null,
  created_at timestamptz not null default now(),

  constraint camu_nfc_admin_audit_entity_check
    check (entity in ('pet', 'pet_field', 'tenant')),
  constraint camu_nfc_admin_audit_action_check
    check (action in ('create', 'update', 'delete'))
);

create index if not exists camu_nfc_admin_audit_tenant_idx
  on camu_nfc_admin_audit (tenant_id, created_at desc);

alter table camu_nfc_admin_audit enable row level security;

drop policy if exists camu_nfc_admin_audit_select on camu_nfc_admin_audit;
drop policy if exists camu_nfc_admin_audit_insert on camu_nfc_admin_audit;

create policy camu_nfc_admin_audit_select on camu_nfc_admin_audit
  for select to authenticated
  using (camu_nfc_is_platform_admin());

-- `actor_id = auth.uid()` impede registrar uma ação em nome de outra pessoa.
create policy camu_nfc_admin_audit_insert on camu_nfc_admin_audit
  for insert to authenticated
  with check (camu_nfc_is_platform_admin() and actor_id = auth.uid());

-- Sem policy de update ou delete: registro de auditoria não se edita.
