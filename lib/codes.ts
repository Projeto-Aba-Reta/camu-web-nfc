import { customAlphabet } from 'nanoid';

/**
 * Alfabeto de 32 símbolos sem os pares visualmente ambíguos `0`/`o`, `1`/`l`:
 * o código é lido em voz alta e digitado à mão quando a tag falha (design D5).
 * Com 8 caracteres são 40 bits — enumerar os perfis é inviável na escala do
 * produto.
 */
export const CODE_ALPHABET = '23456789abcdefghijkmnpqrstuvwxyz';
export const CODE_LENGTH = 8;

const nanoid = customAlphabet(CODE_ALPHABET, CODE_LENGTH);

export function generateCode(): string {
  return nanoid();
}

/**
 * O alfabeto é só minúsculo, então a URL com capitalização diferente resolve
 * para o mesmo pet — comportamento determinístico exigido pelo spec
 * `public-profile-page`.
 */
export function normalizeCode(raw: string): string {
  return raw.trim().toLowerCase();
}

const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function isValidCode(raw: string): boolean {
  return CODE_PATTERN.test(normalizeCode(raw));
}
