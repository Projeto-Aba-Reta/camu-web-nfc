/**
 * Estados iniciais dos formulários que usam `useActionState`.
 *
 * Ficam fora dos arquivos `'use server'` porque um módulo de Server Actions só
 * pode exportar funções async — constantes ali quebram o build.
 */

export type PetFormState = {
  error: string | null;
  fieldErrors: Record<string, string>;
};

export const emptyPetFormState: PetFormState = { error: null, fieldErrors: {} };

export type BrandingState = {
  error: string | null;
  success: string | null;
  fieldErrors: Record<string, string>;
};

export const emptyBrandingState: BrandingState = {
  error: null,
  success: null,
  fieldErrors: {},
};

export type AdminState = { error: string | null; success: string | null };

export const emptyAdminState: AdminState = { error: null, success: null };
