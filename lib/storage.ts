import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { validateImage } from '@/lib/image';

export const IMAGE_BUCKET = 'pet-photos';

export class UploadError extends Error {}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Sobe uma imagem para `<tenant_id>/<pasta>/…`. O prefixo com o tenant é o que
 * a policy do Storage checa, então o caminho não é convenção estética: é a
 * fronteira de escrita entre clientes.
 */
export async function uploadImage(
  client: SupabaseClient<Database>,
  tenantId: string,
  folder: 'pets' | 'branding',
  file: File,
): Promise<string> {
  const validationError = validateImage(file);
  if (validationError) throw new UploadError(validationError);

  const extension = EXTENSIONS[file.type];
  const path = `${tenantId}/${folder}/${crypto.randomUUID()}.${extension}`;

  const { error } = await client.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) throw new UploadError(error.message);

  return client.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Um `input[type=file]` vazio chega como File de 0 byte — não é upload. */
export function hasUpload(value: FormDataEntryValue | null): value is File {
  return value instanceof File && value.size > 0;
}
