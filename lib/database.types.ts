/**
 * Tipos do schema `public` do projeto Supabase da plataforma NFC.
 *
 * Formato compatível com `supabase gen types typescript`; para regenerar depois
 * de uma migration:
 *
 *   npm run db:types
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TenantStatus = 'active' | 'suspended';
export type TenantRole = 'client_admin' | 'client_member';
export type PetFieldType = 'text' | 'phone' | 'url' | 'date';
export type TagStatus = 'unassigned' | 'assigned' | 'disabled';
export type AuditEntity = 'pet' | 'pet_field' | 'tenant';
export type AuditAction = 'create' | 'update' | 'delete';

export type TenantLinks = {
  whatsapp?: string | null;
  instagram?: string | null;
  website?: string | null;
};

export type Database = {
  public: {
    Tables: {
      camu_nfc_tenants: {
        Row: {
          id: string;
          slug: string;
          name: string;
          logo_url: string | null;
          primary_color: string | null;
          links: Json;
          status: TenantStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          logo_url?: string | null;
          primary_color?: string | null;
          links?: Json;
          status?: TenantStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          logo_url?: string | null;
          primary_color?: string | null;
          links?: Json;
          status?: TenantStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      camu_nfc_tenant_users: {
        Row: {
          tenant_id: string;
          user_id: string;
          role: TenantRole;
          created_at: string;
        };
        Insert: {
          tenant_id: string;
          user_id: string;
          role: TenantRole;
          created_at?: string;
        };
        Update: {
          tenant_id?: string;
          user_id?: string;
          role?: TenantRole;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'camu_nfc_tenant_users_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_tenants';
            referencedColumns: ['id'];
          },
        ];
      };
      camu_nfc_platform_admins: {
        Row: { user_id: string; created_at: string };
        Insert: { user_id: string; created_at?: string };
        Update: { user_id?: string; created_at?: string };
        Relationships: [];
      };
      camu_nfc_pets: {
        Row: {
          id: string;
          tenant_id: string;
          public_code: string;
          name: string;
          species: string | null;
          breed: string | null;
          photo_url: string | null;
          owner_name: string | null;
          owner_phone: string | null;
          address: string | null;
          notes: string | null;
          lost_mode: boolean;
          published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          public_code: string;
          name: string;
          species?: string | null;
          breed?: string | null;
          photo_url?: string | null;
          owner_name?: string | null;
          owner_phone?: string | null;
          address?: string | null;
          notes?: string | null;
          lost_mode?: boolean;
          published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          public_code?: string;
          name?: string;
          species?: string | null;
          breed?: string | null;
          photo_url?: string | null;
          owner_name?: string | null;
          owner_phone?: string | null;
          address?: string | null;
          notes?: string | null;
          lost_mode?: boolean;
          published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'camu_nfc_pets_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_tenants';
            referencedColumns: ['id'];
          },
        ];
      };
      camu_nfc_pet_fields: {
        Row: {
          id: string;
          pet_id: string;
          label: string;
          value: string | null;
          type: PetFieldType;
          is_public: boolean;
          position: number;
        };
        Insert: {
          id?: string;
          pet_id: string;
          label: string;
          value?: string | null;
          type?: PetFieldType;
          is_public?: boolean;
          position?: number;
        };
        Update: {
          id?: string;
          pet_id?: string;
          label?: string;
          value?: string | null;
          type?: PetFieldType;
          is_public?: boolean;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'camu_nfc_pet_fields_pet_id_fkey';
            columns: ['pet_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_pets';
            referencedColumns: ['id'];
          },
        ];
      };
      camu_nfc_admin_audit: {
        Row: {
          id: string;
          actor_id: string;
          tenant_id: string;
          entity: AuditEntity;
          entity_id: string | null;
          action: AuditAction;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string;
          tenant_id: string;
          entity: AuditEntity;
          entity_id?: string | null;
          action: AuditAction;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string;
          tenant_id?: string;
          entity?: AuditEntity;
          entity_id?: string | null;
          action?: AuditAction;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'camu_nfc_admin_audit_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_tenants';
            referencedColumns: ['id'];
          },
        ];
      };
      camu_nfc_tags: {
        Row: {
          id: string;
          tenant_id: string;
          code: string;
          pet_id: string | null;
          status: TagStatus;
          batch_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          code: string;
          pet_id?: string | null;
          status?: TagStatus;
          batch_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          code?: string;
          pet_id?: string | null;
          status?: TagStatus;
          batch_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'camu_nfc_tags_tenant_id_fkey';
            columns: ['tenant_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_tenants';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'camu_nfc_tags_pet_id_fkey';
            columns: ['pet_id'];
            isOneToOne: false;
            referencedRelation: 'camu_nfc_pets';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      camu_nfc_current_tenant_id: { Args: Record<never, never>; Returns: string };
      camu_nfc_current_role: { Args: Record<never, never>; Returns: string };
      camu_nfc_is_platform_admin: {
        Args: Record<never, never>;
        Returns: boolean;
      };
      camu_nfc_public_tag_state: {
        Args: { p_slug: string; p_code: string };
        Returns: string | null;
      };
      camu_nfc_tenant_has_tags: {
        Args: { p_tenant_id: string };
        Returns: boolean;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

export type Tenant = Database['public']['Tables']['camu_nfc_tenants']['Row'];
export type TenantUser =
  Database['public']['Tables']['camu_nfc_tenant_users']['Row'];
export type Pet = Database['public']['Tables']['camu_nfc_pets']['Row'];
export type PetField =
  Database['public']['Tables']['camu_nfc_pet_fields']['Row'];
export type Tag = Database['public']['Tables']['camu_nfc_tags']['Row'];
export type AdminAuditEntry =
  Database['public']['Tables']['camu_nfc_admin_audit']['Row'];
