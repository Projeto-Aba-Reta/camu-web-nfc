'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { clearActiveTenant, writeActiveTenantId } from '@/lib/active-tenant';
import { requirePlatformAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

/** Só caminhos internos: um valor absoluto viraria um redirect aberto. */
function safeNext(raw: FormDataEntryValue | null, fallback: string): string {
  const value = typeof raw === 'string' ? raw : '';
  return value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}

/**
 * Define o cliente que o camu_admin está operando no dashboard.
 *
 * A existência do tenant é checada pelo client autenticado: quem não é platform
 * admin não enxerga tenants além do próprio, então a mesma consulta serve de
 * validação e de autorização.
 */
export async function setActiveTenant(formData: FormData): Promise<void> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const next = safeNext(formData.get('next'), '/app');

  if (!tenantId) redirect('/app/clientes');

  const supabase = await createClient();
  const { data: tenant } = await supabase
    .from('camu_nfc_tenants')
    .select('id')
    .eq('id', tenantId)
    .maybeSingle();

  if (!tenant) redirect('/app/clientes');

  await writeActiveTenantId(tenant.id);

  revalidatePath('/app', 'layout');
  redirect(next);
}

/** Sai do contexto de suporte: o admin volta a não operar nenhum cliente. */
export async function unsetActiveTenant(): Promise<void> {
  await requirePlatformAdmin();
  await clearActiveTenant();

  revalidatePath('/app', 'layout');
  redirect('/app/clientes');
}
