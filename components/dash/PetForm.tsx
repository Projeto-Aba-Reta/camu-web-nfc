'use client';

import { useActionState, useMemo, useState } from 'react';

import { savePet } from '@/app/(dash)/app/pets/actions';
import { BrandScope } from '@/components/public/BrandScope';
import { PetProfileView } from '@/components/public/PetProfileView';
import type {
  ProfileFieldView,
  ProfilePetView,
  ProfileTenantView,
} from '@/components/public/types';
import { Field, FormError, inputClass } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { emptyPetFormState } from '@/lib/form-state';
import { validateImage } from '@/lib/image';
import { isDialablePhone } from '@/lib/phone';

import { PetFieldsEditor } from './PetFieldsEditor';

type Props = {
  petId?: string;
  initialPet: ProfilePetView;
  initialFields: ProfileFieldView[];
  tenant: ProfileTenantView;
  published: boolean;
  saved?: boolean;
};

export function PetForm({
  petId,
  initialPet,
  initialFields,
  tenant,
  published,
  saved,
}: Props) {
  const [state, formAction] = useActionState(savePet, emptyPetFormState);

  const [pet, setPet] = useState<ProfilePetView & { published: boolean }>({
    ...initialPet,
    published,
  });
  const [fields, setFields] = useState<ProfileFieldView[]>(initialFields);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    initialPet.photo_url,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  const initialSnapshot = useMemo(
    () => JSON.stringify({ pet: { ...initialPet, published }, fields: initialFields }),
    [initialPet, initialFields, published],
  );
  const dirty =
    JSON.stringify({ pet, fields }) !== initialSnapshot || removePhoto;

  function set<K extends keyof typeof pet>(key: K, value: (typeof pet)[K]) {
    setPet((current) => ({ ...current, [key]: value }));
  }

  // O modo perdido sem telefone deixa quem achou o pet sem como avisar, então
  // o toggle nem fica disponível (task 5.3); o servidor recusa de novo.
  const canEnableLostMode = isDialablePhone(pet.owner_phone);

  function onPhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const error = validateImage(file);
    if (error) {
      // Recusa antes do envio ao storage e mantém a foto atual visível.
      setPhotoError(error);
      event.target.value = '';
      return;
    }

    setPhotoError(null);
    setRemovePhoto(false);
    setPhotoPreview(URL.createObjectURL(file));
  }

  const previewPet: ProfilePetView = {
    ...pet,
    photo_url: removePhoto ? null : photoPreview,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form action={formAction} className="flex flex-col gap-5">
        {petId && <input type="hidden" name="id" value={petId} />}
        <input
          type="hidden"
          name="fields_json"
          value={JSON.stringify(
            fields.map((field, index) => ({
              // Campos ainda não salvos entram sem id, para o banco gerar.
              ...(field.id.startsWith('new-') ? {} : { id: field.id }),
              label: field.label,
              value: field.value,
              type: field.type,
              is_public: field.is_public,
              position: index,
            })),
          )}
        />
        <input
          type="hidden"
          name="remove_photo"
          value={removePhoto ? 'true' : 'false'}
        />
        <input type="hidden" name="published" value={String(pet.published)} />
        <input type="hidden" name="lost_mode" value={String(pet.lost_mode)} />

        {saved && !dirty && (
          <p
            role="status"
            className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm font-medium text-success"
          >
            Alterações salvas.
          </p>
        )}

        <FormError>{state.error}</FormError>

        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-ink">Dados do pet</h2>

          <Field label="Nome" htmlFor="name" error={state.fieldErrors.name}>
            <input
              id="name"
              name="name"
              value={pet.name}
              onChange={(event) => set('name', event.target.value)}
              required
              className={inputClass}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Espécie" htmlFor="species">
              <input
                id="species"
                name="species"
                value={pet.species ?? ''}
                onChange={(event) => set('species', event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Raça" htmlFor="breed">
              <input
                id="breed"
                name="breed"
                value={pet.breed ?? ''}
                onChange={(event) => set('breed', event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <Field
            label="Foto"
            htmlFor="photo"
            hint="JPEG, PNG ou WebP, até 5 MB."
            error={photoError ?? undefined}
          >
            <input
              id="photo"
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPhotoChange}
              className="text-sm"
            />
          </Field>

          {photoPreview && !removePhoto && (
            <button
              type="button"
              onClick={() => setRemovePhoto(true)}
              className="self-start text-sm font-semibold text-danger"
            >
              Remover foto atual
            </button>
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-ink">Tutor</h2>

          <Field label="Nome do tutor" htmlFor="owner_name">
            <input
              id="owner_name"
              name="owner_name"
              value={pet.owner_name ?? ''}
              onChange={(event) => set('owner_name', event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field
            label="Telefone do tutor"
            htmlFor="owner_phone"
            hint="Com DDD. Vira os botões de ligar e WhatsApp na página pública."
            error={state.fieldErrors.owner_phone}
          >
            <input
              id="owner_phone"
              name="owner_phone"
              inputMode="tel"
              value={pet.owner_phone ?? ''}
              onChange={(event) => set('owner_phone', event.target.value)}
              placeholder="(11) 98888-7777"
              className={inputClass}
            />
          </Field>

          <Field label="Endereço" htmlFor="address">
            <input
              id="address"
              name="address"
              value={pet.address ?? ''}
              onChange={(event) => set('address', event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Observações" htmlFor="notes">
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={pet.notes ?? ''}
              onChange={(event) => set('notes', event.target.value)}
              className={`${inputClass} min-h-24 py-2`}
            />
          </Field>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-ink">Campos personalizados</h2>
          <p className="text-sm text-muted">
            Campos novos nascem privados. Marque “mostrar na página pública”
            apenas no que o visitante pode ver.
          </p>
          <PetFieldsEditor fields={fields} onChange={setFields} />
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-ink">Publicação</h2>

          <label className="flex items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={pet.published}
              onChange={(event) => set('published', event.target.checked)}
              className="h-5 w-5"
            />
            Publicar o perfil (URL pública ativa)
          </label>

          <label className="flex items-start gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={pet.lost_mode}
              disabled={!canEnableLostMode}
              onChange={(event) => set('lost_mode', event.target.checked)}
              className="mt-0.5 h-5 w-5"
            />
            <span>
              Pet perdido
              {!canEnableLostMode && (
                <span className="block text-xs text-muted">
                  Cadastre um telefone do tutor para poder ativar.
                </span>
              )}
            </span>
          </label>

          {state.fieldErrors.lost_mode && (
            <p role="alert" className="text-xs font-medium text-danger">
              {state.fieldErrors.lost_mode}
            </p>
          )}
        </section>

        <div className="flex items-center gap-3">
          <SubmitButton>{petId ? 'Salvar' : 'Cadastrar pet'}</SubmitButton>
          {dirty && (
            <span className="text-xs text-muted">Alterações não salvas</span>
          )}
        </div>
      </form>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-sm font-bold text-ink">Preview da página</h2>
          {dirty && (
            <span className="rounded-full bg-camu-soft px-2 py-0.5 text-xs font-semibold text-camu">
              não salvo
            </span>
          )}
        </div>
        <BrandScope
          color={tenant.primary_color}
          className="max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface-alt p-3"
        >
          <PetProfileView pet={previewPet} fields={fields} tenant={tenant} />
        </BrandScope>
      </aside>
    </div>
  );
}
