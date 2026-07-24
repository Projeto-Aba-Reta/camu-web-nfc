import { z } from 'zod';

import { isDialablePhone, normalizePhone } from '@/lib/phone';

/**
 * O slug do cliente ocupa a raiz do domínio (`/{client}/{code}`), então as
 * rotas próprias da aplicação não podem ser slugs de cliente (design D11).
 * Descobrir esse conflito tarde significaria migrar um cliente que já tem tags
 * gravadas — daí a lista explícita, repetida também como constraint no banco.
 */
export const RESERVED_SLUGS = ['login', 'app', 'admin', 'api'] as const;

const emptyToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

const optionalText = (max: number) =>
  z.preprocess(
    emptyToNull,
    z.string().trim().max(max, `Máximo de ${max} caracteres`).nullable(),
  );

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'O slug precisa de ao menos 2 caracteres')
  .max(48, 'O slug pode ter no máximo 48 caracteres')
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Use apenas letras minúsculas, números e hífen (ex.: petshop-amigo)',
  )
  .refine(
    (value) => !RESERVED_SLUGS.includes(value as (typeof RESERVED_SLUGS)[number]),
    { message: `Slug reservado pela plataforma: ${RESERVED_SLUGS.join(', ')}` },
  );

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Informe uma cor no formato #RRGGBB');

const urlField = z.preprocess(
  emptyToNull,
  z.url('Informe uma URL completa (https://…)').nullable(),
);

export const tenantLinksSchema = z.object({
  whatsapp: z.preprocess(
    emptyToNull,
    z
      .string()
      .nullable()
      .refine((value) => value === null || isDialablePhone(value), {
        message: 'Informe um telefone discável, com DDD',
      })
      .transform((value) => (value === null ? null : normalizePhone(value))),
  ),
  instagram: urlField,
  website: urlField,
});

export const tenantCreateSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do cliente').max(120),
  slug: slugSchema,
});

export const tenantSlugUpdateSchema = z.object({
  slug: slugSchema,
});

export const tenantBrandingSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do cliente').max(120),
  primary_color: z.preprocess(emptyToNull, hexColorSchema.nullable()),
  links: tenantLinksSchema,
});

export const tenantUserLinkSchema = z.object({
  email: z.email('Informe um e-mail válido'),
  role: z.enum(['client_admin', 'client_member']),
});

export const petFieldTypeSchema = z.enum(['text', 'phone', 'url', 'date']);

export const petFieldSchema = z
  .object({
    id: z.uuid().optional(),
    label: z.string().trim().min(1, 'O rótulo do campo é obrigatório').max(60),
    value: optionalText(500),
    type: petFieldTypeSchema.default('text'),
    is_public: z.boolean().default(false),
    position: z.number().int().min(0).default(0),
  })
  .superRefine((field, ctx) => {
    if (!field.value) return;

    if (field.type === 'phone' && !isDialablePhone(field.value)) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Informe um telefone discável, com DDD',
      });
    }

    if (field.type === 'url' && !/^https?:\/\/\S+$/.test(field.value)) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Informe uma URL completa (https://…)',
      });
    }

    if (field.type === 'date' && Number.isNaN(Date.parse(field.value))) {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Informe uma data válida',
      });
    }
  });

export const petSchema = z
  .object({
    name: z.string().trim().min(1, 'O nome do pet é obrigatório').max(80),
    species: optionalText(60),
    breed: optionalText(60),
    owner_name: optionalText(120),
    owner_phone: z.preprocess(
      emptyToNull,
      z
        .string()
        .nullable()
        .refine((value) => value === null || isDialablePhone(value), {
          message: 'Informe um telefone discável, com DDD (ex.: (11) 98888-7777)',
        })
        .transform((value) => (value === null ? null : normalizePhone(value))),
    ),
    address: optionalText(240),
    notes: optionalText(1000),
    published: z.boolean().default(false),
    lost_mode: z.boolean().default(false),
  })
  .superRefine((pet, ctx) => {
    // Uma página de pet perdido sem telefone não leva a lugar nenhum: quem
    // encontrou o animal fica sem saída (spec pet-profile, task 5.3).
    if (pet.lost_mode && !pet.owner_phone) {
      ctx.addIssue({
        code: 'custom',
        path: ['lost_mode'],
        message:
          'O modo perdido exige um telefone do tutor cadastrado, para que quem encontrar o pet consiga avisar.',
      });
    }
  });

export type PetInput = z.infer<typeof petSchema>;
export type PetFieldInput = z.infer<typeof petFieldSchema>;
export type TenantBrandingInput = z.infer<typeof tenantBrandingSchema>;

/** A validação de imagem vive em `lib/image.ts` — sem zod, para o formulário
 * poder usá-la no navegador. */
export {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  validateImage,
} from '@/lib/image';
