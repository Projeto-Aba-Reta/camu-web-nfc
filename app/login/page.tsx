import type { Metadata } from 'next';

import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-12">
      <div className="mb-8">
        <p className="text-2xl font-extrabold tracking-tight text-camu">Camu</p>
        <h1 className="mt-2 text-lg font-semibold text-ink">
          Acesse o painel do seu petshop
        </h1>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <LoginForm next={next} />
      </div>

      <p className="mt-6 text-center text-xs text-muted">
        Perdeu o acesso? Fale com a equipe da Camu.
      </p>
    </main>
  );
}
