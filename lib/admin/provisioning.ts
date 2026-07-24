/**
 * Rotinas administrativas da Camu que precisam ignorar RLS — a exceção
 * explícita prevista no design D2. Tudo que usa `service_role` mora aqui, e
 * cada função exige que o chamador já tenha passado por `requirePlatformAdmin`.
 *
 * Este módulo não pode ser importado por código de cliente.
 */
import 'server-only';

import { issueTagBatch } from '@/lib/tags';
import { createAdminClient } from '@/lib/supabase/server';

export class ProvisioningError extends Error {}

/** Emite um lote de tags `unassigned` para um tenant (task 3.3). */
export async function issueBatchForTenant(tenantId: string, quantity: number) {
  return issueTagBatch(createAdminClient(), tenantId, quantity);
}

/**
 * Vincula um usuário existente do Supabase Auth a um tenant. A busca por
 * e-mail exige a API administrativa; a constraint `unique (user_id)` garante
 * que um usuário pertence a um único tenant (design D3).
 */
export async function linkUserToTenant(
  tenantId: string,
  email: string,
  role: 'client_admin' | 'client_member',
) {
  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new ProvisioningError(error.message);

  const normalized = email.trim().toLowerCase();
  const user = data.users.find(
    (candidate) => candidate.email?.toLowerCase() === normalized,
  );

  if (!user) {
    throw new ProvisioningError(
      'Nenhum usuário com esse e-mail. Crie a conta no Supabase Auth antes de vincular.',
    );
  }

  const { error: linkError } = await admin
    .from('camu_nfc_tenant_users')
    .insert({ tenant_id: tenantId, user_id: user.id, role });

  if (linkError) {
    if (linkError.code === '23505') {
      throw new ProvisioningError(
        'Este usuário já está vinculado a um cliente. Um usuário pertence a um único cliente.',
      );
    }
    throw new ProvisioningError(linkError.message);
  }
}

export async function unlinkUserFromTenant(tenantId: string, userId: string) {
  const { error } = await createAdminClient()
    .from('camu_nfc_tenant_users')
    .delete()
    .eq('tenant_id', tenantId)
    .eq('user_id', userId);

  if (error) throw new ProvisioningError(error.message);
}

/** E-mails dos usuários vinculados, para exibir na tela de gestão. */
export async function emailsForUsers(
  userIds: string[],
): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};

  const { data, error } = await createAdminClient().auth.admin.listUsers({
    perPage: 1000,
  });
  if (error) throw new ProvisioningError(error.message);

  const map: Record<string, string> = {};
  for (const user of data.users) {
    if (userIds.includes(user.id)) map[user.id] = user.email ?? '(sem e-mail)';
  }
  return map;
}
