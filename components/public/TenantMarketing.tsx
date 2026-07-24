/* eslint-disable @next/next/no-img-element */
import { normalizePhone, whatsappHref } from '@/lib/phone';

import type { ProfileTenantView } from './types';

/**
 * Bloco do petshop. Link não configurado não vira ícone quebrado: cada link é
 * renderizado só quando existe, e um tenant sem nenhum link mostra apenas nome
 * e logo (spec public-profile-page).
 */
export function TenantMarketing({ tenant }: { tenant: ProfileTenantView }) {
  const whatsapp = normalizePhone(tenant.links?.whatsapp);
  const links = [
    whatsapp ? { label: 'WhatsApp', href: whatsappHref(whatsapp) } : null,
    tenant.links?.instagram
      ? { label: 'Instagram', href: tenant.links.instagram }
      : null,
    tenant.links?.website ? { label: 'Site', href: tenant.links.website } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        {tenant.logo_url ? (
          <img
            src={tenant.logo_url}
            alt={tenant.name}
            className="h-12 w-12 rounded-lg object-contain"
          />
        ) : null}
        <div>
          <p className="text-xs tracking-wide text-muted uppercase">
            Cuidado por
          </p>
          <p className="text-base font-bold text-ink">{tenant.name}</p>
        </div>
      </div>

      {links.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-sm font-semibold text-ink"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
