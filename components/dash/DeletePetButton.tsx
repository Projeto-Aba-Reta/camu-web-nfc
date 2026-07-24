'use client';

import { deletePet } from '@/app/(dash)/app/pets/actions';

/** Exclusão é irreversível e derruba a URL gravada na tag: exige confirmação
 * explícita (task 8.7). */
export function DeletePetButton({
  petId,
  petName,
}: {
  petId: string;
  petName: string;
}) {
  return (
    <form
      action={deletePet}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Excluir ${petName}? Os campos personalizados são removidos junto e a URL pública passa a responder 404.`,
        );
        if (!confirmed) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={petId} />
      <button
        type="submit"
        className="min-h-11 rounded-lg border border-danger px-4 text-sm font-semibold text-danger"
      >
        Excluir pet
      </button>
    </form>
  );
}
