import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '@/lib/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  anonClient,
  createTenantFixture,
  destroyTenantFixture,
  hasSupabase,
  signedInClient,
  type TenantFixture,
} from './fixtures';

const suite = describe.skipIf(!hasSupabase);

suite('isolamento entre tenants no banco (task 11.1)', () => {
  let tenantA: TenantFixture;
  let tenantB: TenantFixture;
  let userA: SupabaseClient<Database>;

  beforeAll(async () => {
    tenantA = await createTenantFixture('a');
    tenantB = await createTenantFixture('b');
    userA = await signedInClient(tenantA.email, tenantA.password);
  });

  afterAll(async () => {
    await destroyTenantFixture(tenantA);
    await destroyTenantFixture(tenantB);
  });

  it('usuário do tenant A não lê pets do tenant B', async () => {
    const { data } = await userA
      .from('camu_nfc_pets')
      .select('id')
      .eq('tenant_id', tenantB.tenantId);

    expect(data).toEqual([]);
  });

  it('usuário do tenant A lê apenas os próprios pets sem filtrar', async () => {
    const { data } = await userA.from('camu_nfc_pets').select('tenant_id');

    expect(data?.length).toBeGreaterThan(0);
    expect(new Set(data?.map((row) => row.tenant_id))).toEqual(
      new Set([tenantA.tenantId]),
    );
  });

  it('usuário do tenant A não atualiza pet do tenant B', async () => {
    const { data } = await userA
      .from('camu_nfc_pets')
      .update({ name: 'invadido' })
      .eq('id', tenantB.publishedPetId)
      .select();

    expect(data).toEqual([]);

    const { data: intact } = await anonClient()
      .from('camu_nfc_pets')
      .select('name')
      .eq('id', tenantB.publishedPetId)
      .single();

    expect(intact?.name).not.toBe('invadido');
  });

  it('usuário do tenant A não insere pet no tenant B', async () => {
    const { error } = await userA.from('camu_nfc_pets').insert({
      tenant_id: tenantB.tenantId,
      public_code: 'zzzzzzzz',
      name: 'infiltrado',
    });

    expect(error).not.toBeNull();
  });

  it('usuário do tenant A não lê campos personalizados do tenant B', async () => {
    const { data } = await userA
      .from('camu_nfc_pet_fields')
      .select('id')
      .eq('pet_id', tenantB.publishedPetId);

    expect(data).toEqual([]);
  });

  it('usuário do tenant A não lê tags do tenant B', async () => {
    const { data } = await userA
      .from('camu_nfc_tags')
      .select('id')
      .eq('tenant_id', tenantB.tenantId);

    expect(data).toEqual([]);
  });
});

suite('leitura anônima (task 11.2)', () => {
  let tenant: TenantFixture;
  let anon: SupabaseClient<Database>;

  beforeAll(async () => {
    tenant = await createTenantFixture('anon');
    anon = anonClient();
  });

  afterAll(async () => {
    await destroyTenantFixture(tenant);
  });

  it('não lê pets em rascunho', async () => {
    const { data } = await anon
      .from('camu_nfc_pets')
      .select('id')
      .eq('id', tenant.draftPetId);

    expect(data).toEqual([]);
  });

  it('lê o pet publicado', async () => {
    const { data } = await anon
      .from('camu_nfc_pets')
      .select('id')
      .eq('id', tenant.publishedPetId);

    expect(data).toHaveLength(1);
  });

  it('lê apenas campos marcados como públicos', async () => {
    const { data } = await anon
      .from('camu_nfc_pet_fields')
      .select('id, is_public')
      .eq('pet_id', tenant.publishedPetId);

    expect(data).toHaveLength(1);
    expect(data?.[0].id).toBe(tenant.publicFieldId);
    expect(data?.[0].is_public).toBe(true);
  });

  it('não lê usuários de tenant', async () => {
    const { data } = await anon.from('camu_nfc_tenant_users').select('user_id');
    expect(data ?? []).toEqual([]);
  });

  it('não lê lotes de tags', async () => {
    const { data } = await anon.from('camu_nfc_tags').select('code');
    expect(data ?? []).toEqual([]);
  });

  it('não lê a lista de administradores da plataforma', async () => {
    const { data } = await anon
      .from('camu_nfc_platform_admins')
      .select('user_id');
    expect(data ?? []).toEqual([]);
  });

  it('não escreve nada', async () => {
    const { data: updated } = await anon
      .from('camu_nfc_pets')
      .update({ lost_mode: true })
      .eq('id', tenant.publishedPetId)
      .select();

    expect(updated ?? []).toEqual([]);

    const { data: pet } = await anon
      .from('camu_nfc_pets')
      .select('lost_mode')
      .eq('id', tenant.publishedPetId)
      .single();

    expect(pet?.lost_mode).toBe(false);
  });
});
