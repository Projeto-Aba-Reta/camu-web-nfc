import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DeletePetButton } from '@/components/dash/DeletePetButton';
import { PetForm } from '@/components/dash/PetForm';
import { requireTenantContext } from '@/lib/auth';
import { siteUrl } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { toFieldViews, toTenantView } from '@/lib/view-models';

export const metadata: Metadata = { title: 'Editar pet' };

type Params = Promise<{ id: string }>;

export default async function EditPetPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ salvo?: string }>;
}) {
  const { id } = await params;
  const { tenant } = await requireTenantContext(`/app/pets/${id}`);
  const { salvo } = await searchParams;

  const supabase = await createClient();

  // Pet de outro tenant não é lido pelas policies, então a rota responde 404
  // sem revelar que o registro existe (spec auth-access-control). Para a Camu,
  // que lê todos os tenants, é o filtro por tenant_id que produz esse 404
  // quando o pet está fora do cliente ativo (design D4).
  const { data: pet } = await supabase
    .from('camu_nfc_pets')
    .select('*, fields:camu_nfc_pet_fields(*)')
    .eq('id', id)
    .eq('tenant_id', tenant.id)
    .order('position', { referencedTable: 'fields', ascending: true })
    .maybeSingle();

  if (!pet) notFound();

  const { fields, ...row } = pet;
  const publicUrl = `${siteUrl()}/${tenant.slug}/${row.public_code}`;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/app" className="text-sm font-semibold text-muted">
          ← Pets
        </Link>
        <h1 className="mt-1 text-xl font-extrabold text-ink">{row.name}</h1>
        <p className="text-sm text-muted">
          Código <span className="font-mono">{row.public_code}</span> ·{' '}
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-camu underline"
          >
            abrir página pública
          </a>
        </p>
      </div>

      <PetForm
        petId={row.id}
        initialPet={{
          name: row.name,
          species: row.species,
          breed: row.breed,
          photo_url: row.photo_url,
          owner_name: row.owner_name,
          owner_phone: row.owner_phone,
          address: row.address,
          notes: row.notes,
          lost_mode: row.lost_mode,
        }}
        initialFields={toFieldViews(fields ?? [])}
        tenant={toTenantView(tenant)}
        published={row.published}
        saved={salvo === '1'}
      />

      <div className="border-t border-line pt-5">
        <DeletePetButton petId={row.id} petName={row.name} />
      </div>
    </div>
  );
}
