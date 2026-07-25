import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/login/actions';
import { inputClass } from '@/components/ui/Field';
import { getDashboardContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

import { setActiveTenant } from './actions';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getDashboardContext();
  if (!context) redirect('/login?next=%2Fapp');

  const { tenant, role, isPlatformAdmin } = context;

  // Sem cliente em contexto só existem telas sem navegação (/app/clientes para
  // a Camu, /app/sem-acesso para o resto) — a barra não teria para onde apontar.
  if (!tenant) {
    return <div className="min-h-dvh bg-surface-alt">{children}</div>;
  }

  const tenants = isPlatformAdmin ? await listTenants() : [];

  return (
    <div className="min-h-dvh bg-surface-alt">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/app" className="text-lg font-extrabold text-camu">
            Camu
          </Link>

          <div className="mr-auto min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {tenant.name}
            </p>
            <p className="text-xs text-muted">
              /{tenant.slug} · {roleLabel(role, isPlatformAdmin)}
            </p>
          </div>

          <nav className="flex items-center gap-3 text-sm font-semibold">
            <Link href="/app" className="text-ink hover:text-camu">
              Pets
            </Link>
            <Link href="/app/settings" className="text-ink hover:text-camu">
              Marca
            </Link>
            {isPlatformAdmin && (
              <Link href="/admin" className="text-ink hover:text-camu">
                Camu
              </Link>
            )}
            <form action={signOut}>
              <button type="submit" className="text-muted hover:text-danger">
                Sair
              </button>
            </form>
          </nav>

          {isPlatformAdmin && (
            <form
              action={setActiveTenant}
              className="flex w-full items-center gap-2 border-t border-line pt-2"
            >
              {/* A troca volta para a lista de pets: manter a rota atual
                  levaria a Camu a um pet do cliente anterior, ou seja, a 404. */}
              <input type="hidden" name="next" value="/app" />
              <label htmlFor="tenant-switch" className="text-xs text-muted">
                Cliente:
              </label>
              <select
                id="tenant-switch"
                name="tenant_id"
                defaultValue={tenant.id}
                className={`${inputClass} min-w-0 flex-1`}
              >
                {tenants.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} (/{option.slug})
                    {option.status === 'active' ? '' : ' — suspenso'}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="min-h-11 shrink-0 rounded-lg border border-line px-3 text-sm font-semibold text-ink"
              >
                Trocar
              </button>
            </form>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}

async function listTenants() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('camu_nfc_tenants')
    .select('id, name, slug, status')
    .order('name');

  return data ?? [];
}

/** `role` nulo com papel de plataforma é a Camu operando um cliente que não é
 * seu — o rótulo diz isso, em vez de inventar um vínculo que não existe. */
function roleLabel(
  role: 'client_admin' | 'client_member' | null,
  isPlatformAdmin: boolean,
): string {
  if (role === 'client_admin') return 'Administrador';
  if (role === 'client_member') return 'Colaborador';
  return isPlatformAdmin ? 'Camu · suporte' : 'Sem papel';
}
