import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
  });
});

test('Startseite ist ohne Firebase bedienbar', async ({ page }) => {
  await page.goto('./#/');

  await expect(page).toHaveTitle('BankerBres');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Übernehmt das Unternehmen');
  await expect(page.getByRole('button', { name: /Spiel erstellen/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Demo mit simulierten Spielern starten' })).toBeVisible();

  const code = page.getByLabel('Spielcode');
  await code.fill('ab-c 12!');
  await expect(code).toHaveValue('ABC12');
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await expect(page).toHaveURL(/#\/join\/ABC12$/);
});

test('Neue Partie führt Hosts zur Google-Anmeldung', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: /Spiel erstellen/ }).click();
  await expect(page.getByRole('heading', { name: /Deine Spiele/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mit Google als Host anmelden' })).toBeVisible();
  await expect(page.getByText(/Mitspieler brauchen weiterhin kein Konto/)).toBeVisible();
});

test('Demo wechselt von der Einführung in den Entscheidungsbildschirm', async ({ page }) => {
  await page.goto('./#/demo');

  await expect(page.getByRole('button', { name: 'Einführung überspringen' })).toBeVisible();
  await page.getByRole('button', { name: 'Sound aus' }).click();
  await expect(page.getByRole('button', { name: 'Sound an' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Vorlesen aus' }).click();
  await expect(page.getByRole('button', { name: 'Vorlesen an' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Einführung überspringen' }).click();

  await expect(page.getByText('JETZT ENTSCHEIDET IHR')).toBeVisible();
  await expect(page.getByText('Handel pausiert · jetzt abstimmen')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abstimmung auswerten' })).toBeVisible();

  await page.getByRole('button', { name: 'Host' }).click();
  await expect(page.getByRole('button', { name: 'Vorlesen ausschalten' })).toBeVisible();
  await page.getByRole('button', { name: 'Spiel pausieren' }).click();
  await expect(page.locator('.pause-overlay')).toContainText('MARKT PAUSIERT');

  await page.getByRole('button', { name: 'Host' }).click();
  await page.getByRole('button', { name: 'Spiel fortsetzen' }).click();
  await expect(page.getByText('MARKT PAUSIERT')).toHaveCount(0);
});

test('unabhängige Browserkontexte teilen keinen lokalen Demostand', async ({ browser }) => {
  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();

  try {
    await Promise.all([first.goto('./#/demo'), second.goto('./#/demo')]);
    await first.getByRole('button', { name: 'Einführung überspringen' }).click();

    await expect(first.getByText('JETZT ENTSCHEIDET IHR')).toBeVisible();
    await expect(second.getByRole('button', { name: 'Einführung überspringen' })).toBeVisible();
    await expect(second.getByText('JETZT ENTSCHEIDET IHR')).toHaveCount(0);
  } finally {
    await firstContext.close();
    await secondContext.close();
  }
});
