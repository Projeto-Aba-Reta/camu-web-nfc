import type { Metadata } from 'next';
import Link from 'next/link';

import { SubmitButton } from '@/components/ui/SubmitButton';
import { readActiveTenantId } from '@/lib/active-tenant';
import { requirePlatformAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

import { setActiveTenant } from '../actions';

export const metadata: Metadata = { title: 'Escolher cliente' };

/**
 * Escolha do cliente que a Camu vai operar no dashboard. É a porta de entrada
 * do camu_admin em `/app`: sem cliente ativo não existe tela de pet válida
 * (spec admin-tenant-context).
 */
export default async function ChooseTenantPage() {
  await requirePlatformAdmin('/app/clientes');

  const supabase = await createClient();
  const [{ data: tenants }, activeId] = await Promise.all([
    supabase
      .from('camu_nfc_tenants')
      .select('id, name, slug, status, pets:camu_nfc_pets(count)')
      .order('name'),
    readActiveTenantId(),
  ]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <div className="mb-6">
        <Link href="/admin" className="text-sm font-semibold text-muted">
          ← Área da Camu
        </Link>
        <h1 className="mt-1 text-xl font-extrabold text-ink">
          Escolha o cliente
        </h1>
        <p className="text-sm text-muted">
          O dashboard abre no contexto do cliente escolhido. Você pode trocar a
          qualquer momento pelo cabeçalho.
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        {(tenants ?? []).map((tenant) => {
          const petCount =
            (tenant.pets as unknown as { count: number }[])[0]?.count ?? 0;

          return (
            <li
              key={tenant.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{tenant.name}</p>
                <p className="font-mono text-xs text-muted">/{tenant.slug}</p>
              </div>

              <span className="text-sm text-muted">
                {petCount} {petCount === 1 ? 'pet' : 'pets'}
              </span>

              {tenant.status !== 'active' && (
                <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
                  Suspenso
                </span>
              )}

              <form action={setActiveTenant}>
                <input type="hidden" name="tenant_id" value={tenant.id} />
                <input type="hidden" name="next" value="/app" />
                <SubmitButton
                  pendingLabel="Abrindo…"
                  variant={tenant.id === activeId ? 'secondary' : 'primary'}
                >
                  {tenant.id === activeId ? 'Continuar' : 'Operar'}
                </SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>

      {(tenants?.length ?? 0) === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
          Nenhum cliente cadastrado ainda.{' '}
          <Link href="/admin" className="font-semibold text-camu underline">
            Cadastre o primeiro
          </Link>
          .
        </p>
      )}
    </div>
  );
}
