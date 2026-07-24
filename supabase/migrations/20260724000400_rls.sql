-- Row Level Security: a única fronteira de autorização do produto (design D2).

alter table camu_nfc_tenants          enable row level security;
alter table camu_nfc_tenant_users     enable row level security;
alter table camu_nfc_platform_admins  enable row level security;
alter table camu_nfc_pets             enable row level security;
alter table camu_nfc_pet_fields       enable row level security;
alter table camu_nfc_tags             enable row level security;

-- ---------------------------------------------------------------- tenants --

create policy camu_nfc_tenants_select_member on camu_nfc_tenants
  for select to authenticated
  using (id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin());

-- Anônimo lê o branding para renderizar a página pública; tenant suspenso some
-- por completo (spec tenant-management).
create policy camu_nfc_tenants_select_public on camu_nfc_tenants
  for select to anon
  using (status = 'active');

create policy camu_nfc_tenants_insert_admin on camu_nfc_tenants
  for insert to authenticated
  with check (camu_nfc_is_platform_admin());

-- A restrição por coluna (slug/status só para camu_admin, branding só para
-- client_admin) vive no trigger camu_nfc_tenants_guard: RLS não distingue
-- colunas.
create policy camu_nfc_tenants_update on camu_nfc_tenants
  for update to authenticated
  using (camu_nfc_is_platform_admin() or id = camu_nfc_current_tenant_id())
  with check (camu_nfc_is_platform_admin() or id = camu_nfc_current_tenant_id());

create policy camu_nfc_tenants_delete_admin on camu_nfc_tenants
  for delete to authenticated
  using (camu_nfc_is_platform_admin());

-- ----------------------------------------------------------- tenant_users --

create policy camu_nfc_tenant_users_select on camu_nfc_tenant_users
  for select to authenticated
  using (
    user_id = auth.uid()
    or tenant_id = camu_nfc_current_tenant_id()
    or camu_nfc_is_platform_admin()
  );

-- Vincular usuários é ação da Camu (spec tenant-management, task 10.4).
create policy camu_nfc_tenant_users_write_admin on camu_nfc_tenant_users
  for all to authenticated
  using (camu_nfc_is_platform_admin())
  with check (camu_nfc_is_platform_admin());

-- -------------------------------------------------------- platform_admins --

create policy camu_nfc_platform_admins_select on camu_nfc_platform_admins
  for select to authenticated
  using (user_id = auth.uid() or camu_nfc_is_platform_admin());

create policy camu_nfc_platform_admins_write on camu_nfc_platform_admins
  for all to authenticated
  using (camu_nfc_is_platform_admin())
  with check (camu_nfc_is_platform_admin());

-- ------------------------------------------------------------------- pets --

create policy camu_nfc_pets_select_member on camu_nfc_pets
  for select to authenticated
  using (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  );

create policy camu_nfc_pets_select_public on camu_nfc_pets
  for select to anon
  using (
    published
    and exists (
      select 1 from camu_nfc_tenants t
      where t.id = camu_nfc_pets.tenant_id and t.status = 'active'
    )
  );

-- client_admin e client_member editam pets do próprio tenant.
create policy camu_nfc_pets_write_member on camu_nfc_pets
  for all to authenticated
  using (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  )
  with check (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  );

-- ------------------------------------------------------------- pet_fields --

create policy camu_nfc_pet_fields_select_member on camu_nfc_pet_fields
  for select to authenticated
  using (
    exists (
      select 1 from camu_nfc_pets p
      where p.id = camu_nfc_pet_fields.pet_id
        and (
          p.tenant_id = camu_nfc_current_tenant_id()
          or camu_nfc_is_platform_admin()
        )
    )
  );

-- Campo privado nunca sai do banco para um visitante: o filtro é policy, não
-- código de aplicação (design D8).
create policy camu_nfc_pet_fields_select_public on camu_nfc_pet_fields
  for select to anon
  using (
    is_public
    and exists (
      select 1
      from camu_nfc_pets p
      join camu_nfc_tenants t on t.id = p.tenant_id
      where p.id = camu_nfc_pet_fields.pet_id
        and p.published
        and t.status = 'active'
    )
  );

create policy camu_nfc_pet_fields_write_member on camu_nfc_pet_fields
  for all to authenticated
  using (
    exists (
      select 1 from camu_nfc_pets p
      where p.id = camu_nfc_pet_fields.pet_id
        and p.tenant_id = camu_nfc_current_tenant_id()
    )
  )
  with check (
    exists (
      select 1 from camu_nfc_pets p
      where p.id = camu_nfc_pet_fields.pet_id
        and p.tenant_id = camu_nfc_current_tenant_id()
    )
  );

-- ------------------------------------------------------------------- tags --
-- Sem policy para `anon`: o visitante consulta o estado de um código pela
-- função camu_nfc_public_tag_state, nunca lendo a tabela.

create policy camu_nfc_tags_select_member on camu_nfc_tags
  for select to authenticated
  using (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  );

create policy camu_nfc_tags_insert on camu_nfc_tags
  for insert to authenticated
  with check (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  );

-- Vincular e desvincular é do tenant; desativar/reativar é da Camu, mas ambas
-- são updates — o trigger camu_nfc_tags_guard separa os casos.
create policy camu_nfc_tags_update on camu_nfc_tags
  for update to authenticated
  using (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  )
  with check (
    tenant_id = camu_nfc_current_tenant_id() or camu_nfc_is_platform_admin()
  );

-- Nenhuma policy de delete: código emitido nunca é apagado (design D4).
