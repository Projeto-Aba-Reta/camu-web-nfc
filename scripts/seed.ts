/**
 * Seed de desenvolvimento: cria um camu_admin, um tenant de demonstração com
 * branding e dois pets — um publicado e um em rascunho — com campos
 * personalizados público e privado. Serve para validar as policies de RLS
 * logo depois de aplicar as migrations (design, plano de implantação passo 2).
 *
 *   npm run db:seed
 *
 * Usa a service_role key e é destinado a ambiente de desenvolvimento.
 *
 * Existe um equivalente em SQL puro em `supabase/seed.sql`, que roda pelo
 * `supabase db reset` ou colado no SQL Editor, sem depender de Node. A
 * diferença: lá os códigos são fixos, para que as URLs de teste sejam
 * previsíveis; aqui são gerados. Ao alterar a carga de demonstração, mantenha
 * os dois em sincronia.
 */

import { createClient } from '@supabase/supabase-js';

import type { Database } from '../lib/database.types.ts';
import { generateCode } from '../lib/codes.ts';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    'Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.',
  );
  process.exit(1);
}

const db = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false },
});

const USERS = {
  admin: { email: 'admin@camu.local', password: 'camu-admin-123' },
  shopAdmin: { email: 'dono@petshopamigo.local', password: 'petshop-123' },
  shopMember: { email: 'atendente@petshopamigo.local', password: 'petshop-123' },
};

async function ensureUser(email: string, password: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (!error) return data.user.id;

  // Seed idempotente: reaproveita o usuário quando o script roda de novo.
  const { data: list, error: listError } = await db.auth.admin.listUsers({
    perPage: 1000,
  });
  if (listError) throw listError;

  const existing = list.users.find((user) => user.email === email);
  if (!existing) throw error;
  return existing.id;
}

function must<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  if (data == null) throw new Error('Consulta não retornou dados.');
  return data;
}

async function main() {
  console.log('Criando usuários…');
  const adminId = await ensureUser(USERS.admin.email, USERS.admin.password);
  const shopAdminId = await ensureUser(
    USERS.shopAdmin.email,
    USERS.shopAdmin.password,
  );
  const shopMemberId = await ensureUser(
    USERS.shopMember.email,
    USERS.shopMember.password,
  );

  await db
    .from('camu_nfc_platform_admins')
    .upsert({ user_id: adminId }, { onConflict: 'user_id' });

  console.log('Criando tenant de demonstração…');
  const tenant = must(
    await db
      .from('camu_nfc_tenants')
      .upsert(
        {
          slug: 'petshop-amigo',
          name: 'Petshop Amigo',
          primary_color: '#2f6f4f',
          logo_url: null,
          links: {
            whatsapp: '+5511990000000',
            instagram: 'https://instagram.com/petshopamigo',
            website: 'https://petshopamigo.com.br',
          },
          status: 'active',
        },
        { onConflict: 'slug' },
      )
      .select()
      .single(),
  );

  await db.from('camu_nfc_tenant_users').upsert(
    [
      { tenant_id: tenant.id, user_id: shopAdminId, role: 'client_admin' },
      { tenant_id: tenant.id, user_id: shopMemberId, role: 'client_member' },
    ],
    { onConflict: 'user_id' },
  );

  console.log('Criando pets…');
  await db.from('camu_nfc_pets').delete().eq('tenant_id', tenant.id);

  const thorCode = generateCode();
  const lunaCode = generateCode();

  const thor = must(
    await db
      .from('camu_nfc_pets')
      .insert({
        tenant_id: tenant.id,
        public_code: thorCode,
        name: 'Thor',
        species: 'Cachorro',
        breed: 'Golden Retriever',
        owner_name: 'Marina Alves',
        owner_phone: '+5511988887777',
        address: 'Rua das Acácias, 120 — São Paulo/SP',
        notes: 'Muito dócil, atende pelo nome.',
        published: true,
        lost_mode: false,
      })
      .select()
      .single(),
  );

  const luna = must(
    await db
      .from('camu_nfc_pets')
      .insert({
        tenant_id: tenant.id,
        public_code: lunaCode,
        name: 'Luna',
        species: 'Gata',
        breed: 'SRD',
        owner_name: 'Rafael Souza',
        owner_phone: '+5511977776666',
        published: false,
        lost_mode: false,
      })
      .select()
      .single(),
  );

  await db.from('camu_nfc_pet_fields').insert([
    {
      pet_id: thor.id,
      label: 'Veterinário',
      value: '+5511955554444',
      type: 'phone',
      is_public: true,
      position: 0,
    },
    {
      pet_id: thor.id,
      label: 'Alergias',
      value: 'Frango',
      type: 'text',
      is_public: true,
      position: 1,
    },
    {
      pet_id: thor.id,
      label: 'Microchip',
      value: '982000123456789',
      type: 'text',
      is_public: false,
      position: 2,
    },
    {
      pet_id: luna.id,
      label: 'Castrada em',
      value: '2024-03-11',
      type: 'date',
      is_public: false,
      position: 0,
    },
  ]);

  console.log('Registrando tags…');
  await db.from('camu_nfc_tags').upsert(
    [
      {
        tenant_id: tenant.id,
        code: thorCode,
        pet_id: thor.id,
        status: 'assigned' as const,
      },
      {
        tenant_id: tenant.id,
        code: lunaCode,
        pet_id: luna.id,
        status: 'assigned' as const,
      },
      { tenant_id: tenant.id, code: generateCode(), status: 'unassigned' as const },
    ],
    { onConflict: 'tenant_id,code' },
  );

  console.log('\nSeed concluído.');
  console.log(`  camu_admin:    ${USERS.admin.email} / ${USERS.admin.password}`);
  console.log(
    `  client_admin:  ${USERS.shopAdmin.email} / ${USERS.shopAdmin.password}`,
  );
  console.log(
    `  client_member: ${USERS.shopMember.email} / ${USERS.shopMember.password}`,
  );
  console.log(`\n  Publicado: /petshop-amigo/${thorCode}`);
  console.log(`  Rascunho (404): /petshop-amigo/${lunaCode}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
