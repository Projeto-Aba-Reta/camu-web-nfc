-- Seed de desenvolvimento da plataforma NFC da Camu.
--
-- Cria um camu_admin, um tenant de demonstração com branding, dois pets (um
-- publicado e um em rascunho) com campos personalizados público e privado, e
-- tags cobrindo os três estados da página pública. Serve para validar as
-- policies de RLS logo depois de aplicar as migrations (design, plano de
-- implantação, passo 2).
--
-- Como rodar:
--   supabase db reset            # executa este arquivo automaticamente
--   ou cole no SQL Editor do projeto Supabase
--
-- É idempotente: rodar de novo recria os dados de domínio e reaproveita os
-- usuários já existentes. NÃO use em produção — as senhas são públicas.
--
-- Os códigos são fixos (e não gerados) para que as URLs de teste sejam
-- previsíveis; em produção todo código nasce do gerador em `lib/codes.ts`.

-- pgcrypto fica em `extensions` num projeto Supabase e em `public` quando a
-- migration a instala localmente: incluir os dois resolve `crypt` nos dois casos.
set search_path = public, extensions;

do $$
declare
  v_admin_id      uuid;
  v_shop_admin_id uuid;
  v_shop_member_id uuid;
  v_tenant_id     uuid;
  v_thor_id       uuid;
  v_luna_id       uuid;

  -- Alfabeto dos códigos: 23456789abcdefghijkmnpqrstuvwxyz (sem 0/o e 1/l).
  c_thor       constant text := 'thrk7m2v';
  c_luna       constant text := 'q4nsx8dr';
  c_unassigned constant text := 'w9jt3fkb';
  c_disabled   constant text := 'p6vhz2ns';

  r record;
begin
  ----------------------------------------------------------------- usuários --
  -- Inserção direta em auth.users porque o seed roda sem a API de admin do
  -- GoTrue. A linha em auth.identities é o que faz o login por e-mail/senha
  -- funcionar; sem ela o usuário existe mas não autentica.
  for r in
    select *
    from (values
      ('admin@camu.local',                'camu-admin-123'),
      ('dono@petshopamigo.local',         'petshop-123'),
      ('atendente@petshopamigo.local',    'petshop-123')
    ) as t(email, password)
  loop
    if not exists (select 1 from auth.users u where u.email = r.email) then
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      )
      values (
        '00000000-0000-0000-0000-000000000000',
        gen_random_uuid(),
        'authenticated',
        'authenticated',
        r.email,
        crypt(r.password, gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        '{}'::jsonb,
        now(), now(),
        '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id,
        last_sign_in_at, created_at, updated_at
      )
      select
        gen_random_uuid(),
        u.id,
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
        'email',
        u.email,
        now(), now(), now()
      from auth.users u
      where u.email = r.email;
    end if;
  end loop;

  select id into v_admin_id       from auth.users where email = 'admin@camu.local';
  select id into v_shop_admin_id  from auth.users where email = 'dono@petshopamigo.local';
  select id into v_shop_member_id from auth.users where email = 'atendente@petshopamigo.local';

  insert into camu_nfc_platform_admins (user_id)
  values (v_admin_id)
  on conflict (user_id) do nothing;

  -------------------------------------------------------------------- tenant --
  insert into camu_nfc_tenants (slug, name, primary_color, logo_url, links, status)
  values (
    'petshop-amigo',
    'Petshop Amigo',
    '#2f6f4f',
    null,
    jsonb_build_object(
      'whatsapp',  '+5511990000000',
      'instagram', 'https://instagram.com/petshopamigo',
      'website',   'https://petshopamigo.com.br'
    ),
    'active'
  )
  on conflict (slug) do update
    set name          = excluded.name,
        primary_color = excluded.primary_color,
        links         = excluded.links,
        status        = excluded.status
  returning id into v_tenant_id;

  -- Um usuário pertence a um único tenant (unique em user_id), então o
  -- conflito a tratar é o do usuário, não o da chave primária composta.
  insert into camu_nfc_tenant_users (tenant_id, user_id, role)
  values
    (v_tenant_id, v_shop_admin_id,  'client_admin'),
    (v_tenant_id, v_shop_member_id, 'client_member')
  on conflict (user_id) do update
    set tenant_id = excluded.tenant_id,
        role      = excluded.role;

  ---------------------------------------------------------------------- pets --
  -- Libera as tags antes de apagar os pets: `on delete set null` sozinho
  -- deixaria uma tag `assigned` sem pet, estado barrado pela constraint.
  update camu_nfc_tags
     set pet_id = null, status = 'unassigned'
   where tenant_id = v_tenant_id
     and status <> 'disabled';

  delete from camu_nfc_pets where tenant_id = v_tenant_id;

  insert into camu_nfc_pets (
    tenant_id, public_code, name, species, breed,
    owner_name, owner_phone, address, notes, published, lost_mode
  )
  values (
    v_tenant_id, c_thor, 'Thor', 'Cachorro', 'Golden Retriever',
    'Marina Alves', '+5511988887777', 'Rua das Acácias, 120 — São Paulo/SP',
    'Muito dócil, atende pelo nome.', true, false
  )
  returning id into v_thor_id;

  insert into camu_nfc_pets (
    tenant_id, public_code, name, species, breed,
    owner_name, owner_phone, published, lost_mode
  )
  values (
    v_tenant_id, c_luna, 'Luna', 'Gata', 'SRD',
    'Rafael Souza', '+5511977776666', false, false
  )
  returning id into v_luna_id;

  ---------------------------------------------------- campos personalizados --
  -- Dois públicos e um privado no pet publicado: é o par que os testes de RLS
  -- anônima usam para provar que campo privado não sai do banco.
  insert into camu_nfc_pet_fields (pet_id, label, value, type, is_public, position)
  values
    (v_thor_id, 'Veterinário', '+5511955554444',  'phone', true,  0),
    (v_thor_id, 'Alergias',    'Frango',          'text',  true,  1),
    (v_thor_id, 'Microchip',   '982000123456789', 'text',  false, 2),
    (v_luna_id, 'Castrada em', '2024-03-11',      'date',  false, 0);

  ---------------------------------------------------------------------- tags --
  -- Cobre os quatro caminhos da resolução da rota (design D6): perfil, 404 por
  -- rascunho, "tag ainda não ativada" e "tag inativa".
  insert into camu_nfc_tags (tenant_id, code, pet_id, status)
  values
    (v_tenant_id, c_thor,       v_thor_id, 'assigned'),
    (v_tenant_id, c_luna,       v_luna_id, 'assigned'),
    (v_tenant_id, c_unassigned, null,      'unassigned'),
    (v_tenant_id, c_disabled,   null,      'disabled')
  on conflict (tenant_id, code) do update
    set pet_id = excluded.pet_id,
        status = excluded.status;

  raise notice '';
  raise notice 'Seed concluído.';
  raise notice '  camu_admin:    admin@camu.local / camu-admin-123';
  raise notice '  client_admin:  dono@petshopamigo.local / petshop-123';
  raise notice '  client_member: atendente@petshopamigo.local / petshop-123';
  raise notice '';
  raise notice '  Perfil publicado:  /petshop-amigo/%', c_thor;
  raise notice '  Rascunho (404):    /petshop-amigo/%', c_luna;
  raise notice '  Tag não ativada:   /petshop-amigo/%', c_unassigned;
  raise notice '  Tag inativa:       /petshop-amigo/%', c_disabled;
end
$$;
