import type { SupabaseClient } from '@supabase/supabase-js';

import { generateCode } from '@/lib/codes';
import type { Database, Pet } from '@/lib/database.types';
import type { PetFieldInput, PetInput } from '@/lib/validation';

type Client = SupabaseClient<Database>;

const UNIQUE_VIOLATION = '23505';
const MAX_ATTEMPTS = 8;

export class PetError extends Error {}

/**
 * Cria o pet já com um código público e registra a linha correspondente em
 * `camu_nfc_tags` (design D4). O pet entra primeiro porque a tag referencia o
 * seu id; a colisão de código é resolvida por retry sobre
 * `unique (tenant_id, public_code)`.
 */
export async function createPetWithCode(
  client: Client,
  tenantId: string,
  values: PetInput,
  photoUrl: string | null,
): Promise<Pet> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const code = generateCode();

    const { data: pet, error } = await client
      .from('camu_nfc_pets')
      .insert({
        tenant_id: tenantId,
        public_code: code,
        name: values.name,
        species: values.species,
        breed: values.breed,
        owner_name: values.owner_name,
        owner_phone: values.owner_phone,
        address: values.address,
        notes: values.notes,
        photo_url: photoUrl,
        published: values.published,
        lost_mode: values.lost_mode,
      })
      .select()
      .single();

    if (error) {
      if (error.code === UNIQUE_VIOLATION) continue;
      throw new PetError(error.message);
    }

    const { error: tagError } = await client.from('camu_nfc_tags').insert({
      tenant_id: tenantId,
      code,
      pet_id: pet.id,
      status: 'assigned',
    });

    if (tagError) {
      // Sem a linha em `tags` o código ficaria fora do registro de emissões, o
      // que quebra a garantia de não reciclagem — melhor desfazer o pet.
      await client.from('camu_nfc_pets').delete().eq('id', pet.id);
      throw new PetError(tagError.message);
    }

    return pet;
  }

  throw new PetError(
    'Não foi possível gerar um código único para o pet; tente novamente.',
  );
}

/**
 * O `tenant_id` entra na cláusula da gravação, não só na leitura anterior: para
 * um camu_admin — que escreve em todos os tenants — é isso que impede um id de
 * pet de outro cliente de ser alterado a partir do cliente ativo (design D4).
 */
export async function updatePet(
  client: Client,
  petId: string,
  tenantId: string,
  values: PetInput,
  photoUrl: string | null | undefined,
): Promise<Pet> {
  const { data, error } = await client
    .from('camu_nfc_pets')
    .update({
      name: values.name,
      species: values.species,
      breed: values.breed,
      owner_name: values.owner_name,
      owner_phone: values.owner_phone,
      address: values.address,
      notes: values.notes,
      published: values.published,
      lost_mode: values.lost_mode,
      // `undefined` mantém a foto atual: upload que falhou não pode apagar a
      // imagem que já estava lá (spec pet-profile).
      ...(photoUrl === undefined ? {} : { photo_url: photoUrl }),
    })
    .eq('id', petId)
    .eq('tenant_id', tenantId)
    .select()
    .maybeSingle();

  if (error) throw new PetError(error.message);
  if (!data) throw new PetError('Pet não encontrado.');
  return data;
}

/**
 * Sincroniza os campos personalizados: remove os que sumiram do formulário,
 * atualiza os existentes e insere os novos, gravando a posição de cada um.
 */
export async function syncPetFields(
  client: Client,
  petId: string,
  fields: PetFieldInput[],
): Promise<void> {
  const keptIds = fields
    .map((field) => field.id)
    .filter((id): id is string => Boolean(id));

  const remove = client.from('camu_nfc_pet_fields').delete().eq('pet_id', petId);
  const { error: deleteError } = await (keptIds.length
    ? remove.not('id', 'in', `(${keptIds.map((id) => `"${id}"`).join(',')})`)
    : remove);

  if (deleteError) throw new PetError(deleteError.message);

  if (fields.length === 0) return;

  const { error } = await client.from('camu_nfc_pet_fields').upsert(
    fields.map((field, index) => ({
      ...(field.id ? { id: field.id } : {}),
      pet_id: petId,
      label: field.label,
      value: field.value,
      type: field.type,
      is_public: field.is_public,
      position: index,
    })),
  );

  if (error) throw new PetError(error.message);
}

/**
 * Exclusão do pet. Os campos personalizados saem por cascade no banco; a linha
 * em `camu_nfc_tags` permanece, porque um código emitido nunca é apagado (D4).
 *
 * As tags são liberadas antes do delete: o `on delete set null` sozinho
 * deixaria uma tag `assigned` sem pet, estado barrado pela constraint.
 */
export async function deletePet(
  client: Client,
  petId: string,
  tenantId: string,
): Promise<void> {
  const { error: tagError } = await client
    .from('camu_nfc_tags')
    .update({ pet_id: null, status: 'unassigned' })
    .eq('pet_id', petId)
    .eq('tenant_id', tenantId)
    .neq('status', 'disabled');

  if (tagError) throw new PetError(tagError.message);

  const { error } = await client
    .from('camu_nfc_pets')
    .delete()
    .eq('id', petId)
    .eq('tenant_id', tenantId);

  if (error) throw new PetError(error.message);
}
