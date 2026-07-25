import type { SupabaseClient } from '@supabase/supabase-js';

import type { AuditAction, AuditEntity, Database } from '@/lib/database.types';

type Client = SupabaseClient<Database>;

type Entry = {
  tenantId: string;
  entity: AuditEntity;
  entityId?: string | null;
  action: AuditAction;
};

/**
 * Registra uma escrita feita pela Camu nos dados de um cliente (design D6).
 *
 * A gravação falha em silêncio de propósito: a trilha existe para dar
 * rastreabilidade ao suporte, e perder um registro é preferível a abortar a
 * operação que o usuário acabou de pedir. `actor_id` vem do `auth.uid()` no
 * default da coluna — a policy exige que seja o próprio autor.
 *
 * Chamar apenas quando o autor é platform admin: para um usuário do cliente a
 * policy negaria o insert, e a escrita dele não é ação da Camu.
 */
export async function recordAdminAction(
  client: Client,
  { tenantId, entity, entityId = null, action }: Entry,
): Promise<void> {
  const { error } = await client.from('camu_nfc_admin_audit').insert({
    tenant_id: tenantId,
    entity,
    entity_id: entityId,
    action,
  });

  if (error) {
    console.error('[audit] não foi possível registrar a ação', {
      tenantId,
      entity,
      entityId,
      action,
      message: error.message,
    });
  }
}
