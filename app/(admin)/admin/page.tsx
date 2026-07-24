import type { Metadata } from 'next';
import Link from 'next/link';

import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { inputClass } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { requirePlatformAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

import { createTenant } from './actions';

export const metadata: Metadata = { title: 'Clientes' };

export default async function AdminHomePage() {
  await requirePlatformAdmin();

  const supabase = await createClient();
  const { data: tenants } = await supabase
    .from('camu_nfc_tenants')
    .select('id, name, slug, status, pets:camu_nfc_pets(count)')
    .order('name');

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-extrabold text-ink">Clientes</h1>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-3 font-bold text-ink">Novo cliente</h2>
        <AdminActionForm action={createTenant}>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              name="name"
              placeholder="Nome (ex.: Petshop Amigo)"
              aria-label="Nome do cliente"
              required
              className={inputClass}
            />
            <input
              name="slug"
              placeholder="slug (ex.: petshop-amigo)"
              aria-label="Slug do cliente"
              required
              className={`${inputClass} font-mono`}
            />
            <SubmitButton>Criar</SubmitButton>
          </div>
          <p className="text-xs text-muted">
            O slug vira a raiz da URL gravada nas tags e não pode ser alterado
            depois da primeira emissão.
          </p>
        </AdminActionForm>
      </section>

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
                <Link
                  href={`/admin/tenants/${tenant.id}`}
                  className="font-semibold text-ink hover:text-camu"
                >
                  {tenant.name}
                </Link>
                <p className="font-mono text-xs text-muted">/{tenant.slug}</p>
              </div>

              <span className="text-sm text-muted">
                {petCount} {petCount === 1 ? 'pet' : 'pets'}
              </span>

              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  tenant.status === 'active'
                    ? 'bg-success/10 text-success'
                    : 'bg-danger-soft text-danger'
                }`}
              >
                {tenant.status === 'active' ? 'Ativo' : 'Suspenso'}
              </span>
            </li>
          );
        })}
      </ul>

      {(tenants?.length ?? 0) === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
          Nenhum cliente cadastrado ainda.
        </p>
      )}
    </div>
  );
}
