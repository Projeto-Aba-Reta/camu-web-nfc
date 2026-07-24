'use client';

import type { ProfileFieldView } from '@/components/public/types';
import type { PetFieldType } from '@/lib/database.types';

const TYPE_LABELS: Record<PetFieldType, string> = {
  text: 'Texto',
  phone: 'Telefone',
  url: 'Link',
  date: 'Data',
};

type Props = {
  fields: ProfileFieldView[];
  onChange: (fields: ProfileFieldView[]) => void;
};

/**
 * Editor dos campos personalizados: rótulo, valor, tipo, visibilidade e ordem.
 * A posição enviada ao servidor é o índice na lista, então reordenar aqui é o
 * que muda a ordem na página pública (spec pet-profile).
 */
export function PetFieldsEditor({ fields, onChange }: Props) {
  function update(index: number, patch: Partial<ProfileFieldView>) {
    onChange(
      fields.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    );
  }

  function remove(index: number) {
    onChange(fields.filter((_, i) => i !== index));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next.map((field, i) => ({ ...field, position: i })));
  }

  function add() {
    onChange([
      ...fields,
      {
        id: `new-${crypto.randomUUID()}`,
        label: '',
        value: '',
        type: 'text',
        // Padrão privado: um campo novo não vaza para a página pública sem uma
        // decisão explícita do petshop (design, riscos).
        is_public: false,
        position: fields.length,
      },
    ]);
  }

  return (
    <div className="flex flex-col gap-3">
      {fields.map((field, index) => (
        <div
          key={field.id}
          className="flex flex-col gap-2 rounded-xl border border-line bg-surface-alt p-3"
        >
          <div className="flex gap-2">
            <input
              value={field.label}
              onChange={(event) => update(index, { label: event.target.value })}
              placeholder="Rótulo (ex.: Veterinário)"
              aria-label={`Rótulo do campo ${index + 1}`}
              className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            />
            <select
              value={field.type}
              onChange={(event) =>
                update(index, { type: event.target.value as PetFieldType })
              }
              aria-label={`Tipo do campo ${index + 1}`}
              className="min-h-11 shrink-0 rounded-lg border border-line bg-surface px-2 text-sm"
            >
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <input
            value={field.value ?? ''}
            onChange={(event) => update(index, { value: event.target.value })}
            placeholder="Valor"
            aria-label={`Valor do campo ${index + 1}`}
            className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={field.is_public}
                onChange={(event) =>
                  update(index, { is_public: event.target.checked })
                }
                className="h-4 w-4"
              />
              Mostrar na página pública
            </label>

            <div className="ml-auto flex gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="Mover para cima"
                className="rounded-lg border border-line bg-surface px-2 py-1 text-sm disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === fields.length - 1}
                aria-label="Mover para baixo"
                className="rounded-lg border border-line bg-surface px-2 py-1 text-sm disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => remove(index)}
                className="rounded-lg border border-line bg-surface px-2 py-1 text-sm text-danger"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="min-h-11 rounded-lg border border-dashed border-line bg-surface text-sm font-semibold text-ink"
      >
        + Adicionar campo personalizado
      </button>
    </div>
  );
}
