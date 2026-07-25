'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { recordAdminAction } from '@/lib/audit';
import { requireTenantContext } from '@/lib/auth';
import { revalidatePet } from '@/lib/cache';
import {
  createPetWithCode,
  deletePet as deletePetRow,
  syncPetFields,
  updatePet,
  PetError,
} from '@/lib/pets';
import { createClient } from '@/lib/supabase/server';
import { hasUpload, uploadImage, UploadError } from '@/lib/storage';
import type { PetFormState } from '@/lib/form-state';
import { petFieldSchema, petSchema } from '@/lib/validation';

function readBoolean(formData: FormData, name: string): boolean {
  return formData.get(name) === 'on' || formData.get(name) === 'true';
}

function parsePet(formData: FormData) {
  return petSchema.safeParse({
    name: formData.get('name'),
    species: formData.get('species'),
    breed: formData.get('breed'),
    owner_name: formData.get('owner_name'),
    owner_phone: formData.get('owner_phone'),
    address: formData.get('address'),
    notes: formData.get('notes'),
    published: readBoolean(formData, 'published'),
    lost_mode: readBoolean(formData, 'lost_mode'),
  });
}

function parseFields(formData: FormData) {
  const raw = String(formData.get('fields_json') ?? '[]');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false as const, error: 'Não foi possível ler os campos personalizados.' };
  }

  const result = petFieldSchema.array().safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    const index = typeof issue.path[0] === 'number' ? issue.path[0] + 1 : null;
    return {
      ok: false as const,
      error: index
        ? `Campo personalizado ${index}: ${issue.message}`
        : issue.message,
    };
  }

  return { ok: true as const, fields: result.data };
}

function flattenIssues(error: {
  issues: { path: PropertyKey[]; message: string }[];
}): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_');
    fieldErrors[key] ??= issue.message;
  }
  return fieldErrors;
}

export async function savePet(
  _prevState: PetFormState,
  formData: FormData,
): Promise<PetFormState> {
  const { tenant, isPlatformAdmin } = await requireTenantContext();
  const supabase = await createClient();

  const petId = String(formData.get('id') ?? '') || null;

  const parsed = parsePet(formData);
  if (!parsed.success) {
    return { error: null, fieldErrors: flattenIssues(parsed.error) };
  }

  const fields = parseFields(formData);
  if (!fields.ok) return { error: fields.error, fieldErrors: {} };

  // Upload antes da gravação: se a imagem for recusada, nada muda no pet e a
  // foto anterior continua no ar (spec pet-profile).
  let photoUrl: string | null | undefined = undefined;
  const photo = formData.get('photo');
  if (hasUpload(photo)) {
    try {
      photoUrl = await uploadImage(supabase, tenant.id, 'pets', photo);
    } catch (error) {
      return {
        error:
          error instanceof UploadError
            ? error.message
            : 'Não foi possível enviar a foto.',
        fieldErrors: {},
      };
    }
  } else if (formData.get('remove_photo') === 'true') {
    photoUrl = null;
  }

  let savedId = petId;

  try {
    if (petId) {
      await updatePet(supabase, petId, tenant.id, parsed.data, photoUrl);
    } else {
      const pet = await createPetWithCode(
        supabase,
        tenant.id,
        parsed.data,
        photoUrl ?? null,
      );
      savedId = pet.id;
    }

    await syncPetFields(supabase, savedId!, fields.fields);
  } catch (error) {
    return {
      error:
        error instanceof PetError
          ? error.message
          : 'Não foi possível salvar o pet.',
      fieldErrors: {},
    };
  }

  if (isPlatformAdmin) {
    await recordAdminAction(supabase, {
      tenantId: tenant.id,
      entity: 'pet',
      entityId: savedId,
      action: petId ? 'update' : 'create',
    });
  }

  const { data: saved } = await supabase
    .from('camu_nfc_pets')
    .select('id, public_code')
    .eq('id', savedId!)
    .eq('tenant_id', tenant.id)
    .single();

  if (saved) revalidatePet(saved.id, tenant.slug, saved.public_code);
  revalidatePath('/app');
  redirect(`/app/pets/${savedId}?salvo=1`);
}

export async function deletePet(formData: FormData): Promise<void> {
  const { tenant, isPlatformAdmin } = await requireTenantContext();
  const supabase = await createClient();

  const petId = String(formData.get('id') ?? '');
  if (!petId) redirect('/app');

  const { data: pet } = await supabase
    .from('camu_nfc_pets')
    .select('id, public_code')
    .eq('id', petId)
    .eq('tenant_id', tenant.id)
    .maybeSingle();

  await deletePetRow(supabase, petId, tenant.id);

  if (isPlatformAdmin) {
    await recordAdminAction(supabase, {
      tenantId: tenant.id,
      entity: 'pet',
      entityId: petId,
      action: 'delete',
    });
  }

  if (pet) revalidatePet(pet.id, tenant.slug, pet.public_code);
  revalidatePath('/app');
  redirect('/app');
}
