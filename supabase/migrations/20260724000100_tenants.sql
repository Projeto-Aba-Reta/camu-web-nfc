-- Tenants (petshops), vínculo de usuários e superadmins da Camu (design D3).

create extension if not exists "pgcrypto";

create table camu_nfc_tenants (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  logo_url      text,
  primary_color text,
  links         jsonb not null default '{}'::jsonb,
  status        text not null default 'active',
  created_at    timestamptz not null default now(),

  constraint camu_nfc_tenants_status_check
    check (status in ('active', 'suspended')),
  -- O slug ocupa a raiz do domínio: `login`, `app`, `admin` e `api` são rotas
  -- da aplicação e não podem virar slug de cliente (design D11).
  constraint camu_nfc_tenants_slug_format_check
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint camu_nfc_tenants_slug_reserved_check
    check (slug not in ('login', 'app', 'admin', 'api')),
  constraint camu_nfc_tenants_primary_color_check
    check (primary_color is null or primary_color ~ '^#[0-9a-fA-F]{6}$')
);

-- Um usuário pertence a exatamente um tenant: a constraint unique em user_id é
-- o que permite escrever as policies de RLS com um único lookup (design D3).
create table camu_nfc_tenant_users (
  tenant_id  uuid not null references camu_nfc_tenants (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null,
  created_at timestamptz not null default now(),

  primary key (tenant_id, user_id),
  unique (user_id),
  constraint camu_nfc_tenant_users_role_check
    check (role in ('client_admin', 'client_member'))
);

create table camu_nfc_platform_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
