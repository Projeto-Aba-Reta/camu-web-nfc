import { formatPhone, normalizePhone, telHref } from '@/lib/phone';

import type { ProfileFieldView } from './types';

/** O tipo do campo existe para virar ação: telefone disca, URL abre. */
export function PetFieldValue({ field }: { field: ProfileFieldView }) {
  const value = field.value?.trim();
  if (!value) return null;

  if (field.type === 'phone') {
    const e164 = normalizePhone(value);
    if (e164) {
      return (
        <a href={telHref(e164)} className="font-medium text-brand underline">
          {formatPhone(e164)}
        </a>
      );
    }
  }

  if (field.type === 'url' && /^https?:\/\//.test(value)) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium break-all text-brand underline"
      >
        {value.replace(/^https?:\/\//, '')}
      </a>
    );
  }

  if (field.type === 'date') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return (
        <span className="font-medium text-ink">
          {new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(parsed)}
        </span>
      );
    }
  }

  return <span className="font-medium text-ink">{value}</span>;
}
