import { ContactButtons } from './ContactButtons';

/**
 * Modo perdido: o aviso e os contatos ficam na primeira dobra, antes de
 * qualquer outra coisa. Quem escaneia a tag nessa situação tem um objetivo só
 * — avisar o tutor (spec pet-profile).
 */
export function LostBanner({
  petName,
  phone,
}: {
  petName: string;
  phone: string | null;
}) {
  return (
    <section
      aria-label="Aviso de pet perdido"
      className="rounded-2xl border-2 border-danger bg-danger-soft p-5"
    >
      <p className="text-xs font-bold tracking-widest text-danger uppercase">
        Pet perdido
      </p>
      <h2 className="mt-1 text-xl font-extrabold text-danger">
        {petName} está perdido?
      </h2>
      <p className="mt-1 mb-4 text-sm text-ink">
        Se você encontrou este pet, avise o tutor agora — ele está procurando.
      </p>
      <ContactButtons phone={phone} petName={petName} lostMode />
    </section>
  );
}
