-- Regras que RLS não expressa: restrição por coluna e transições de estado.

alter table camu_nfc_tags
  add constraint camu_nfc_tags_assigned_has_pet_check
  check (status <> 'assigned' or pet_id is not null);

/*
 * Guarda de tenants:
 *  - slug é imutável assim que existe qualquer tag emitida, para qualquer
 *    papel — a URL já está gravada fisicamente nas tags entregues (task 5.4);
 *  - slug e status só mudam por um camu_admin;
 *  - client_member não escreve branding (task 2.4).
 */
create or replace function camu_nfc_tenants_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.slug is distinct from old.slug
     and camu_nfc_tenant_has_tags(old.id) then
    raise exception
      'O slug não pode mudar: este cliente já possui tags NFC emitidas'
      using errcode = 'check_violation';
  end if;

  if camu_nfc_is_platform_admin() then
    return new;
  end if;

  if new.slug is distinct from old.slug then
    raise exception 'Apenas a Camu pode alterar o slug do cliente'
      using errcode = 'insufficient_privilege';
  end if;

  if new.status is distinct from old.status then
    raise exception 'Apenas a Camu pode suspender ou reativar um cliente'
      using errcode = 'insufficient_privilege';
  end if;

  if camu_nfc_current_role() = 'client_member'
     and (
       new.name is distinct from old.name
       or new.logo_url is distinct from old.logo_url
       or new.primary_color is distinct from old.primary_color
       or new.links is distinct from old.links
     ) then
    raise exception 'Seu papel não permite alterar o branding do cliente'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create trigger camu_nfc_tenants_guard_trigger
  before update on camu_nfc_tenants
  for each row execute function camu_nfc_tenants_guard();

/*
 * Guarda de tags:
 *  - o código nunca muda;
 *  - desativar e reativar são ações da Camu (spec nfc-tag-provisioning);
 *  - trocar o pet de uma tag já vinculada exige desvincular antes, para não
 *    redirecionar silenciosamente uma tag em circulação para outro animal.
 */
create or replace function camu_nfc_tags_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.code is distinct from old.code then
    raise exception 'O código de uma tag emitida não pode ser alterado'
      using errcode = 'check_violation';
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'Uma tag não muda de cliente'
      using errcode = 'check_violation';
  end if;

  if (new.status = 'disabled' or old.status = 'disabled')
     and new.status is distinct from old.status
     and not camu_nfc_is_platform_admin() then
    raise exception 'Apenas a Camu pode desativar ou reativar uma tag'
      using errcode = 'insufficient_privilege';
  end if;

  if old.pet_id is not null
     and new.pet_id is not null
     and new.pet_id is distinct from old.pet_id then
    raise exception 'Esta tag já está vinculada a um pet; desvincule primeiro'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger camu_nfc_tags_guard_trigger
  before update on camu_nfc_tags
  for each row execute function camu_nfc_tags_guard();
