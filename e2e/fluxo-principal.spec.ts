import { expect, test } from '@playwright/test';

/**
 * Fluxo principal do produto (task 11.5):
 * login → cadastrar pet → campo personalizado → publicar → abrir a URL pública
 * → ativar o modo perdido e ver o banner.
 *
 * Requer o app rodando contra um Supabase com o seed aplicado:
 *
 *   npm run db:seed
 *   npx playwright install chromium
 *   npx playwright test
 */

const EMAIL = process.env.E2E_EMAIL ?? 'dono@petshopamigo.local';
const PASSWORD = process.env.E2E_PASSWORD ?? 'petshop-123';
const SLUG = process.env.E2E_SLUG ?? 'petshop-amigo';

test('do cadastro do pet ao modo perdido na página pública', async ({
  page,
}) => {
  const petName = `E2E Thor ${Date.now()}`;

  await test.step('login', async () => {
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(EMAIL);
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { name: 'Pets' })).toBeVisible();
  });

  await test.step('cadastrar pet publicado com campo personalizado', async () => {
    await page.getByRole('link', { name: 'Cadastrar pet' }).first().click();

    await page.getByLabel('Nome', { exact: true }).fill(petName);
    await page.getByLabel('Telefone do tutor').fill('(11) 98888-7777');

    await page
      .getByRole('button', { name: '+ Adicionar campo personalizado' })
      .click();
    await page.getByLabel('Rótulo do campo 1').fill('Veterinário');
    await page.getByLabel('Valor do campo 1').fill('(11) 95555-4444');
    await page.getByLabel('Mostrar na página pública').check();

    await page.getByLabel('Publicar o perfil (URL pública ativa)').check();
    await page.getByRole('button', { name: 'Cadastrar pet' }).click();

    await expect(page.getByRole('heading', { name: petName })).toBeVisible();
  });

  const code = await test.step('capturar o código público', async () => {
    const text = await page.getByText(/^Código /).innerText();
    const match = text.match(/Código\s+([a-z2-9]{8})/);
    expect(match).not.toBeNull();
    return match![1];
  });

  await test.step('a página pública mostra o perfil', async () => {
    const publicPage = await page.context().newPage();
    await publicPage.goto(`/${SLUG}/${code}`);

    await expect(
      publicPage.getByRole('heading', { name: petName }),
    ).toBeVisible();
    await expect(publicPage.getByRole('link', { name: 'Ligar' })).toBeVisible();
    await expect(publicPage.getByText('Veterinário')).toBeVisible();
    await expect(
      publicPage.getByLabel('Aviso de pet perdido'),
    ).toHaveCount(0);

    await publicPage.close();
  });

  await test.step('ativar o modo perdido', async () => {
    await page.getByLabel('Pet perdido').check();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Alterações salvas.')).toBeVisible();
  });

  await test.step('a página pública destaca o pet perdido', async () => {
    const publicPage = await page.context().newPage();
    await publicPage.goto(`/${SLUG}/${code}`);

    const banner = publicPage.getByLabel('Aviso de pet perdido');
    await expect(banner).toBeVisible();
    await expect(
      banner.getByRole('heading', { name: `${petName} está perdido?` }),
    ).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Ligar' })).toBeVisible();

    await publicPage.close();
  });

  await test.step('limpeza: excluir o pet criado', async () => {
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Excluir pet' }).click();
    await expect(page.getByRole('heading', { name: 'Pets' })).toBeVisible();
  });
});
