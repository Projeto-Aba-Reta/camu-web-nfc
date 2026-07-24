import Link from 'next/link';

/**
 * 404 único para código inexistente, código de outro tenant, tenant suspenso e
 * pet em rascunho. Diferenciar essas situações entregaria a existência do
 * registro (spec public-profile-page).
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10 text-center">
      <p className="text-5xl">🐾</p>
      <h1 className="mt-4 text-xl font-extrabold text-ink">
        Não encontramos este perfil
      </h1>
      <p className="mt-2 text-sm text-muted">
        O endereço pode estar incompleto ou o perfil pode ter sido removido.
        Confira o código impresso na tag e tente de novo.
      </p>
      <Link
        href="https://camu3d.com.br"
        className="camu-cta mt-6 border border-camu text-camu"
      >
        Conhecer a Camu
      </Link>
    </main>
  );
}
