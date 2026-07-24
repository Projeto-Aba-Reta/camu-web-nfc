import Link from 'next/link';

/**
 * Raiz do domínio. As URLs úteis são `/{client}/{code}`, gravadas nas tags —
 * esta página existe para quem chega digitando o domínio.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-12 text-center">
      <p className="text-3xl font-extrabold tracking-tight text-camu">Camu</p>
      <h1 className="text-xl font-bold text-ink">
        Identificação inteligente para pets
      </h1>
      <p className="text-sm text-muted">
        Encostou o celular na tag e caiu aqui? O endereço da tag inclui o código
        do pet — confira se ele veio completo.
      </p>
      <Link href="/login" className="camu-cta mt-2 bg-camu text-white">
        Entrar no painel
      </Link>
    </main>
  );
}
