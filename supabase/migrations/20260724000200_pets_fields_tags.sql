-- Pets, campos personalizados e códigos emitidos (design D3, D4, D8).

create table camu_nfc_pets (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references camu_nfc_tenants (id) on delete cascade,
  public_code text not null,
  name        text not null,
  species     text,
  breed       text,
  photo_url   text,
  owner_name  text,
  owner_phone text,
  address     text,
  notes       text,
  lost_mode   boolean not null default false,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  unique (tenant_id, public_code),
  constraint camu_nfc_pets_name_check check (length(btrim(name)) > 0),
  -- Modo perdido sem telefone do tutor deixaria a página de busca sem saída
  -- para quem encontrou o animal (spec pet-profile).
  constraint camu_nfc_pets_lost_requires_phone_check
    check (not lost_mode or length(coalesce(btrim(owner_phone), '')) > 0)
);

create index camu_nfc_pets_tenant_idx on camu_nfc_pets (tenant_id);

create table camu_nfc_pet_fields (
  id        uuid primary key default gen_random_uuid(),
  pet_id    uuid not null references camu_nfc_pets (id) on delete cascade,
  label     text not null,
  value     text,
  type      text not null default 'text',
  is_public boolean not null default false,
  position  integer not null default 0,

  constraint camu_nfc_pet_fields_label_check check (length(btrim(label)) > 0),
  constraint camu_nfc_pet_fields_type_check
    check (type in ('text', 'phone', 'url', 'date'))
);

create index camu_nfc_pet_fields_pet_idx on camu_nfc_pet_fields (pet_id, position);

-- Registro de todos os códigos já emitidos. Linhas nunca são excluídas: é isso
-- que garante que um código desvinculado nunca volte ao pool (design D4).
create table camu_nfc_tags (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references camu_nfc_tenants (id) on delete cascade,
  code       text not null,
  pet_id     uuid references camu_nfc_pets (id) on delete set null,
  status     text not null default 'unassigned',
  batch_id   uuid,
  created_at timestamptz not null default now(),

  unique (tenant_id, code),
  constraint camu_nfc_tags_status_check
    check (status in ('unassigned', 'assigned', 'disabled')),
  constraint camu_nfc_tags_code_format_check
    check (code ~ '^[23456789abcdefghijkmnpqrstuvwxyz]{8}$')
);

create index camu_nfc_tags_tenant_idx on camu_nfc_tags (tenant_id);
create index camu_nfc_tags_pet_idx on camu_nfc_tags (pet_id);

create or replace function camu_nfc_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger camu_nfc_pets_touch_updated_at
  before update on camu_nfc_pets
  for each row execute function camu_nfc_touch_updated_at();

-- Uma tag só pode apontar para um pet do mesmo tenant (spec
-- nfc-tag-provisioning). A checagem é no banco porque o vínculo também é feito
-- pela área administrativa, fora do fluxo do dashboard.
create or replace function camu_nfc_tags_same_tenant()
returns trigger
language plpgsql
as $$
declare
  pet_tenant uuid;
begin
  if new.pet_id is null then
    return new;
  end if;

  select tenant_id into pet_tenant from camu_nfc_pets where id = new.pet_id;

  if pet_tenant is distinct from new.tenant_id then
    raise exception 'Tag e pet pertencem a tenants diferentes'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger camu_nfc_tags_same_tenant_check
  before insert or update on camu_nfc_tags
  for each row execute function camu_nfc_tags_same_tenant();
