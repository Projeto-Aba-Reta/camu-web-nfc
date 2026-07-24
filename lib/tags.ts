import type { SupabaseClient } from '@supabase/supabase-js';

import { generateCode } from '@/lib/codes';
import type { Database, Tag } from '@/lib/database.types';
import { siteUrl } from '@/lib/env';

type Client = SupabaseClient<Database>;

const UNIQUE_VIOLATION = '23505';
const MAX_ATTEMPTS = 8;

export class TagError extends Error {}

/**
 * Emite um código e grava a linha correspondente em `camu_nfc_tags`.
 *
 * Toda criação de código passa por aqui, inclusive a do cadastro de pet: é o
 * que mantém `camu_nfc_tags` como registro único de tudo que já foi emitido
 * (design D4). A colisão é tratada por retry sobre a constraint
 * `unique (tenant_id, code)`, não por checagem prévia — que teria condição de
 * corrida entre a consulta e a inserção (design D5).
 */
export async function issueTag(
  client: Client,
  params: { tenantId: string; petId?: string | null; batchId?: string | null },
): Promise<Tag> {
  const { tenantId, petId = null, batchId = null } = params;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const { data, error } = await client
      .from('camu_nfc_tags')
      .insert({
        tenant_id: tenantId,
        code: generateCode(),
        pet_id: petId,
        status: petId ? 'assigned' : 'unassigned',
        batch_id: batchId,
      })
      .select()
      .single();

    if (!error) return data;
    if (error.code !== UNIQUE_VIOLATION) throw new TagError(error.message);
  }

  throw new TagError(
    'Não foi possível gerar um código único; tente novamente em instantes.',
  );
}

/** Emite um lote de tags `unassigned` para um tenant (task 3.3). */
export async function issueTagBatch(
  client: Client,
  tenantId: string,
  quantity: number,
): Promise<{ batchId: string; tags: Tag[] }> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    throw new TagError('A quantidade do lote deve estar entre 1 e 1000.');
  }

  const batchId = crypto.randomUUID();

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    // Códigos distintos entre si antes de ir ao banco; a constraint cuida da
    // colisão com códigos já emitidos.
    const codes = new Set<string>();
    while (codes.size < quantity) codes.add(generateCode());

    const { data, error } = await client
      .from('camu_nfc_tags')
      .insert(
        [...codes].map((code) => ({
          tenant_id: tenantId,
          code,
          status: 'unassigned' as const,
          batch_id: batchId,
        })),
      )
      .select();

    // O insert é uma única instrução: se colidiu, nada foi gravado e o lote
    // inteiro pode ser regerado sem risco de duplicar.
    if (!error) return { batchId, tags: data };
    if (error.code !== UNIQUE_VIOLATION) throw new TagError(error.message);
  }

  throw new TagError('Não foi possível emitir o lote; tente novamente.');
}

/** URLs completas prontas para gravação nas tags físicas (task 3.4). */
export function tagUrls(slug: string, tags: Pick<Tag, 'code'>[]): string[] {
  const base = siteUrl();
  return tags.map((tag) => `${base}/${slug}/${tag.code}`);
}

export function tagUrlsAsCsv(slug: string, tags: Pick<Tag, 'code'>[]): string {
  const rows = tags.map((tag) => `${tag.code},${siteUrl()}/${slug}/${tag.code}`);
  return ['codigo,url', ...rows].join('\n');
}

/**
 * Vincula uma tag livre a um pet. O `eq('status', 'unassigned')` é o que torna
 * a rejeição de tag já vinculada resistente a duas requisições simultâneas; o
 * cruzamento entre tenants é barrado pelo trigger no banco.
 */
export async function linkTagToPet(
  client: Client,
  tagId: string,
  petId: string,
): Promise<Tag> {
  const { data, error } = await client
    .from('camu_nfc_tags')
    .update({ pet_id: petId, status: 'assigned' })
    .eq('id', tagId)
    .eq('status', 'unassigned')
    .is('pet_id', null)
    .select()
    .maybeSingle();

  if (error) throw new TagError(error.message);
  if (!data) {
    throw new TagError(
      'Tag indisponível: ela já está vinculada a um pet ou foi desativada.',
    );
  }
  return data;
}

/**
 * Desvincula a tag. O código continua registrado em `camu_nfc_tags` para
 * sempre — pets novos recebem códigos gerados, nunca códigos liberados
 * (design D4).
 */
export async function unlinkTag(client: Client, tagId: string): Promise<Tag> {
  const { data, error } = await client
    .from('camu_nfc_tags')
    .update({ pet_id: null, status: 'unassigned' })
    .eq('id', tagId)
    .neq('status', 'disabled')
    .select()
    .maybeSingle();

  if (error) throw new TagError(error.message);
  if (!data) throw new TagError('Tag não encontrada ou desativada.');
  return data;
}

/** Desativa a tag: a URL passa a exibir a página de tag inativa. */
export async function disableTag(client: Client, tagId: string): Promise<Tag> {
  const { data, error } = await client
    .from('camu_nfc_tags')
    .update({ status: 'disabled' })
    .eq('id', tagId)
    .select()
    .maybeSingle();

  if (error) throw new TagError(error.message);
  if (!data) throw new TagError('Tag não encontrada.');
  return data;
}

/** Reativa a tag, voltando ao estado coerente com o vínculo atual. */
export async function enableTag(client: Client, tagId: string): Promise<Tag> {
  const { data: tag, error: readError } = await client
    .from('camu_nfc_tags')
    .select()
    .eq('id', tagId)
    .maybeSingle();

  if (readError) throw new TagError(readError.message);
  if (!tag) throw new TagError('Tag não encontrada.');

  const { data, error } = await client
    .from('camu_nfc_tags')
    .update({ status: tag.pet_id ? 'assigned' : 'unassigned' })
    .eq('id', tagId)
    .select()
    .maybeSingle();

  if (error) throw new TagError(error.message);
  if (!data) throw new TagError('Tag não encontrada.');
  return data;
}
