import { unstable_cache } from 'next/cache';

import { PUBLIC_PROFILE_TTL_SECONDS, petTag, profileTag } from '@/lib/cache';
import { normalizeCode } from '@/lib/codes';
import type { Pet, PetField, Tenant } from '@/lib/database.types';
import { createAnonClient } from '@/lib/supabase/server';

export type PublicProfile = {
  kind: 'profile';
  pet: Pet;
  fields: PetField[];
  tenant: Tenant;
};

export type PublicResolution =
  | PublicProfile
  | { kind: 'unassigned'; tenant: Tenant | null }
  | { kind: 'disabled'; tenant: Tenant | null }
  | { kind: 'not-found' };

/**
 * Resolução da rota pública em duas etapas (design D6).
 *
 * A consulta usa o client anônimo: as policies do papel `anon` já filtram pet
 * em rascunho, tenant suspenso e campo privado, então nada disso depende de um
 * `where` da aplicação — e a resposta pode ser cacheada sem depender de quem
 * está visitando.
 */
export async function resolvePublicProfileUncached(
  slug: string,
  code: string,
): Promise<PublicResolution> {
  const supabase = createAnonClient();
  const normalizedSlug = slug.trim().toLowerCase();
  const normalizedCode = normalizeCode(code);

  // Etapa 1: o caso comum — pet publicado de tenant ativo — em uma consulta.
  const { data: pet } = await supabase
    .from('camu_nfc_pets')
    .select('*, tenant:camu_nfc_tenants!inner(*), fields:camu_nfc_pet_fields(*)')
    .eq('tenant.slug', normalizedSlug)
    .eq('public_code', normalizedCode)
    .eq('published', true)
    .order('position', { referencedTable: 'fields', ascending: true })
    .maybeSingle();

  if (pet) {
    const { tenant, fields, ...rest } = pet as unknown as Pet & {
      tenant: Tenant;
      fields: PetField[];
    };
    return { kind: 'profile', pet: rest as Pet, fields: fields ?? [], tenant };
  }

  // Etapa 2: só o caso raro paga a segunda consulta, para distinguir tag
  // emitida sem pet, tag desativada e código inexistente.
  const { data: tagState } = await supabase.rpc('camu_nfc_public_tag_state', {
    p_slug: normalizedSlug,
    p_code: normalizedCode,
  });

  if (tagState !== 'unassigned' && tagState !== 'disabled') {
    // Código inexistente, de outro tenant, de tenant suspenso ou de pet em
    // rascunho caem todos no mesmo 404: distinguir vazaria a existência do
    // registro (spec public-profile-page).
    return { kind: 'not-found' };
  }

  const { data: tenant } = await supabase
    .from('camu_nfc_tenants')
    .select('*')
    .eq('slug', normalizedSlug)
    .maybeSingle();

  return { kind: tagState, tenant: tenant ?? null };
}

export function resolvePublicProfile(
  slug: string,
  code: string,
): Promise<PublicResolution> {
  const normalizedSlug = slug.trim().toLowerCase();
  const normalizedCode = normalizeCode(code);

  return unstable_cache(
    () => resolvePublicProfileUncached(normalizedSlug, normalizedCode),
    ['public-profile', normalizedSlug, normalizedCode],
    {
      revalidate: PUBLIC_PROFILE_TTL_SECONDS,
      tags: [profileTag(normalizedSlug, normalizedCode)],
    },
  )();
}

/** Tag de cache do perfil já resolvido — usada pelas mutations. */
export function tagsForPet(pet: Pick<Pet, 'id'>): string[] {
  return [petTag(pet.id)];
}
