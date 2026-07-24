import { formatPhone, normalizePhone, telHref, whatsappHref } from '@/lib/phone';

type Props = {
  phone: string | null;
  petName: string;
  lostMode: boolean;
};

/**
 * Ligar e WhatsApp. Sem telefone cadastrado os botões simplesmente não são
 * renderizados — nada de botão morto ou estado vazio (spec
 * public-profile-page).
 */
export function ContactButtons({ phone, petName, lostMode }: Props) {
  const e164 = normalizePhone(phone);
  if (!e164) return null;

  const message = lostMode
    ? `Olá! Encontrei o ${petName} e vi o perfil dele na tag Camu.`
    : `Olá! Vi o perfil do ${petName} na tag Camu.`;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <a href={telHref(e164)} className="camu-cta bg-brand text-white">
          Ligar
        </a>
        <a
          href={whatsappHref(e164, message)}
          target="_blank"
          rel="noopener noreferrer"
          className="camu-cta border border-brand text-brand"
        >
          WhatsApp
        </a>
      </div>
      <p className="text-center text-sm text-muted">{formatPhone(e164)}</p>
    </div>
  );
}
