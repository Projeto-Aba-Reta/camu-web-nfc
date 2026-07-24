'use server';

import { revalidatePath } from 'next/cache';

import { requirePlatformAdmin } from '@/lib/auth';
import {
  issueBatchForTenant,
  linkUserToTenant,
  ProvisioningError,
  unlinkUserFromTenant,
} from '@/lib/admin/provisioning';
import type { AdminState } from '@/lib/form-state';
import { createClient } from '@/lib/supabase/server';
import {
  disableTag,
  enableTag,
  linkTagToPet,
  TagError,
  unlinkTag,
} from '@/lib/tags';
import {
  tenantCreateSchema,
  tenantSlugUpdateSchema,
  tenantUserLinkSchema,
} from '@/lib/validation';

const UNIQUE_VIOLATION = '23505';

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Dados inválidos.';
}

export async function createTenant(
  _prevState: AdminState,
  formData: FormData,
): Promise<AdminState> {
  await requirePlatformAdmin();

  const parsed = tenantCreateSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug'),
  });

  if (!parsed.success) {
    return { error: firstIssue(parsed.error), success: null };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('camu_nfc_tenants')
    .insert({ name: parsed.data.name, slug: parsed.data.slug });

  if (error) {
    return {
      error:
        error.code === UNIQUE_VIOLATION
          ? 'Este slug já está em uso por outro cliente.'
          : error.message,
      success: null,
    };
  }

  revalidatePath('/admin');
  return { error: null, success: `Cliente ${parsed.data.name} criado.` };
}

/**
 * O slug só muda enquanto nenhuma tag foi emitida. A checagem também existe
 * como trigger no banco; aqui ela vira uma mensagem que explica o motivo
 * (task 5.4).
 */
export async function updateTenantSlug(
  _prevState: AdminState,
  formData: FormData,
): Promise<AdminState> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const parsed = tenantSlugUpdateSchema.safeParse({
    slug: formData.get('slug'),
  });

  if (!parsed.success) return { error: firstIssue(parsed.error), success: null };

  const supabase = await createClient();

  const { count } = await supabase
    .from('camu_nfc_tags')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId);

  if ((count ?? 0) > 0) {
    return {
      error:
        'Este cliente já tem tags emitidas. Mudar o slug quebraria as URLs já gravadas nas tags entregues.',
      success: null,
    };
  }

  const { error } = await supabase
    .from('camu_nfc_tenants')
    .update({ slug: parsed.data.slug })
    .eq('id', tenantId);

  if (error) {
    return {
      error:
        error.code === UNIQUE_VIOLATION
          ? 'Este slug já está em uso por outro cliente.'
          : error.message,
      success: null,
    };
  }

  revalidatePath('/admin');
  revalidatePath(`/admin/tenants/${tenantId}`);
  return { error: null, success: 'Slug atualizado.' };
}

export async function setTenantStatus(formData: FormData): Promise<void> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const status = formData.get('status') === 'suspended' ? 'suspended' : 'active';

  const supabase = await createClient();
  await supabase
    .from('camu_nfc_tenants')
    .update({ status })
    .eq('id', tenantId);

  revalidatePath('/admin');
  revalidatePath(`/admin/tenants/${tenantId}`);
}

export async function linkUser(
  _prevState: AdminState,
  formData: FormData,
): Promise<AdminState> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const parsed = tenantUserLinkSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
  });

  if (!parsed.success) return { error: firstIssue(parsed.error), success: null };

  try {
    await linkUserToTenant(tenantId, parsed.data.email, parsed.data.role);
  } catch (error) {
    return {
      error:
        error instanceof ProvisioningError
          ? error.message
          : 'Não foi possível vincular o usuário.',
      success: null,
    };
  }

  revalidatePath(`/admin/tenants/${tenantId}`);
  return { error: null, success: `${parsed.data.email} vinculado.` };
}

export async function unlinkUser(formData: FormData): Promise<void> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const userId = String(formData.get('user_id') ?? '');

  await unlinkUserFromTenant(tenantId, userId);
  revalidatePath(`/admin/tenants/${tenantId}`);
}

/**
 * Ciclo de vida da tag (task 3.5). As validações duras — tag já vinculada,
 * tenant cruzado, código imutável — estão no banco; aqui elas viram mensagem.
 */
export async function tagLifecycle(
  _prevState: AdminState,
  formData: FormData,
): Promise<AdminState> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const tagId = String(formData.get('tag_id') ?? '');
  const operation = String(formData.get('operation') ?? '');
  const supabase = await createClient();

  try {
    switch (operation) {
      case 'link': {
        const petId = String(formData.get('pet_id') ?? '');
        if (!petId) return { error: 'Escolha um pet.', success: null };
        await linkTagToPet(supabase, tagId, petId);
        break;
      }
      case 'unlink':
        await unlinkTag(supabase, tagId);
        break;
      case 'disable':
        await disableTag(supabase, tagId);
        break;
      case 'enable':
        await enableTag(supabase, tagId);
        break;
      default:
        return { error: 'Operação desconhecida.', success: null };
    }
  } catch (error) {
    return {
      error:
        error instanceof TagError
          ? error.message
          : 'Não foi possível atualizar a tag.',
      success: null,
    };
  }

  revalidatePath(`/admin/tenants/${tenantId}`);
  return { error: null, success: 'Tag atualizada.' };
}

export async function issueBatch(
  _prevState: AdminState,
  formData: FormData,
): Promise<AdminState> {
  await requirePlatformAdmin();

  const tenantId = String(formData.get('tenant_id') ?? '');
  const quantity = Number(formData.get('quantity'));

  try {
    const { tags } = await issueBatchForTenant(tenantId, quantity);
    revalidatePath(`/admin/tenants/${tenantId}`);
    return {
      error: null,
      success: `${tags.length} tags emitidas. Exporte as URLs para gravação.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Não foi possível emitir o lote.',
      success: null,
    };
  }
}
