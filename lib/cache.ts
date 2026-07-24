import { revalidateTag } from 'next/cache';

/**
 * Cache da página pública (design D7).
 *
 * O modo "pet perdido" precisa aparecer em segundos: cache longo transformaria
 * a funcionalidade mais crítica do produto em informação obsoleta. Por isso a
 * revalidação é por tag, disparada nas Server Actions de gravação, com um TTL
 * curto apenas como rede de segurança.
 */
export const PUBLIC_PROFILE_TTL_SECONDS = 60;

export const petTag = (petId: string) => `pet:${petId}`;

/**
 * A resolução da rota parte de slug + código, não do id do pet, então a
 * entrada de cache é indexada por eles. As duas tags são invalidadas juntas:
 * `pet:<id>` é o identificador estável para quem tem o pet em mãos.
 */
export const profileTag = (slug: string, code: string) =>
  `profile:${slug}:${code}`;

export function revalidatePet(
  petId: string,
  slug: string,
  publicCode: string,
): void {
  revalidateTag(petTag(petId));
  revalidateTag(profileTag(slug, publicCode));
}
