'use client';

import { useActionState } from 'react';

import { Field, FormError, inputClass } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';

import { signIn, type LoginState } from './actions';

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(signIn, {
    error: null,
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}

      <Field label="E-mail" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={inputClass}
        />
      </Field>

      <Field label="Senha" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </Field>

      <FormError>{state.error}</FormError>

      <SubmitButton pendingLabel="Entrando…" className="mt-2">
        Entrar
      </SubmitButton>
    </form>
  );
}
