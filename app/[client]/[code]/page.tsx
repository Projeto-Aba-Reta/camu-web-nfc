import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BrandScope } from '@/components/public/BrandScope';
import { PetProfileView } from '@/components/public/PetProfileView';
import { TagStatePage } from '@/components/public/TagStatePage';
import { resolvePublicProfile } from '@/lib/public-profile';
import { toFieldViews, toTenantView } from '@/lib/view-models';

type Params = Promise<{ client: string; code: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { client, code } = await params;
  const result = await resolvePublicProfile(client, code);

  if (result.kind !== 'profile') {
    return { title: 'Tag Camu', robots: { index: false } };
  }

  const { pet, tenant } = result;
  const title = pet.lost_mode
    ? `${pet.name} está perdido?`
    : `${pet.name} · ${tenant.name}`;
  const description = pet.lost_mode
    ? `Se você encontrou ${pet.name}, avise o tutor pelos contatos desta página.`
    : `Perfil de ${pet.name}, mantido por ${tenant.name} com tag Camu.`;

  // Sem foto do pet a prévia usa a imagem padrão da plataforma, em vez de
  // ficar sem imagem no mensageiro (spec public-profile-page).
  const image = pet.photo_url ?? '/api/og';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'profile',
      images: [{ url: image }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Params;
}) {
  const { client, code } = await params;
  const result = await resolvePublicProfile(client, code);

  if (result.kind === 'not-found') notFound();

  const tenant = result.kind === 'profile' ? result.tenant : result.tenant;
  const tenantView = tenant ? toTenantView(tenant) : null;

  return (
    <BrandScope
      color={tenantView?.primary_color ?? null}
      className="min-h-dvh bg-surface-alt"
    >
      <main className="mx-auto w-full max-w-md px-4 py-5">
        {result.kind === 'profile' ? (
          <PetProfileView
            pet={result.pet}
            fields={toFieldViews(result.fields)}
            tenant={tenantView!}
          />
        ) : (
          <TagStatePage state={result.kind} tenant={tenantView} />
        )}
      </main>
    </BrandScope>
  );
}
