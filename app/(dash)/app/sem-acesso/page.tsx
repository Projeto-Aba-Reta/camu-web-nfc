import { signOut } from '@/app/login/actions';
import { requireUserContext } from '@/lib/auth';

/**
 * Usuário autenticado sem vínculo com nenhum tenant. Acontece entre a criação
 * da conta e o vínculo feito pela Camu (task 10.4).
 */
export default async function NoAccessPage() {
  await requireUserContext('/app');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 text-center">
      <h1 className="text-xl font-extrabold text-ink">
        Conta sem cliente vinculado
      </h1>
      <p className="mt-2 text-sm text-muted">
        Sua conta ainda não está ligada a nenhum petshop. Fale com a equipe da
        Camu para concluir o cadastro.
      </p>
      <form action={signOut} className="mt-6">
        <button
          type="submit"
          className="camu-cta w-full border border-line text-ink"
        >
          Sair
        </button>
      </form>
    </div>
  );
}
