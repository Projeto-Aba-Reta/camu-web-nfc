/**
 * O telefone do tutor existe para uma ação: quem achou o pet toca no botão e
 * liga. Por isso guardamos o número em E.164 (`+55...`), formato que `tel:` e
 * o WhatsApp aceitam sem ambiguidade, e exibimos formatado só na tela.
 */

const BR_COUNTRY_CODE = '55';

export function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, '');
}

/**
 * Normaliza para E.164. Números brasileiros digitados sem DDI (10 ou 11
 * dígitos) recebem `+55` — é o caso esmagadoramente comum no cadastro.
 * Devolve `null` quando o número não é discável.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  const digits = digitsOnly(trimmed);
  if (!digits) return null;

  if (trimmed.startsWith('+')) {
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
  }

  if (digits.length === 10 || digits.length === 11) {
    return `+${BR_COUNTRY_CODE}${digits}`;
  }

  if (
    digits.startsWith(BR_COUNTRY_CODE) &&
    (digits.length === 12 || digits.length === 13)
  ) {
    return `+${digits}`;
  }

  return null;
}

export function isDialablePhone(raw: string | null | undefined): boolean {
  return normalizePhone(raw) !== null;
}

/** `+5511988887777` → `(11) 98888-7777`; outros DDIs saem como estão. */
export function formatPhone(e164: string): string {
  const digits = digitsOnly(e164);

  if (digits.startsWith(BR_COUNTRY_CODE) && digits.length >= 12) {
    const local = digits.slice(2);
    const ddd = local.slice(0, 2);
    const rest = local.slice(2);
    const head = rest.length === 9 ? rest.slice(0, 5) : rest.slice(0, 4);
    const tail = rest.slice(head.length);
    return `(${ddd}) ${head}-${tail}`;
  }

  return e164;
}

export function telHref(e164: string): string {
  return `tel:${e164}`;
}

/** wa.me exige o número só com dígitos, sem `+`. */
export function whatsappHref(e164: string, message?: string): string {
  const base = `https://wa.me/${digitsOnly(e164)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
