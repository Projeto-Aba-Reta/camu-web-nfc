import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '@/lib/database.types';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  anonClient,
  createSupportScenario,
  createTenantFixture,
  destroySupportScenario,
  destroyTenantFixture,
  hasSupabase,
  pngBlob,
  signedInClient,
  type SupportScenario,
  type TenantFixture,
} from './fixtures';

const suite = describe.skipIf(!hasSupabase);
const IMAGE_BUCKET = 'pet-photos';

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

  it('usuário do tenant A não grava campo personalizado em pet do tenant B', async () => {
    const { error } = await userA.from('camu_nfc_pet_fields').insert({
      pet_id: tenantB.publishedPetId,
      label: 'Infiltrado',
      value: 'x',
      position: 9,
    });

    expect(error).not.toBeNull();
  });

  it('usuário do tenant A não sobe arquivo na pasta do tenant B', async () => {
    const { error } = await userA.storage
      .from(IMAGE_BUCKET)
      .upload(`${tenantB.tenantId}/pets/invasao.png`, pngBlob(), {
        contentType: 'image/png',
      });

    expect(error).not.toBeNull();
  });
});

suite('escrita do camu_admin em qualquer cliente (spec auth-access-control)', () => {
  let scenario: SupportScenario;

  beforeAll(async () => {
    scenario = await createSupportScenario('admin');
  });

  afterAll(async () => {
    await destroySupportScenario(scenario);
  });

  it('cria pet em um cliente sem ter vínculo com ele', async () => {
    const { data, error } = await scenario.admin.client
      .from('camu_nfc_pets')
      .insert({
        tenant_id: scenario.tenantA.tenantId,
        public_code: 'aaaa2345',
        name: 'Pet da Camu',
      })
      .select()
      .single();

    expect(error).toBeNull();
    expect(data?.tenant_id).toBe(scenario.tenantA.tenantId);
  });

  it('insere, atualiza e remove campos personalizados de um pet do cliente', async () => {
    const { data: created, error: insertError } = await scenario.admin.client
      .from('camu_nfc_pet_fields')
      .insert({
        pet_id: scenario.tenantA.publishedPetId,
        label: 'Suporte Camu',
        value: 'valor inicial',
        position: 7,
      })
      .select()
      .single();

    expect(insertError).toBeNull();
    expect(created).not.toBeNull();

    const { data: updated, error: updateError } = await scenario.admin.client
      .from('camu_nfc_pet_fields')
      .update({ value: 'valor corrigido' })
      .eq('id', created!.id)
      .select()
      .single();

    expect(updateError).toBeNull();
    expect(updated?.value).toBe('valor corrigido');

    const { error: deleteError } = await scenario.admin.client
      .from('camu_nfc_pet_fields')
      .delete()
      .eq('id', created!.id);

    expect(deleteError).toBeNull();

    const { data: remaining } = await scenario.admin.client
      .from('camu_nfc_pet_fields')
      .select('id')
      .eq('id', created!.id);

    expect(remaining).toEqual([]);
  });

  it('sobe foto na pasta de qualquer cliente', async () => {
    const path = `${scenario.tenantB.tenantId}/pets/${crypto.randomUUID()}.png`;

    const { error } = await scenario.admin.client.storage
      .from(IMAGE_BUCKET)
      .upload(path, pngBlob(), { contentType: 'image/png' });

    expect(error).toBeNull();

    await scenario.admin.client.storage.from(IMAGE_BUCKET).remove([path]);
  });

  it('não sobe arquivo em pasta que não corresponde a nenhum cliente', async () => {
    const { error } = await scenario.admin.client.storage
      .from(IMAGE_BUCKET)
      .upload(`${crypto.randomUUID()}/pets/orfao.png`, pngBlob(), {
        contentType: 'image/png',
      });

    expect(error).not.toBeNull();
  });

  it('edita o branding de um cliente sem vínculo', async () => {
    const { data, error } = await scenario.admin.client
      .from('camu_nfc_tenants')
      .update({ primary_color: '#123456' })
      .eq('id', scenario.tenantB.tenantId)
      .select()
      .single();

    expect(error).toBeNull();
    expect(data?.primary_color).toBe('#123456');
  });
});

suite('escopo pelo cliente ativo (spec admin-tenant-context)', () => {
  let scenario: SupportScenario;

  beforeAll(async () => {
    scenario = await createSupportScenario('escopo');
  });

  afterAll(async () => {
    await destroySupportScenario(scenario);
  });

  it('a lista do dashboard traz apenas pets do cliente ativo', async () => {
    // Mesma query da tela: o filtro por tenant_id é o que impede a Camu — que
    // lê todos os clientes — de ver dois clientes na mesma lista (design D4).
    const { data } = await scenario.admin.client
      .from('camu_nfc_pets')
      .select('tenant_id')
      .eq('tenant_id', scenario.tenantA.tenantId);

    expect(data?.length).toBeGreaterThan(0);
    expect(new Set(data?.map((row) => row.tenant_id))).toEqual(
      new Set([scenario.tenantA.tenantId]),
    );
  });

  it('sem o filtro, a Camu enxergaria mais de um cliente', async () => {
    const { data } = await scenario.admin.client
      .from('camu_nfc_pets')
      .select('tenant_id');

    const tenants = new Set(data?.map((row) => row.tenant_id));
    expect(tenants.size).toBeGreaterThan(1);
  });

  it('a busca do dashboard não atravessa clientes', async () => {
    // As fixtures nomeiam os pets como "Publicado <label>": o termo comum a
    // ambos os clientes é o que revelaria vazamento entre eles.
    const { data } = await scenario.admin.client
      .from('camu_nfc_pets')
      .select('tenant_id')
      .eq('tenant_id', scenario.tenantA.tenantId)
      .or('name.ilike.%Publicado%,owner_name.ilike.%Publicado%');

    expect(data?.length).toBeGreaterThan(0);
    expect(new Set(data?.map((row) => row.tenant_id))).toEqual(
      new Set([scenario.tenantA.tenantId]),
    );
  });

  it('pet fora do cliente ativo não é encontrado pela tela de edição', async () => {
    const { data } = await scenario.admin.client
      .from('camu_nfc_pets')
      .select('id')
      .eq('id', scenario.tenantB.publishedPetId)
      .eq('tenant_id', scenario.tenantA.tenantId)
      .maybeSingle();

    expect(data).toBeNull();
  });

  it('pet fora do cliente ativo não é alterado pela action', async () => {
    const { data } = await scenario.admin.client
      .from('camu_nfc_pets')
      .update({ name: 'cliente errado' })
      .eq('id', scenario.tenantB.publishedPetId)
      .eq('tenant_id', scenario.tenantA.tenantId)
      .select();

    expect(data).toEqual([]);
  });
});

suite('auditoria das ações da Camu (spec admin-tenant-context)', () => {
  let scenario: SupportScenario;
  let clientUser: SupabaseClient<Database>;

  beforeAll(async () => {
    scenario = await createSupportScenario('auditoria');
    clientUser = await signedInClient(
      scenario.tenantA.email,
      scenario.tenantA.password,
    );
  });

  afterAll(async () => {
    await destroySupportScenario(scenario);
  });

  it('camu_admin registra a própria ação', async () => {
    const { error } = await scenario.admin.client
      .from('camu_nfc_admin_audit')
      .insert({
        tenant_id: scenario.tenantA.tenantId,
        entity: 'pet',
        entity_id: scenario.tenantA.publishedPetId,
        action: 'update',
      });

    expect(error).toBeNull();

    const { data } = await scenario.admin.client
      .from('camu_nfc_admin_audit')
      .select('actor_id, entity, action')
      .eq('tenant_id', scenario.tenantA.tenantId);

    expect(data).toHaveLength(1);
    expect(data?.[0].actor_id).toBe(scenario.admin.userId);
  });

  it('registro sobrevive à exclusão do pet', async () => {
    const { data: pet } = await scenario.admin.client
      .from('camu_nfc_pets')
      .insert({
        tenant_id: scenario.tenantB.tenantId,
        public_code: 'bbbb2345',
        name: 'Pet efêmero',
      })
      .select()
      .single();

    await scenario.admin.client.from('camu_nfc_admin_audit').insert({
      tenant_id: scenario.tenantB.tenantId,
      entity: 'pet',
      entity_id: pet!.id,
      action: 'delete',
    });

    await scenario.admin.client
      .from('camu_nfc_pets')
      .delete()
      .eq('id', pet!.id);

    const { data } = await scenario.admin.client
      .from('camu_nfc_admin_audit')
      .select('entity_id')
      .eq('tenant_id', scenario.tenantB.tenantId)
      .eq('action', 'delete');

    expect(data).toHaveLength(1);
    expect(data?.[0].entity_id).toBe(pet!.id);
  });

  it('usuário de cliente não grava auditoria', async () => {
    const { error } = await clientUser.from('camu_nfc_admin_audit').insert({
      tenant_id: scenario.tenantA.tenantId,
      entity: 'pet',
      entity_id: scenario.tenantA.publishedPetId,
      action: 'update',
    });

    expect(error).not.toBeNull();
  });

  it('usuário de cliente não lê auditoria', async () => {
    const { data } = await clientUser
      .from('camu_nfc_admin_audit')
      .select('id');

    expect(data ?? []).toEqual([]);
  });

  it('registro de auditoria não é editável nem apagável', async () => {
    const { data: updated } = await scenario.admin.client
      .from('camu_nfc_admin_audit')
      .update({ action: 'create' })
      .eq('tenant_id', scenario.tenantA.tenantId)
      .select();

    expect(updated ?? []).toEqual([]);

    const { data: deleted } = await scenario.admin.client
      .from('camu_nfc_admin_audit')
      .delete()
      .eq('tenant_id', scenario.tenantA.tenantId)
      .select();

    expect(deleted ?? []).toEqual([]);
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
