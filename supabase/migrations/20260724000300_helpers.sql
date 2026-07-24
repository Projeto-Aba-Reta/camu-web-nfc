-- Funções auxiliares usadas pelas policies (design D2).
--
-- Todas são SECURITY DEFINER: precisam ler as tabelas de vínculo sem passar
-- pelas policies dessas mesmas tabelas, o que causaria recursão infinita.

create or replace function camu_nfc_current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select tenant_id
  from camu_nfc_tenant_users
  where user_id = auth.uid();
$$;

create or replace function camu_nfc_current_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role
  from camu_nfc_tenant_users
  where user_id = auth.uid();
$$;

create or replace function camu_nfc_is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from camu_nfc_platform_admins where user_id = auth.uid()
  );
$$;

/*
 * Estado de um código para a resolução da rota pública (design D6, etapa 2).
 *
 * O visitante anônimo não tem policy de leitura em camu_nfc_tags — listar
 * lotes de tags é justamente o que o spec proíbe. Esta função devolve apenas o
 * status de um código específico, o suficiente para escolher entre "tag ainda
 * não ativada", "tag inativa" e 404.
 */
create or replace function camu_nfc_public_tag_state(p_slug text, p_code text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.status
  from camu_nfc_tags t
  join camu_nfc_tenants n on n.id = t.tenant_id
  where n.slug = lower(p_slug)
    and n.status = 'active'
    and t.code = lower(p_code);
$$;

revoke all on function camu_nfc_public_tag_state(text, text) from public;
grant execute on function camu_nfc_public_tag_state(text, text)
  to anon, authenticated;

/* Quantidade de tags emitidas — base da regra de slug imutável (task 5.4). */
create or replace function camu_nfc_tenant_has_tags(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from camu_nfc_tags where tenant_id = p_tenant_id);
$$;
