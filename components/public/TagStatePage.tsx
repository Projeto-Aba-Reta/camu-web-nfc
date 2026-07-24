import { normalizePhone, whatsappHref } from '@/lib/phone';

import { CamuMarketing } from './CamuMarketing';
import type { ProfileTenantView } from './types';

/**
 * Estados em que a URL existe mas não há perfil para mostrar: tag emitida e
 * ainda não vinculada, ou tag desativada. A página explica o que aconteceu e
 * — quando o tenant é conhecido — oferece o contato do petshop, que é quem
 * resolve o problema (spec public-profile-page).
 */
export function TagStatePage({
  state,
  tenant,
}: {
  state: 'unassigned' | 'disabled';
  tenant: ProfileTenantView | null;
}) {
  const copy =
    state === 'unassigned'
      ? {
          title: 'Tag ainda não ativada',
          body: 'Esta tag Camu já foi emitida, mas ainda não está vinculada a nenhum pet.',
        }
      : {
          title: 'Tag inativa',
          body: 'Esta tag não está mais ativa. Nenhum dado de pet é exibido aqui.',
        };

  const whatsapp = normalizePhone(tenant?.links?.whatsapp);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="text-4xl">🏷️</p>
        <h1 className="mt-3 text-xl font-extrabold text-ink">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted">{copy.body}</p>

        {tenant && (
          <div className="mt-5 border-t border-line pt-5">
            <p className="text-sm text-muted">
              Fale com <span className="font-semibold text-ink">{tenant.name}</span>{' '}
              para ativar.
            </p>
            {whatsapp && (
              <a
                href={whatsappHref(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="camu-cta mt-3 border border-brand text-brand"
              >
                WhatsApp do petshop
              </a>
            )}
          </div>
        )}
      </section>

      <CamuMarketing />
    </div>
  );
}
