import { describe, expect, it } from 'vitest';

import {
  CODE_ALPHABET,
  CODE_LENGTH,
  generateCode,
  isValidCode,
  normalizeCode,
} from '@/lib/codes';

describe('geração de código (task 11.4)', () => {
  it('gera 8 caracteres do alfabeto reduzido', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateCode();
      expect(code).toHaveLength(CODE_LENGTH);
      expect(code).toMatch(new RegExp(`^[${CODE_ALPHABET}]{8}$`));
    }
  });

  it('não usa caracteres ambíguos', () => {
    const ambiguous = ['0', 'o', '1', 'l', 'O', 'L', 'I'];
    for (const char of ambiguous) {
      expect(CODE_ALPHABET).not.toContain(char);
    }
  });

  it('gera códigos não sequenciais', () => {
    const first = generateCode();
    const second = generateCode();
    expect(first).not.toEqual(second);

    // Códigos de dois cadastros seguidos não podem ser deriváveis um do outro.
    const differing = [...first].filter(
      (char, index) => char !== second[index],
    ).length;
    expect(differing).toBeGreaterThan(1);
  });

  it('normaliza a capitalização da URL para minúsculo', () => {
    expect(normalizeCode('  A7KD93XY ')).toBe('a7kd93xy');
  });

  it('reconhece código válido e recusa fora do alfabeto', () => {
    expect(isValidCode('a7kd93xy')).toBe(true);
    expect(isValidCode('A7KD93XY')).toBe(true);
    expect(isValidCode('a7kd93x')).toBe(false);
    expect(isValidCode('a7kd93x0')).toBe(false);
    expect(isValidCode('a7kd93xl')).toBe(false);
  });
});

describe('retry em colisão de código (task 11.4)', () => {
  type InsertResult = { data: unknown; error: { code: string } | null };

  /** Client mínimo que devolve violação de unicidade nas N primeiras tentativas. */
  function clientFailingTimes(failures: number) {
    let calls = 0;
    const attempted: string[] = [];

    const client = {
      from() {
        return {
          insert(payload: { code: string }) {
            attempted.push(payload.code);
            return {
              select() {
                return {
                  single(): Promise<InsertResult> {
                    calls += 1;
                    return Promise.resolve(
                      calls <= failures
                        ? { data: null, error: { code: '23505' } }
                        : { data: { id: 'tag-1', code: payload.code }, error: null },
                    );
                  },
                };
              },
            };
          },
        };
      },
    };

    return { client, attempted, calls: () => calls };
  }

  it('tenta outro código quando o banco recusa por unicidade', async () => {
    const { issueTag } = await import('@/lib/tags');
    const { client, attempted } = clientFailingTimes(2);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tag = await issueTag(client as any, { tenantId: 'tenant-1' });

    expect(attempted).toHaveLength(3);
    expect(new Set(attempted).size).toBe(3);
    expect(tag.code).toBe(attempted[2]);
  });

  it('propaga erros que não são colisão, sem repetir', async () => {
    const { issueTag, TagError } = await import('@/lib/tags');

    const client = {
      from: () => ({
        insert: () => ({
          select: () => ({
            single: () =>
              Promise.resolve({
                data: null,
                error: { code: '42501', message: 'permission denied' },
              }),
          }),
        }),
      }),
    };

    await expect(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      issueTag(client as any, { tenantId: 'tenant-1' }),
    ).rejects.toBeInstanceOf(TagError);
  });

  it('desiste depois de esgotar as tentativas', async () => {
    const { issueTag, TagError } = await import('@/lib/tags');
    const { client } = clientFailingTimes(Number.POSITIVE_INFINITY);

    await expect(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      issueTag(client as any, { tenantId: 'tenant-1' }),
    ).rejects.toBeInstanceOf(TagError);
  });
});
