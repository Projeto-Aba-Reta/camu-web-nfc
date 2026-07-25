'use server';

import { revalidatePath } from 'next/cache';

import { recordAdminAction } from '@/lib/audit';
import { canEditBranding, requireTenantContext } from '@/lib/auth';
import { revalidatePet } from '@/lib/cache';
import { createClient } from '@/lib/supabase/server';
import { hasUpload, uploadImage, UploadError } from '@/lib/storage';
import type { BrandingState } from '@/lib/form-state';
import { tenantBrandingSchema } from '@/lib/validation';

export async function saveBranding(
  _prevState: BrandingState,
  formData: FormData,
): Promise<BrandingState> {
  const context = await requireTenantContext('/app/settings');
  const { tenant } = context;

  // A negação também existe no trigger do banco; aqui ela vira mensagem.
  if (!canEditBranding(context)) {
    return {
      error: 'Seu papel não permite alterar a marca do cliente.',
      success: null,
      fieldErrors: {},
    };
  }

  const parsed = tenantBrandingSchema.safeParse({
    name: formData.get('name'),
    primary_color: formData.get('primary_color'),
    links: {
      whatsapp: formData.get('whatsapp'),
      instagram: formData.get('instagram'),
      website: formData.get('website'),
    },
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.') || '_';
      fieldErrors[key] ??= issue.message;
    }
    // Branding inválido não sobrescreve o anterior (spec tenant-management).
    return { error: null, success: null, fieldErrors };
  }

  const supabase = await createClient();

  let logoUrl: string | undefined;
  const logo = formData.get('logo');
  if (hasUpload(logo)) {
    try {
      logoUrl = await uploadImage(supabase, tenant.id, 'branding', logo);
    } catch (error) {
      return {
        error:
          error instanceof UploadError
            ? error.message
            : 'Não foi possível enviar o logo.',
        success: null,
        fieldErrors: {},
      };
    }
  } else if (formData.get('remove_logo') === 'true') {
    logoUrl = undefined;
  }

  const { error } = await supabase
    .from('camu_nfc_tenants')
    .update({
      name: parsed.data.name,
      primary_color: parsed.data.primary_color,
      links: parsed.data.links,
      ...(formData.get('remove_logo') === 'true'
        ? { logo_url: null }
        : logoUrl
          ? { logo_url: logoUrl }
          : {}),
    })
    .eq('id', tenant.id);

  if (error) {
    return { error: error.message, success: null, fieldErrors: {} };
  }

  if (context.isPlatformAdmin) {
    await recordAdminAction(supabase, {
      tenantId: tenant.id,
      entity: 'tenant',
      entityId: tenant.id,
      action: 'update',
    });
  }

  // O branding aparece em toda página pública do tenant, então todas precisam
  // ser revalidadas — daí a invalidação por pet, e não por URL.
  const { data: pets } = await supabase
    .from('camu_nfc_pets')
    .select('id, public_code')
    .eq('tenant_id', tenant.id);

  for (const pet of pets ?? []) {
    revalidatePet(pet.id, tenant.slug, pet.public_code);
  }

  revalidatePath('/app/settings');

  return { error: null, success: 'Marca atualizada.', fieldErrors: {} };
}
