import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import type { Database } from '@/lib/database.types';
import { supabaseAnonKey, supabaseServiceRoleKey, supabaseUrl } from '@/lib/env';

/**
 * Client autenticado: carrega a sessão a partir dos cookies da requisição.
 * Todo acesso a dados do dashboard passa por aqui, para que as policies de RLS
 * enxerguem o usuário (design D2).
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component não pode escrever cookies; o middleware já cuida
          // da renovação da sessão.
        }
      },
    },
  });
}

/**
 * Client anônimo, sem cookies: usado pela página pública para que as policies
 * do papel `anon` sejam as únicas em vigor e a resposta possa ser cacheada
 * independentemente de quem está visitando.
 */
export function createAnonClient() {
  return createSupabaseClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Client com service_role: ignora RLS. Restrito às rotinas administrativas
 * explícitas da Camu (emissão de lote de tags, vínculo de usuários a tenants).
 * Nunca deve ser usado em código alcançável pelo cliente.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    supabaseUrl(),
    supabaseServiceRoleKey(),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
