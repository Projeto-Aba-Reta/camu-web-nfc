import { describe, expect, it } from 'vitest';

import { normalizePhone } from '@/lib/phone';
import {
  petFieldSchema,
  petSchema,
  slugSchema,
  tenantBrandingSchema,
} from '@/lib/validation';

describe('slug do tenant', () => {
  it('aceita o formato documentado', () => {
    expect(slugSchema.parse('petshop-amigo')).toBe('petshop-amigo');
  });

  it.each(['Petshop', 'petshop amigo', 'petshóp', 'pet_shop', 'pet/shop'])(
    'rejeita %s',
    (slug) => {
      expect(slugSchema.safeParse(slug).success).toBe(false);
    },
  );

  // O slug ocupa a raiz do domínio: colidir com uma rota da aplicação
  // exigiria migrar um cliente que já tem tags gravadas (design D11).
  it.each(['login', 'app', 'admin', 'api'])(
    'rejeita o slug reservado %s',
    (slug) => {
      expect(slugSchema.safeParse(slug).success).toBe(false);
    },
  );
});

describe('branding do tenant', () => {
  it('rejeita cor fora do formato #RRGGBB', () => {
    const result = tenantBrandingSchema.safeParse({
      name: 'Petshop Amigo',
      primary_color: 'verde',
      links: { whatsapp: '', instagram: '', website: '' },
    });
    expect(result.success).toBe(false);
  });

  it('aceita branding vazio e normaliza o WhatsApp', () => {
    const result = tenantBrandingSchema.parse({
      name: 'Petshop Amigo',
      primary_color: '',
      links: { whatsapp: '(11) 99000-0000', instagram: '', website: '' },
    });

    expect(result.primary_color).toBeNull();
    expect(result.links.whatsapp).toBe('+5511990000000');
    expect(result.links.instagram).toBeNull();
  });
});

describe('pet', () => {
  const base = {
    name: 'Thor',
    species: '',
    breed: '',
    owner_name: '',
    owner_phone: '',
    address: '',
    notes: '',
    published: false,
    lost_mode: false,
  };

  it('exige o nome', () => {
    const result = petSchema.safeParse({ ...base, name: '  ' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(['name']);
  });

  it('aceita pet só com nome', () => {
    const result = petSchema.parse(base);
    expect(result.name).toBe('Thor');
    expect(result.owner_phone).toBeNull();
  });

  it('rejeita telefone que não permite discagem', () => {
    const result = petSchema.safeParse({ ...base, owner_phone: '1234' });
    expect(result.success).toBe(false);
  });

  it('bloqueia o modo perdido sem telefone do tutor', () => {
    const result = petSchema.safeParse({ ...base, lost_mode: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(['lost_mode']);
  });

  it('permite o modo perdido com telefone', () => {
    const result = petSchema.parse({
      ...base,
      owner_phone: '(11) 98888-7777',
      lost_mode: true,
    });
    expect(result.lost_mode).toBe(true);
    expect(result.owner_phone).toBe('+5511988887777');
  });
});

describe('campos personalizados', () => {
  const base = { label: 'Veterinário', type: 'text' as const, is_public: true, position: 0 };

  it('exige rótulo', () => {
    expect(petFieldSchema.safeParse({ ...base, label: '  ' }).success).toBe(false);
  });

  it('valida telefone, url e data conforme o tipo', () => {
    expect(
      petFieldSchema.safeParse({ ...base, type: 'phone', value: 'abc' }).success,
    ).toBe(false);
    expect(
      petFieldSchema.safeParse({ ...base, type: 'url', value: 'camu3d.com.br' })
        .success,
    ).toBe(false);
    expect(
      petFieldSchema.safeParse({ ...base, type: 'date', value: 'ontem' }).success,
    ).toBe(false);
    expect(
      petFieldSchema.safeParse({
        ...base,
        type: 'phone',
        value: '(11) 95555-4444',
      }).success,
    ).toBe(true);
  });

  it('nasce privado quando a visibilidade não é informada', () => {
    const field = petFieldSchema.parse({ label: 'Microchip', value: '123' });
    expect(field.is_public).toBe(false);
  });
});

describe('telefone', () => {
  it('completa o DDI brasileiro', () => {
    expect(normalizePhone('11988887777')).toBe('+5511988887777');
    expect(normalizePhone('(11) 3888-7777')).toBe('+551138887777');
  });

  it('preserva outros DDIs', () => {
    expect(normalizePhone('+351912345678')).toBe('+351912345678');
  });

  it('recusa o que não dá para discar', () => {
    expect(normalizePhone('123')).toBeNull();
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });
});
