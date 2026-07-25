import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { TagsTable } from '@/components/admin/TagsTable';
import { inputClass } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { emailsForUsers } from '@/lib/admin/provisioning';
import { requirePlatformAdmin } from '@/lib/auth';
import { siteUrl } from '@/lib/env';
import { setActiveTenant } from '@/app/(dash)/app/actions';
import { createClient } from '@/lib/supabase/server';

import {
  issueBatch,
  linkUser,
  setTenantStatus,
  unlinkUser,
  updateTenantSlug,
} from '../../actions';

export const metadata: Metadata = { title: 'Cliente' };

export default async function TenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePlatformAdmin(`/admin/tenants/${id}`);

  const supabase = await createClient();

  const [{ data: tenant }, { data: members }, { data: tags }, { data: pets }] =
    await Promise.all([
      supabase.from('camu_nfc_tenants').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('camu_nfc_tenant_users')
        .select('user_id, role')
        .eq('tenant_id', id),
      supabase
        .from('camu_nfc_tags')
        .select('id, code, status, pet_id, batch_id, created_at')
        .eq('tenant_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('camu_nfc_pets')
        .select('id, name')
        .eq('tenant_id', id)
        .order('name'),
    ]);

  if (!tenant) notFound();

  const emails = await emailsForUsers((members ?? []).map((m) => m.user_id));

  // Agrupa por lote para dar um alvo de exportação por emissão (task 3.4).
  const batches = new Map<string, { count: number; createdAt: string }>();
  for (const tag of tags ?? []) {
    if (!tag.batch_id) continue;
    const current = batches.get(tag.batch_id);
    batches.set(tag.batch_id, {
      count: (current?.count ?? 0) + 1,
      createdAt: current?.createdAt ?? tag.created_at,
    });
  }

  const unassigned = (tags ?? []).filter((t) => t.status === 'unassigned').length;
  const hasTags = (tags?.length ?? 0) > 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin" className="text-sm font-semibold text-muted">
          ← Clientes
        </Link>
        <h1 className="mt-1 text-xl font-extrabold text-ink">{tenant.name}</h1>
        <p className="font-mono text-sm text-muted">
          {siteUrl()}/{tenant.slug}/…
        </p>

        {/* Cadastro e edição de pet acontecem no dashboard: o atalho define este
            cliente como ativo e abre lá (spec admin-tenant-context). */}
        <form action={setActiveTenant} className="mt-3">
          <input type="hidden" name="tenant_id" value={tenant.id} />
          <input type="hidden" name="next" value="/app" />
          <SubmitButton pendingLabel="Abrindo…" variant="secondary">
            Gerenciar pets
          </SubmitButton>
        </form>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="mr-auto">
          <p className="text-sm font-bold text-ink">
            Status: {tenant.status === 'active' ? 'Ativo' : 'Suspenso'}
          </p>
          <p className="text-xs text-muted">
            Cliente suspenso: todas as páginas públicas respondem 404.
          </p>
        </div>
        <form action={setTenantStatus}>
          <input type="hidden" name="tenant_id" value={tenant.id} />
          <input
            type="hidden"
            name="status"
            value={tenant.status === 'active' ? 'suspended' : 'active'}
          />
          <SubmitButton variant={tenant.status === 'active' ? 'danger' : 'primary'}>
            {tenant.status === 'active' ? 'Suspender' : 'Reativar'}
          </SubmitButton>
        </form>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-3 font-bold text-ink">Slug</h2>
        {hasTags ? (
          <p className="rounded-lg bg-surface-alt px-3 py-2 text-sm text-muted">
            <span className="font-mono text-ink">/{tenant.slug}</span> — imutável:
            este cliente já tem tags emitidas e as URLs estão gravadas
            fisicamente nelas.
          </p>
        ) : (
          <AdminActionForm action={updateTenantSlug}>
            <input type="hidden" name="tenant_id" value={tenant.id} />
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                name="slug"
                defaultValue={tenant.slug}
                aria-label="Slug"
                className={`${inputClass} font-mono`}
              />
              <SubmitButton>Alterar slug</SubmitButton>
            </div>
          </AdminActionForm>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-3 font-bold text-ink">Usuários</h2>

        <ul className="mb-4 flex flex-col gap-2">
          {(members ?? []).map((member) => (
            <li
              key={member.user_id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-3 py-2"
            >
              <span className="mr-auto text-sm text-ink">
                {emails[member.user_id] ?? member.user_id}
              </span>
              <span className="text-xs text-muted">
                {member.role === 'client_admin' ? 'Administrador' : 'Colaborador'}
              </span>
              <form action={unlinkUser}>
                <input type="hidden" name="tenant_id" value={tenant.id} />
                <input type="hidden" name="user_id" value={member.user_id} />
                <button type="submit" className="text-xs font-semibold text-danger">
                  Desvincular
                </button>
              </form>
            </li>
          ))}
          {(members?.length ?? 0) === 0 && (
            <li className="text-sm text-muted">Nenhum usuário vinculado.</li>
          )}
        </ul>

        <AdminActionForm action={linkUser}>
          <input type="hidden" name="tenant_id" value={tenant.id} />
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input
              name="email"
              type="email"
              placeholder="e-mail do usuário"
              aria-label="E-mail do usuário"
              required
              className={inputClass}
            />
            <select name="role" aria-label="Papel" className={inputClass}>
              <option value="client_admin">Administrador</option>
              <option value="client_member">Colaborador</option>
            </select>
            <SubmitButton>Vincular</SubmitButton>
          </div>
        </AdminActionForm>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-bold text-ink">Tags</h2>
        <p className="mb-3 text-sm text-muted">
          {tags?.length ?? 0} emitidas · {unassigned} ainda sem pet vinculado.
        </p>

        <AdminActionForm action={issueBatch}>
          <input type="hidden" name="tenant_id" value={tenant.id} />
          <div className="grid gap-3 sm:grid-cols-[160px_auto]">
            <input
              name="quantity"
              type="number"
              min={1}
              max={1000}
              defaultValue={100}
              aria-label="Quantidade de tags"
              className={inputClass}
            />
            <SubmitButton>Emitir lote</SubmitButton>
          </div>
        </AdminActionForm>

        {batches.size > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {[...batches.entries()].map(([batchId, batch]) => (
              <li
                key={batchId}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-3 py-2"
              >
                <span className="mr-auto font-mono text-xs text-muted">
                  {batchId.slice(0, 8)}
                </span>
                <span className="text-sm text-ink">{batch.count} tags</span>
                <a
                  href={`/admin/tenants/${tenant.id}/tags/export?batch=${batchId}`}
                  className="text-xs font-semibold text-camu underline"
                >
                  Exportar URLs (CSV)
                </a>
              </li>
            ))}
          </ul>
        )}

        {hasTags && (
          <a
            href={`/admin/tenants/${tenant.id}/tags/export`}
            className="mt-3 inline-block text-xs font-semibold text-camu underline"
          >
            Exportar todas as URLs (CSV)
          </a>
        )}

        <TagsTable
          tenantId={tenant.id}
          tags={(tags ?? []).slice(0, 50)}
          pets={pets ?? []}
        />
        {(tags?.length ?? 0) > 50 && (
          <p className="mt-2 text-xs text-muted">
            Exibindo as 50 tags mais recentes. Use a exportação para a lista
            completa.
          </p>
        )}
      </section>
    </div>
  );
}
