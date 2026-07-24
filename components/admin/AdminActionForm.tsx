'use client';

import { useActionState } from 'react';

import { FormError, FormSuccess } from '@/components/ui/Field';
import { emptyAdminState, type AdminState } from '@/lib/form-state';

type Props = {
  action: (state: AdminState, formData: FormData) => Promise<AdminState>;
  children: React.ReactNode;
  className?: string;
};

/**
 * Envolve os formulários da área administrativa que só precisam de uma
 * mensagem de erro ou sucesso — evita repetir o mesmo `useActionState` em cada
 * um deles.
 */
export function AdminActionForm({ action, children, className }: Props) {
  const [state, formAction] = useActionState(action, emptyAdminState);

  return (
    <form action={formAction} className={className ?? 'flex flex-col gap-3'}>
      <FormError>{state.error}</FormError>
      <FormSuccess>{state.success}</FormSuccess>
      {children}
    </form>
  );
}
