import type { Metadata } from 'next';
import Link from 'next/link';

import { PetForm } from '@/components/dash/PetForm';
import { requireTenantContext } from '@/lib/auth';
import { toTenantView } from '@/lib/view-models';

export const metadata: Metadata = { title: 'Novo pet' };

export default async function NewPetPage() {
  const { tenant } = await requireTenantContext('/app/pets/new');

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/app" className="text-sm font-semibold text-muted">
          ← Pets
        </Link>
        <h1 className="mt-1 text-xl font-extrabold text-ink">Cadastrar pet</h1>
        <p className="text-sm text-muted">
          O código público da tag é gerado automaticamente ao salvar.
        </p>
      </div>

      <PetForm
        initialPet={{
          name: '',
          species: null,
          breed: null,
          photo_url: null,
          owner_name: null,
          owner_phone: null,
          address: null,
          notes: null,
          lost_mode: false,
        }}
        initialFields={[]}
        tenant={toTenantView(tenant)}
        published={false}
      />
    </div>
  );
}
