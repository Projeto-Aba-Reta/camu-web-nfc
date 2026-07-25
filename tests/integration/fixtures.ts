import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { generateCode } from '@/lib/codes';
import type { Database } from '@/lib/database.types';

/**
 * Cenário de dois tenants usado pelos testes de RLS e de resolução de rota.
 *
 * Estes testes falam com um Supabase real, porque o que está sob teste são as
 * policies do banco — um mock provaria apenas que o mock funciona (design D2,
 * riscos: "RLS mal escrita é falha silenciosa").
 *
 *   npm run test -- --project integration
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const hasSupabase = Boolean(SUPABASE_URL && ANON_KEY && SERVICE_KEY);

type Client = SupabaseClient<Database>;

export function adminClient(): Client {
  return createClient<Database>(SUPABASE_URL!, SERVICE_KEY!, {
    auth: { persistSession: false },
  });
}

export function anonClient(): Client {
  return createClient<Database>(SUPABASE_URL!, ANON_KEY!, {
    auth: { persistSession: false },
  });
}

export async function signedInClient(
  email: string,
  password: string,
): Promise<Client> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

export type PlatformAdminFixture = {
  userId: string;
  email: string;
  client: Client;
};

/**
 * camu_admin autenticado. Os triggers do banco rodam mesmo com `service_role`,
 * então testar o caminho real da Camu exige uma sessão de verdade — a chave de
 * serviço não é reconhecida como administrador de plataforma.
 */
export async function createPlatformAdminFixture(): Promise<PlatformAdminFixture> {
  const db = adminClient();
  const email = `teste-camu-admin-${crypto.randomUUID().slice(0, 8)}@camu.test`;

  const { data, error } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;

  const { error: adminError } = await db
    .from('camu_nfc_platform_admins')
    .insert({ user_id: data.user.id });
  if (adminError) throw adminError;

  return {
    userId: data.user.id,
    email,
    client: await signedInClient(email, PASSWORD),
  };
}

export async function destroyPlatformAdminFixture(
  fixture: PlatformAdminFixture,
) {
  await adminClient().auth.admin.deleteUser(fixture.userId);
}

export type TenantFixture = {
  tenantId: string;
  slug: string;
  userId: string;
  email: string;
  password: string;
  publishedPetId: string;
  publishedCode: string;
  draftPetId: string;
  draftCode: string;
  publicFieldId: string;
  privateFieldId: string;
  unassignedCode: string;
  disabledCode: string;
};

const PASSWORD = 'teste-camu-123';

export async function createTenantFixture(
  label: string,
): Promise<TenantFixture> {
  const db = adminClient();
  const suffix = crypto.randomUUID().slice(0, 8);
  const slug = `teste-${label}-${suffix}`;
  const email = `teste-${label}-${suffix}@camu.test`;

  const { data: created, error: userError } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (userError) throw userError;

  const { data: tenant, error: tenantError } = await db
    .from('camu_nfc_tenants')
    .insert({ slug, name: `Teste ${label}`, status: 'active' })
    .select()
    .single();
  if (tenantError) throw tenantError;

  const { error: linkError } = await db.from('camu_nfc_tenant_users').insert({
    tenant_id: tenant.id,
    user_id: created.user.id,
    role: 'client_admin',
  });
  if (linkError) throw linkError;

  const publishedCode = generateCode();
  const draftCode = generateCode();
  const unassignedCode = generateCode();
  const disabledCode = generateCode();

  const { data: pets, error: petError } = await db
    .from('camu_nfc_pets')
    .insert([
      {
        tenant_id: tenant.id,
        public_code: publishedCode,
        name: `Publicado ${label}`,
        owner_phone: '+5511988887777',
        published: true,
      },
      {
        tenant_id: tenant.id,
        public_code: draftCode,
        name: `Rascunho ${label}`,
        published: false,
      },
    ])
    .select();
  if (petError) throw petError;

  const [published, draft] = pets;

  const { data: fields, error: fieldError } = await db
    .from('camu_nfc_pet_fields')
    .insert([
      {
        pet_id: published.id,
        label: 'Veterinário',
        value: '+5511955554444',
        type: 'phone',
        is_public: true,
        position: 0,
      },
      {
        pet_id: published.id,
        label: 'Microchip',
        value: '982000123456789',
        type: 'text',
        is_public: false,
        position: 1,
      },
    ])
    .select();
  if (fieldError) throw fieldError;

  const { error: tagError } = await db.from('camu_nfc_tags').insert([
    {
      tenant_id: tenant.id,
      code: publishedCode,
      pet_id: published.id,
      status: 'assigned',
    },
    {
      tenant_id: tenant.id,
      code: draftCode,
      pet_id: draft.id,
      status: 'assigned',
    },
    { tenant_id: tenant.id, code: unassignedCode, status: 'unassigned' },
    { tenant_id: tenant.id, code: disabledCode, status: 'disabled' },
  ]);
  if (tagError) throw tagError;

  return {
    tenantId: tenant.id,
    slug,
    userId: created.user.id,
    email,
    password: PASSWORD,
    publishedPetId: published.id,
    publishedCode,
    draftPetId: draft.id,
    draftCode,
    publicFieldId: fields[0].id,
    privateFieldId: fields[1].id,
    unassignedCode,
    disabledCode,
  };
}

export async function destroyTenantFixture(fixture: TenantFixture) {
  const db = adminClient();
  await db.from('camu_nfc_tenants').delete().eq('id', fixture.tenantId);
  await db.auth.admin.deleteUser(fixture.userId);
}

/**
 * Cenário de suporte da Camu: dois clientes e um camu_admin sem vínculo com
 * nenhum deles — a situação real de quem opera a plataforma.
 */
export type SupportScenario = {
  admin: PlatformAdminFixture;
  tenantA: TenantFixture;
  tenantB: TenantFixture;
};

export async function createSupportScenario(
  label = 'suporte',
): Promise<SupportScenario> {
  const [admin, tenantA, tenantB] = await Promise.all([
    createPlatformAdminFixture(),
    createTenantFixture(`${label}-a`),
    createTenantFixture(`${label}-b`),
  ]);

  return { admin, tenantA, tenantB };
}

export async function destroySupportScenario(scenario: SupportScenario) {
  await Promise.all([
    destroyPlatformAdminFixture(scenario.admin),
    destroyTenantFixture(scenario.tenantA),
    destroyTenantFixture(scenario.tenantB),
  ]);
}

/** PNG 1x1 válido: o bucket recusa tipos fora da lista, então o teste de
 * policy precisa de um arquivo que o Storage aceite pelo conteúdo. */
export function pngBlob(): Blob {
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  return new Blob([Buffer.from(base64, 'base64')], { type: 'image/png' });
}
