import type {
  ProfileFieldView,
  ProfileTenantView,
} from '@/components/public/types';
import type { PetField, Tenant, TenantLinks } from '@/lib/database.types';

export function tenantLinks(tenant: Pick<Tenant, 'links'>): TenantLinks {
  return (tenant.links ?? {}) as TenantLinks;
}

export function toTenantView(tenant: Tenant): ProfileTenantView {
  return {
    name: tenant.name,
    slug: tenant.slug,
    logo_url: tenant.logo_url,
    primary_color: tenant.primary_color,
    links: tenantLinks(tenant),
  };
}

export function toFieldViews(fields: PetField[]): ProfileFieldView[] {
  return fields.map((field) => ({
    id: field.id,
    label: field.label,
    value: field.value,
    type: field.type,
    is_public: field.is_public,
    position: field.position,
  }));
}
