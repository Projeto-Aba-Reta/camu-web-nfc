import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

import type { Tenant, TenantRole } from '@/lib/database.types';
import { createClient } from '@/lib/supabase/server';

export type UserContext = {
  user: User;
  tenant: Tenant | null;
  role: TenantRole | null;
  isPlatformAdmin: boolean;
};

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

export async function requireUserContext(
  returnTo = '/app',
): Promise<UserContext> {
  const context = await getCurrentUserContext();
  if (!context) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return context;
}

/** Contexto do dashboard: exige sessão e vínculo com um tenant ativo. */
export async function requireTenantContext(
  returnTo = '/app',
): Promise<UserContext & { tenant: Tenant; role: TenantRole }> {
  const context = await requireUserContext(returnTo);

  if (!context.tenant || !context.role) {
    // Usuário autenticado sem vínculo: um camu_admin cai na área da Camu, os
    // demais veem a tela explicando que falta vínculo.
    redirect(context.isPlatformAdmin ? '/admin' : '/app/sem-acesso');
  }

  return context as UserContext & { tenant: Tenant; role: TenantRole };
}

/** Guarda da área da Camu: usuário de cliente volta para o próprio dashboard. */
export async function requirePlatformAdmin(
  returnTo = '/admin',
): Promise<UserContext> {
  const context = await requireUserContext(returnTo);
  if (!context.isPlatformAdmin) redirect('/app');
  return context;
}

export function canEditBranding(role: TenantRole | null): boolean {
  return role === 'client_admin';
}
