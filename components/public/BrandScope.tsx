import type { CSSProperties } from 'react';

/**
 * Aplica o branding do tenant a tudo que estiver dentro (task 9.4).
 *
 * A cor entra como variável CSS `--brand-primary` no elemento raiz da página:
 * os componentes usam a classe `brand` do Tailwind e nenhum deles precisa
 * saber de qual petshop é a página. Sem cor configurada, herda a identidade da
 * Camu definida em globals.css.
 */
export function BrandScope({
  color,
  className,
  children,
}: {
  color: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const style = color
    ? ({ '--brand-primary': color } as CSSProperties)
    : undefined;

  return (
    <div style={style} className={className}>
      {children}
    </div>
  );
}
