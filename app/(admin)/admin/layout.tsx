import Link from 'next/link';

import { signOut } from '@/app/login/actions';
import { requirePlatformAdmin } from '@/lib/auth';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Guarda da área da Camu: quem é usuário de cliente é devolvido ao próprio
  // dashboard (spec auth-access-control).
  const { user } = await requirePlatformAdmin();

  return (
    <div className="min-h-dvh bg-surface-alt">
      <header className="border-b border-line bg-ink text-white">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/admin" className="text-lg font-extrabold">
            Camu · admin
          </Link>
          <span className="mr-auto text-xs opacity-70">{user.email}</span>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/admin">Clientes</Link>
            <form action={signOut}>
              <button type="submit" className="opacity-70 hover:opacity-100">
                Sair
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-6">{children}</main>
    </div>
  );
}
