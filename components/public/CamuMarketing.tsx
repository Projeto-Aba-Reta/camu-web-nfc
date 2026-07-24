/**
 * Bloco fixo da Camu, presente em toda página pública de todo tenant. No modo
 * perdido ele é renderizado depois dos contatos do tutor, para não disputar
 * atenção com o aviso (spec public-profile-page).
 *
 * TODO: texto, CTA e destino definitivos dependem da decisão registrada em
 * "Open Questions" do design (conteúdo do bloco de marketing da Camu).
 */
export function CamuMarketing() {
  return (
    <section className="rounded-2xl bg-camu-soft p-5 text-center">
      <p className="text-lg font-extrabold tracking-tight text-camu">Camu</p>
      <p className="mt-1 text-sm text-ink">
        Esta página apareceu ao encostar o celular na tag do pet. É assim que a
        Camu devolve animais para casa.
      </p>
      <a
        href="https://camu3d.com.br"
        target="_blank"
        rel="noopener noreferrer"
        className="camu-cta mt-4 border border-camu text-camu"
      >
        Conhecer a Camu
      </a>
    </section>
  );
}
