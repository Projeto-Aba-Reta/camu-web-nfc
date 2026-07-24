import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { resolvePublicProfileUncached } from '@/lib/public-profile';

import {
  adminClient,
  createPlatformAdminFixture,
  createTenantFixture,
  destroyPlatformAdminFixture,
  destroyTenantFixture,
  hasSupabase,
  type PlatformAdminFixture,
  type TenantFixture,
} from './fixtures';

const suite = describe.skipIf(!hasSupabase);

suite('resolução da rota pública (task 11.3)', () => {
  let tenantA: TenantFixture;
  let tenantB: TenantFixture;

  beforeAll(async () => {
    tenantA = await createTenantFixture('rota-a');
    tenantB = await createTenantFixture('rota-b');
  });

  afterAll(async () => {
    await destroyTenantFixture(tenantA);
    await destroyTenantFixture(tenantB);
  });

  it('resolve o pet publicado com os campos públicos', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug,
      tenantA.publishedCode,
    );

    expect(result.kind).toBe('profile');
    if (result.kind !== 'profile') return;

    expect(result.pet.id).toBe(tenantA.publishedPetId);
    expect(result.tenant.slug).toBe(tenantA.slug);
    expect(result.fields.map((field) => field.id)).toEqual([
      tenantA.publicFieldId,
    ]);
  });

  it('é insensível à capitalização do código na URL', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug.toUpperCase(),
      tenantA.publishedCode.toUpperCase(),
    );

    expect(result.kind).toBe('profile');
  });

  it('responde 404 para código inexistente', async () => {
    const result = await resolvePublicProfileUncached(tenantA.slug, 'zzzzzzzz');
    expect(result.kind).toBe('not-found');
  });

  it('responde 404 para código correto no tenant errado', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug,
      tenantB.publishedCode,
    );
    expect(result.kind).toBe('not-found');
  });

  it('responde 404 para pet em rascunho', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug,
      tenantA.draftCode,
    );
    expect(result.kind).toBe('not-found');
  });

  it('mostra a página de tag ainda não ativada', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug,
      tenantA.unassignedCode,
    );

    expect(result.kind).toBe('unassigned');
    if (result.kind !== 'unassigned') return;
    expect(result.tenant?.slug).toBe(tenantA.slug);
  });

  it('mostra a página de tag inativa', async () => {
    const result = await resolvePublicProfileUncached(
      tenantA.slug,
      tenantA.disabledCode,
    );
    expect(result.kind).toBe('disabled');
  });

  it('responde 404 quando o tenant está suspenso', async () => {
    const db = adminClient();
    await db
      .from('camu_nfc_tenants')
      .update({ status: 'suspended' })
      .eq('id', tenantA.tenantId);

    try {
      const profile = await resolvePublicProfileUncached(
        tenantA.slug,
        tenantA.publishedCode,
      );
      expect(profile.kind).toBe('not-found');

      // Tenant suspenso também esconde o estado das tags.
      const unassigned = await resolvePublicProfileUncached(
        tenantA.slug,
        tenantA.unassignedCode,
      );
      expect(unassigned.kind).toBe('not-found');
    } finally {
      await db
        .from('camu_nfc_tenants')
        .update({ status: 'active' })
        .eq('id', tenantA.tenantId);
    }
  });
});

suite('slug imutável com tags emitidas (task 11.6)', () => {
  let tenant: TenantFixture;
  let camuAdmin: PlatformAdminFixture;

  beforeAll(async () => {
    tenant = await createTenantFixture('slug');
    camuAdmin = await createPlatformAdminFixture();
  });

  afterAll(async () => {
    await destroyTenantFixture(tenant);
    await destroyPlatformAdminFixture(camuAdmin);
  });

  it('bloqueia a alteração do slug quando existem tags emitidas', async () => {
    const db = camuAdmin.client;
    const { error } = await db
      .from('camu_nfc_tenants')
      .update({ slug: `${tenant.slug}-novo` })
      .eq('id', tenant.tenantId);

    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/tags/i);

    const { data } = await db
      .from('camu_nfc_tenants')
      .select('slug')
      .eq('id', tenant.tenantId)
      .single();

    expect(data?.slug).toBe(tenant.slug);
  });

  it('permite alterar o slug antes de qualquer tag emitida', async () => {
    const db = camuAdmin.client;
    const slug = `teste-sem-tags-${crypto.randomUUID().slice(0, 8)}`;

    const { data: created } = await db
      .from('camu_nfc_tenants')
      .insert({ slug, name: 'Sem tags' })
      .select()
      .single();

    try {
      const novo = `${slug}-novo`;
      const { error } = await db
        .from('camu_nfc_tenants')
        .update({ slug: novo })
        .eq('id', created!.id);

      expect(error).toBeNull();

      const { data } = await db
        .from('camu_nfc_tenants')
        .select('slug')
        .eq('id', created!.id)
        .single();

      expect(data?.slug).toBe(novo);
    } finally {
      await db.from('camu_nfc_tenants').delete().eq('id', created!.id);
    }
  });
});
