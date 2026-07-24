import type { PetFieldType, TenantLinks } from '@/lib/database.types';

/**
 * Modelo de exibição da página pública. É deliberadamente independente das Rows
 * do banco: a tela de edição monta o mesmo objeto a partir do formulário para
 * alimentar o preview (task 8.6), garantindo que preview e página real usem
 * exatamente o mesmo componente.
 */
export type ProfileFieldView = {
  id: string;
  label: string;
  value: string | null;
  type: PetFieldType;
  is_public: boolean;
  position: number;
};

export type ProfilePetView = {
  name: string;
  species: string | null;
  breed: string | null;
  photo_url: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  address: string | null;
  notes: string | null;
  lost_mode: boolean;
};

export type ProfileTenantView = {
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string | null;
  links: TenantLinks;
};
