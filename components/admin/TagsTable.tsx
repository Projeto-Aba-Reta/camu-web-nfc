'use client';

import { useActionState } from 'react';

import { tagLifecycle } from '@/app/(admin)/admin/actions';
import { FormError, FormSuccess } from '@/components/ui/Field';
import type { TagStatus } from '@/lib/database.types';
import { emptyAdminState } from '@/lib/form-state';

type TagRow = {
  id: string;
  code: string;
  status: TagStatus;
  pet_id: string | null;
};

type Props = {
  tenantId: string;
  tags: TagRow[];
  pets: { id: string; name: string }[];
};

const STATUS_LABEL: Record<TagStatus, string> = {
  unassigned: 'Sem pet',
  assigned: 'Vinculada',
  disabled: 'Desativada',
};

/** Vincular, desvincular, desativar e reativar (task 3.5). */
export function TagsTable({ tenantId, tags, pets }: Props) {
  const [state, formAction] = useActionState(tagLifecycle, emptyAdminState);
  const petName = new Map(pets.map((pet) => [pet.id, pet.name]));

  if (tags.length === 0) return null;

  return (
    <div className="mt-4 flex flex-col gap-2">
      <FormError>{state.error}</FormError>
      <FormSuccess>{state.success}</FormSuccess>

      <ul className="flex flex-col gap-2">
        {tags.map((tag) => (
          <li
            key={tag.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2"
          >
            <span className="font-mono text-sm text-ink">{tag.code}</span>
            <span className="text-xs text-muted">
              {STATUS_LABEL[tag.status]}
              {tag.pet_id ? ` · ${petName.get(tag.pet_id) ?? '—'}` : ''}
            </span>

            <form action={formAction} className="ml-auto flex flex-wrap gap-2">
              <input type="hidden" name="tenant_id" value={tenantId} />
              <input type="hidden" name="tag_id" value={tag.id} />

              {tag.status === 'unassigned' && pets.length > 0 && (
                <>
                  <select
                    name="pet_id"
                    aria-label={`Pet para a tag ${tag.code}`}
                    className="min-h-9 rounded-lg border border-line bg-surface px-2 text-xs"
                  >
                    <option value="">Escolher pet…</option>
                    {pets.map((pet) => (
                      <option key={pet.id} value={pet.id}>
                        {pet.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    name="operation"
                    value="link"
                    className="rounded-lg border border-line px-2 py-1 text-xs font-semibold"
                  >
                    Vincular
                  </button>
                </>
              )}

              {tag.status === 'assigned' && (
                <button
                  type="submit"
                  name="operation"
                  value="unlink"
                  className="rounded-lg border border-line px-2 py-1 text-xs font-semibold"
                >
                  Desvincular
                </button>
              )}

              {tag.status === 'disabled' ? (
                <button
                  type="submit"
                  name="operation"
                  value="enable"
                  className="rounded-lg border border-line px-2 py-1 text-xs font-semibold"
                >
                  Reativar
                </button>
              ) : (
                <button
                  type="submit"
                  name="operation"
                  value="disable"
                  className="rounded-lg border border-danger px-2 py-1 text-xs font-semibold text-danger"
                >
                  Desativar
                </button>
              )}
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
