/* eslint-disable @next/next/no-img-element */
import { CamuMarketing } from './CamuMarketing';
import { ContactButtons } from './ContactButtons';
import { LostBanner } from './LostBanner';
import { PetFieldValue } from './PetFieldValue';
import { TenantMarketing } from './TenantMarketing';
import type {
  ProfileFieldView,
  ProfilePetView,
  ProfileTenantView,
} from './types';

type Props = {
  pet: ProfilePetView;
  fields: ProfileFieldView[];
  tenant: ProfileTenantView;
};

/**
 * Componente único usado pela página pública e pelo preview da tela de edição:
 * o que o petshop vê no preview é literalmente o que o visitante recebe
 * (spec pet-profile).
 *
 * Campos privados são filtrados aqui também — na página real as policies já os
 * removeram, mas o preview parte do formulário, onde eles existem.
 */
export function PetProfileView({ pet, fields, tenant }: Props) {
  const publicFields = fields
    .filter((field) => field.is_public && field.value?.trim())
    .sort((a, b) => a.position - b.position);

  const details = [
    { label: 'Espécie', value: pet.species },
    { label: 'Raça', value: pet.breed },
    { label: 'Tutor', value: pet.owner_name },
    { label: 'Endereço', value: pet.address },
  ].filter((item) => item.value?.trim());

  return (
    <div className="flex flex-col gap-4">
      {pet.lost_mode && (
        <LostBanner petName={pet.name} phone={pet.owner_phone} />
      )}

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        {pet.photo_url ? (
          <img
            src={pet.photo_url}
            alt={pet.name}
            className="aspect-square w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[3/1] items-center justify-center bg-surface-alt text-5xl">
            🐾
          </div>
        )}

        <div className="p-5">
          <h1 className="text-2xl font-extrabold text-ink">{pet.name}</h1>

          {details.length > 0 && (
            <dl className="mt-4 flex flex-col gap-3">
              {details.map((item) => (
                <div key={item.label} className="flex flex-col">
                  <dt className="text-xs tracking-wide text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="font-medium text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {publicFields.length > 0 && (
            <dl className="mt-3 flex flex-col gap-3 border-t border-line pt-4">
              {publicFields.map((field) => (
                <div key={field.id} className="flex flex-col">
                  <dt className="text-xs tracking-wide text-muted uppercase">
                    {field.label}
                  </dt>
                  <dd>
                    <PetFieldValue field={field} />
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {pet.notes?.trim() && (
            <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
              {pet.notes}
            </p>
          )}
        </div>
      </section>

      {/* No modo perdido os contatos já estão no banner; repetir aqui só
          empurraria o resto da página para baixo. */}
      {!pet.lost_mode && pet.owner_phone && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <p className="mb-3 text-sm font-semibold text-ink">
            Falar com o tutor
          </p>
          <ContactButtons
            phone={pet.owner_phone}
            petName={pet.name}
            lostMode={false}
          />
        </section>
      )}

      <TenantMarketing tenant={tenant} />
      <CamuMarketing />
    </div>
  );
}
