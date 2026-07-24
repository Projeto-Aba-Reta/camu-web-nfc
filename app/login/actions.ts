'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

export type LoginState = { error: string | null };

/** Mesma mensagem para senha errada e e-mail inexistente: revelar qual dos dois
 * falhou entrega a existência da conta (spec auth-access-control). */
const GENERIC_ERROR = 'E-mail ou senha inválidos.';

function safeNext(raw: FormDataEntryValue | null): string | null {
  const value = typeof raw === 'string' ? raw : '';
  // Só caminhos internos: `next` vem da URL e um valor absoluto viraria um
  // redirect aberto.
  return value.startsWith('/') && !value.startsWith('//') ? value : null;
}

export async function signIn(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) return { error: GENERIC_ERROR };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: GENERIC_ERROR };

  const next = safeNext(formData.get('next'));
  if (next) redirect(next);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: isAdmin } = await supabase
    .from('camu_nfc_platform_admins')
    .select('user_id')
    .eq('user_id', user!.id)
    .maybeSingle();

  redirect(isAdmin ? '/admin' : '/app');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
