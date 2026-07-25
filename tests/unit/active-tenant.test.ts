import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Tenant } from '@/lib/database.types';

/**
 * Resolução do cliente ativo do camu_admin (design D2/D3).
 *
 * O cookie não é fronteira de autorização: o que garante que ele não conceda
 * nada é a validação contra `camu_nfc_tenants` pelo client autenticado. Aqui
 * essa consulta é falsificada para exercitar as combinações de cookie e vínculo.
 */

const state = vi.hoisted(() => ({
  cookie: null as string | null,
  user: { id: 'user-1' } as { id: string } | null,
  membership: null as { role: string; tenant: unknown } | null,
  isPlatformAdmin: false,
  // Tenants que a consulta autenticada consegue enxergar, por id.
  visibleTenants: {} as Record<string, unknown>,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      state.cookie ? { name, value: state.cookie } : undefined,
    set: vi.fn(),
    delete: vi.fn(),
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => fakeClient(),
}));

function fakeClient() {
  return {
    auth: {
      getUser: async () => ({ data: { user: state.user } }),
    },
    from(table: string) {
      const filters: Record<string, unknown> = {};

      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          filters[column] = value;
          return builder;
        },
        maybeSingle: async () => {
          switch (table) {
            case 'camu_nfc_tenant_users':
              return { data: state.membership };
            case 'camu_nfc_platform_admins':
              return {
                data: state.isPlatformAdmin ? { user_id: state.user?.id } : null,
              };
            case 'camu_nfc_tenants':
              return {
                data: state.visibleTenants[String(filters.id)] ?? null,
              };
            default:
              return { data: null };
          }
        },
      };

      return builder;
    },
  };
}

function tenant(id: string, slug: string): Tenant {
  return {
    id,
    slug,
    name: `Cliente ${slug}`,
    logo_url: null,
    primary_color: null,
    links: {},
    status: 'active',
    created_at: '2026-07-24T00:00:00.000Z',
  };
}

const tenantA = tenant('tenant-a', 'cliente-a');
const tenantB = tenant('tenant-b', 'cliente-b');

beforeEach(() => {
  state.cookie = null;
  state.user = { id: 'user-1' };
  state.membership = null;
  state.isPlatformAdmin = false;
  state.visibleTenants = {};
  vi.resetModules();
});

describe('resolveActiveTenant', () => {
  it('devolve null sem cookie', async () => {
    const { resolveActiveTenant } = await import('@/lib/active-tenant');

    expect(await resolveActiveTenant(fakeClient() as never)).toBeNull();
  });

  it('devolve null quando o cookie aponta para cliente inexistente', async () => {
    state.cookie = 'tenant-que-nao-existe';
    const { resolveActiveTenant } = await import('@/lib/active-tenant');

    expect(await resolveActiveTenant(fakeClient() as never)).toBeNull();
  });

  it('devolve o cliente quando o cookie é válido', async () => {
    state.cookie = tenantA.id;
    state.visibleTenants = { [tenantA.id]: tenantA };
    const { resolveActiveTenant } = await import('@/lib/active-tenant');

    expect(await resolveActiveTenant(fakeClient() as never)).toEqual(tenantA);
  });
});

describe('getDashboardContext', () => {
  it('camu_admin sem cookie e sem vínculo fica sem cliente em contexto', async () => {
    state.isPlatformAdmin = true;
    const { getDashboardContext } = await import('@/lib/auth');

    const context = await getDashboardContext();

    expect(context?.tenant).toBeNull();
    expect(context?.isPlatformAdmin).toBe(true);
  });

  it('camu_admin com cookie válido opera o cliente do cookie, sem papel de vínculo', async () => {
    state.isPlatformAdmin = true;
    state.cookie = tenantB.id;
    state.visibleTenants = { [tenantB.id]: tenantB };
    const { getDashboardContext } = await import('@/lib/auth');

    const context = await getDashboardContext();

    expect(context?.tenant).toEqual(tenantB);
    expect(context?.role).toBeNull();
  });

  it('camu_admin com cookie inválido cai no vínculo, quando existe', async () => {
    state.isPlatformAdmin = true;
    state.cookie = 'tenant-que-nao-existe';
    state.membership = { role: 'client_admin', tenant: tenantA };
    const { getDashboardContext } = await import('@/lib/auth');

    const context = await getDashboardContext();

    expect(context?.tenant).toEqual(tenantA);
    expect(context?.role).toBe('client_admin');
  });

  it('camu_admin que opera o próprio cliente mantém o papel do vínculo', async () => {
    state.isPlatformAdmin = true;
    state.cookie = tenantA.id;
    state.membership = { role: 'client_admin', tenant: tenantA };
    state.visibleTenants = { [tenantA.id]: tenantA };
    const { getDashboardContext } = await import('@/lib/auth');

    const context = await getDashboardContext();

    expect(context?.tenant).toEqual(tenantA);
    expect(context?.role).toBe('client_admin');
  });

  it('usuário de cliente ignora o cookie e usa o vínculo', async () => {
    state.cookie = tenantB.id;
    state.visibleTenants = { [tenantB.id]: tenantB };
    state.membership = { role: 'client_member', tenant: tenantA };
    const { getDashboardContext } = await import('@/lib/auth');

    const context = await getDashboardContext();

    expect(context?.tenant).toEqual(tenantA);
    expect(context?.role).toBe('client_member');
  });

  it('sem sessão não há contexto', async () => {
    state.user = null;
    const { getDashboardContext } = await import('@/lib/auth');

    expect(await getDashboardContext()).toBeNull();
  });
});
