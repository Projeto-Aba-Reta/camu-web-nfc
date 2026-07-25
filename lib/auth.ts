import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

import { resolveActiveTenant } from '@/lib/active-tenant';
import type { Tenant, TenantRole } from '@/lib/database.types';
import { createClient } from '@/lib/supabase/server';

export type UserContext = {
  user: User;
  tenant: Tenant | null;
  role: TenantRole | null;
  isPlatformAdmin: boolean;
};

/** Contexto do dashboard com o tenant já resolvido (`tenant` nunca é nulo). */
export type DashboardContext = UserContext & { tenant: Tenant };

/** Contexto do usuário logado, ou `null` quando não há sessão válida. */
export async function getCurrentUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [membership, platformAdmin] = await Promise.all([
    supabase
      .from('camu_nfc_tenant_users')
      .select('role, tenant:camu_nfc_tenants(*)')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('camu_nfc_platform_admins')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  const tenant = (membership.data?.tenant ?? null) as Tenant | null;

  return {
    user,
    tenant,
    role: (membership.data?.role as TenantRole | undefined) ?? null,
    isPlatformAdmin: Boolean(platformAdmin.data),
  };
}

/**
 * Contexto do dashboard sem redirecionar, com o cliente em contexto resolvido:
 * vínculo para usuários de cliente, cliente ativo (cookie) para um camu_admin.
 *
 * Para o admin o cliente ativo vence o vínculo quando existe: o vínculo é só o
 * valor inicial, e o seletor precisa poder levá-lo a qualquer cliente
 * (design D3). Quando ele opera um cliente que não é o seu, `role` é nulo —
 * preferível a sintetizar um papel que não existe no banco.
 */
export async function getDashboardContext(): Promise<UserContext | null> {
  const context = await getCurrentUserContext();
  if (!context || !context.isPlatformAdmin) return context;

  const supabase = await createClient();
  const active = await resolveActiveTenant(supabase);
  if (!active) return context;

  return {
    ...context,
    tenant: active,
    role: active.id === context.tenant?.id ? context.role : null,
  };
}

export async function requireUserContext(
  returnTo = '/app',
): Promise<UserContext> {
  const context = await getCurrentUserContext();
  if (!context) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return context;
}

/**
 * Guarda do dashboard: exige sessão e um cliente em contexto.
 *
 * Usuário de cliente sem vínculo vê a tela que explica a falta de vínculo; um
 * camu_admin sem cliente ativo escolhido vai escolher um, porque para ele o
 * dashboard é a ferramenta de suporte a qualquer cliente.
 */
export async function requireTenantContext(
  returnTo = '/app',
): Promise<DashboardContext> {
  const context = await getDashboardContext();
  if (!context) redirect(`/login?next=${encodeURIComponent(returnTo)}`);

  if (!context.tenant) {
    redirect(context.isPlatformAdmin ? '/app/clientes' : '/app/sem-acesso');
  }

  return context as DashboardContext;
}

/** Guarda da área da Camu: usuário de cliente volta para o próprio dashboard. */
export async function requirePlatformAdmin(
  returnTo = '/admin',
): Promise<UserContext> {
  const context = await requireUserContext(returnTo);
  if (!context.isPlatformAdmin) redirect('/app');
  return context;
}

/**
 * A Camu edita a marca de qualquer cliente; do lado do cliente, só o
 * administrador do petshop. `client_member` continua em somente leitura.
 */
export function canEditBranding({
  role,
  isPlatformAdmin,
}: Pick<UserContext, 'role' | 'isPlatformAdmin'>): boolean {
  return isPlatformAdmin || role === 'client_admin';
}
