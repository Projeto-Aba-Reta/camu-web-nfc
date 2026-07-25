import type { Metadata } from 'next';

import { BrandingForm } from '@/components/dash/BrandingForm';
import { canEditBranding, requireTenantContext } from '@/lib/auth';
import { toTenantView } from '@/lib/view-models';

export const metadata: Metadata = { title: 'Marca' };

export default async function SettingsPage() {
  const context = await requireTenantContext('/app/settings');
  const { tenant } = context;
  const readOnly = !canEditBranding(context);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-extrabold text-ink">Marca do petshop</h1>
        <p className="text-sm text-muted">
          Logo, cor e links aparecem em todas as páginas públicas dos seus pets.
        </p>
      </div>

      {readOnly && (
        <p className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-muted">
          Você tem acesso de colaborador: esta tela está em modo somente
          leitura. Peça a um administrador do petshop para alterar a marca.
        </p>
      )}

      <BrandingForm tenant={toTenantView(tenant)} readOnly={readOnly} />
    </div>
  );
}
