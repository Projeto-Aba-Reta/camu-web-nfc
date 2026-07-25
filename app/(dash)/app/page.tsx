/* eslint-disable @next/next/no-img-element */
import type { Metadata } from 'next';
import Link from 'next/link';

import { StatusBadge } from '@/components/dash/StatusBadge';
import { requireTenantContext } from '@/lib/auth';
import { siteUrl } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Pets' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { tenant } = await requireTenantContext();
  const { q } = await searchParams;
  const term = (q ?? '').trim();

  const supabase = await createClient();

  // O filtro por tenant_id é redundante para um usuário de cliente — a policy
  // já entrega só o tenant dele — e indispensável para um camu_admin, que lê
  // todos os tenants e veria clientes misturados na mesma lista (design D4).
  let query = supabase
    .from('camu_nfc_pets')
    .select('id, name, public_code, photo_url, owner_name, published, lost_mode')
    .eq('tenant_id', tenant.id)
    .order('updated_at', { ascending: false });

  if (term) {
    const escaped = term.replace(/[%,]/g, '');
    query = query.or(
      `name.ilike.%${escaped}%,owner_name.ilike.%${escaped}%,public_code.ilike.%${escaped}%`,
    );
  }

  const { data: pets } = await query;
  const hasResults = (pets?.length ?? 0) > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-extrabold text-ink">Pets</h1>
        <Link
          href="/app/pets/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-camu px-4 text-sm font-semibold text-white"
        >
          Cadastrar pet
        </Link>
      </div>

      <form className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={term}
          placeholder="Buscar por pet, tutor ou código"
          aria-label="Buscar pets"
          className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-camu"
        />
        <button
          type="submit"
          className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-semibold"
        >
          Buscar
        </button>
      </form>

      {!hasResults && term && (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Nenhum pet encontrado para “{term}”.
        </p>
      )}

      {!hasResults && !term && (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="text-4xl">🐾</p>
          <h2 className="mt-3 font-bold text-ink">Nenhum pet cadastrado</h2>
          <p className="mt-1 text-sm text-muted">
            Cadastre o primeiro pet para gerar o código que vai na tag NFC.
          </p>
          <Link
            href="/app/pets/new"
            className="camu-cta mt-5 inline-flex bg-camu text-white"
          >
            Cadastrar primeiro pet
          </Link>
        </div>
      )}

      {hasResults && (
        <ul className="flex flex-col gap-2">
          {pets!.map((pet) => (
            <li
              key={pet.id}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
            >
              {pet.photo_url ? (
                <img
                  src={pet.photo_url}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-alt text-xl">
                  🐾
                </span>
              )}

              <div className="min-w-0 flex-1">
                <Link
                  href={`/app/pets/${pet.id}`}
                  className="block truncate font-semibold text-ink hover:text-camu"
                >
                  {pet.name}
                </Link>
                {pet.owner_name && (
                  <p className="truncate text-xs text-muted">
                    Tutor: {pet.owner_name}
                  </p>
                )}
                <p className="font-mono text-xs text-muted">{pet.public_code}</p>
                <div className="mt-1">
                  <StatusBadge
                    published={pet.published}
                    lostMode={pet.lost_mode}
                  />
                </div>
              </div>

              <a
                href={`${siteUrl()}/${tenant.slug}/${pet.public_code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink"
              >
                Ver página
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
