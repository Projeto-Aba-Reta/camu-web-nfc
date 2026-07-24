/**
 * Validação de imagem compartilhada entre o formulário (antes do upload) e a
 * Server Action (antes de tocar no Storage).
 *
 * Módulo separado de `lib/validation.ts` de propósito: aquele importa zod, e o
 * formulário roda no navegador — não faz sentido baixar o validador inteiro
 * para checar tipo e tamanho de arquivo.
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function validateImage(file: File): string | null {
  if (
    !ALLOWED_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_TYPES)[number],
    )
  ) {
    return 'Formato não suportado. Envie uma imagem JPEG, PNG ou WebP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Imagem acima do limite de 5 MB. A foto anterior foi mantida.';
  }
  return null;
}
