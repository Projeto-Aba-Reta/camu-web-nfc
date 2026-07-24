'use client';

/* eslint-disable @next/next/no-img-element */
import { useActionState, useState } from 'react';

import { saveBranding } from '@/app/(dash)/app/settings/actions';
import type { ProfileTenantView } from '@/components/public/types';
import {
  Field,
  FormError,
  FormSuccess,
  inputClass,
} from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { emptyBrandingState } from '@/lib/form-state';
import { validateImage } from '@/lib/image';

type Props = { tenant: ProfileTenantView; readOnly: boolean };

export function BrandingForm({ tenant, readOnly }: Props) {
  const [state, formAction] = useActionState(saveBranding, emptyBrandingState);
  const [color, setColor] = useState(tenant.primary_color ?? '#e5622d');
  const [logoPreview, setLogoPreview] = useState(tenant.logo_url);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);

  function onLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const error = validateImage(file);
    if (error) {
      setLogoError(error);
      event.target.value = '';
      return;
    }

    setLogoError(null);
    setRemoveLogo(false);
    setLogoPreview(URL.createObjectURL(file));
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <fieldset disabled={readOnly} className="flex flex-col gap-5">
        <input
          type="hidden"
          name="remove_logo"
          value={removeLogo ? 'true' : 'false'}
        />

        <FormError>{state.error}</FormError>
        <FormSuccess>{state.success}</FormSuccess>

        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <Field
            label="Nome do petshop"
            htmlFor="name"
            error={state.fieldErrors.name}
          >
            <input
              id="name"
              name="name"
              defaultValue={tenant.name}
              required
              className={inputClass}
            />
          </Field>

          <Field
            label="Logo"
            htmlFor="logo"
            hint="JPEG, PNG ou WebP, até 5 MB."
            error={logoError ?? undefined}
          >
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onLogoChange}
              className="text-sm"
            />
          </Field>

          {logoPreview && !removeLogo && (
            <div className="flex items-center gap-3">
              <img
                src={logoPreview}
                alt="Logo atual"
                className="h-14 w-14 rounded-lg border border-line object-contain"
              />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setRemoveLogo(true)}
                  className="text-sm font-semibold text-danger"
                >
                  Remover logo
                </button>
              )}
            </div>
          )}

          <Field
            label="Cor principal"
            htmlFor="primary_color"
            hint="Aplicada aos botões e destaques das páginas públicas do seu petshop."
            error={state.fieldErrors.primary_color}
          >
            <div className="flex items-center gap-3">
              <input
                id="primary_color"
                name="primary_color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className={`${inputClass} font-mono`}
                placeholder="#RRGGBB"
              />
              <input
                type="color"
                aria-label="Selecionar cor"
                value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#e5622d'}
                onChange={(event) => setColor(event.target.value)}
                className="h-11 w-14 shrink-0 rounded-lg border border-line"
              />
            </div>
          </Field>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-ink">Links de contato</h2>

          <Field
            label="WhatsApp"
            htmlFor="whatsapp"
            error={state.fieldErrors['links.whatsapp']}
          >
            <input
              id="whatsapp"
              name="whatsapp"
              inputMode="tel"
              defaultValue={tenant.links?.whatsapp ?? ''}
              placeholder="(11) 99000-0000"
              className={inputClass}
            />
          </Field>

          <Field
            label="Instagram"
            htmlFor="instagram"
            error={state.fieldErrors['links.instagram']}
          >
            <input
              id="instagram"
              name="instagram"
              type="url"
              defaultValue={tenant.links?.instagram ?? ''}
              placeholder="https://instagram.com/seupetshop"
              className={inputClass}
            />
          </Field>

          <Field
            label="Site"
            htmlFor="website"
            error={state.fieldErrors['links.website']}
          >
            <input
              id="website"
              name="website"
              type="url"
              defaultValue={tenant.links?.website ?? ''}
              placeholder="https://seupetshop.com.br"
              className={inputClass}
            />
          </Field>
        </section>

        {!readOnly && <SubmitButton>Salvar marca</SubmitButton>}
      </fieldset>
    </form>
  );
}
