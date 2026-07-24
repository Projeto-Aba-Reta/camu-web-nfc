import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/login/actions';
import { getCurrentUserContext } from '@/lib/auth';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getCurrentUserContext();
  if (!context) redirect('/login?next=%2Fapp');

  const { tenant, role, isPlatformAdmin } = context;

  // Sem vínculo com tenant só existe uma tela válida (/app/sem-acesso), e ela
  // renderiza sem a navegação — que não teria para onde apontar.
  if (!tenant) {
    return <div className="min-h-dvh bg-surface-alt">{children}</div>;
  }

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
              /{tenant.slug} ·{' '}
              {role === 'client_admin' ? 'Administrador' : 'Colaborador'}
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
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
