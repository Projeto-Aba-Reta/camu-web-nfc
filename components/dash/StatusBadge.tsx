type Props = { published: boolean; lostMode: boolean };

/** Publicado / rascunho / perdido — os três estados que mudam o que o
 * visitante vê ao encostar o celular na tag (task 7.4). */
export function StatusBadge({ published, lostMode }: Props) {
  const badges = [
    published
      ? { label: 'Publicado', className: 'bg-success/10 text-success' }
      : { label: 'Rascunho', className: 'bg-surface-alt text-muted' },
    lostMode
      ? { label: 'Pet perdido', className: 'bg-danger-soft text-danger' }
      : null,
  ].filter((badge): badge is { label: string; className: string } => badge !== null);

  return (
    <span className="flex flex-wrap gap-1.5">
      {badges.map((badge) => (
        <span
          key={badge.label}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      ))}
    </span>
  );
}
