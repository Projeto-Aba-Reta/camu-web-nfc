import 'server-only';

import { cookies } from 'next/headers';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Tenant } from '@/lib/database.types';

/**
 * Cliente ativo do camu_admin (design D2).
 *
 * O cookie NÃO é fronteira de autorização e por isso não é assinado: ele apenas
 * escolhe entre tenants que o platform admin já pode ler e gravar por RLS. Um
 * cookie forjado por um usuário de cliente não concede nada — as policies
 * continuam restringindo o resultado ao tenant do vínculo dele.
 *
 * Consequência prática: o valor é sempre validado contra `camu_nfc_tenants`
 * antes do uso, e descartado quando não resolve.
 */
export const ACTIVE_TENANT_COOKIE = 'camu_nfc_admin_tenant';

/** Expira com a sessão do navegador: suporte é atividade pontual, não estado. */
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
} as const;

export async function readActiveTenantId(): Promise<string | null> {
  const store = await cookies();
  return store.get(ACTIVE_TENANT_COOKIE)?.value || null;
}

export async function writeActiveTenantId(tenantId: string): Promise<void> {
  const store = await cookies();
  store.set(ACTIVE_TENANT_COOKIE, tenantId, COOKIE_OPTIONS);
}

export async function clearActiveTenant(): Promise<void> {
  const store = await cookies();
  store.delete(ACTIVE_TENANT_COOKIE);
}

/**
 * Tenant apontado pelo cookie, ou `null` quando não há cookie ou ele aponta
 * para um cliente que não existe mais.
 *
 * A leitura passa pelo client autenticado de propósito: quem não é platform
 * admin não enxerga tenants além do próprio, então um cookie forjado resolve
 * para `null` — a validação e a autorização são a mesma consulta.
 */
export async function resolveActiveTenant(
  client: SupabaseClient<Database>,
): Promise<Tenant | null> {
  const tenantId = await readActiveTenantId();
  if (!tenantId) return null;

  const { data } = await client
    .from('camu_nfc_tenants')
    .select('*')
    .eq('id', tenantId)
    .maybeSingle();

  return data ?? null;
}
