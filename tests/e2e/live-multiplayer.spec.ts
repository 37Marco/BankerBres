import { expect, test } from '@playwright/test';

const liveBaseUrl = process.env.LIVE_E2E_BASE_URL;

test('host reload and two independent players join the live Firebase game', async ({ browser }) => {
  test.setTimeout(120_000);
  test.skip(liveBaseUrl === undefined, 'Set LIVE_E2E_BASE_URL to run against the deployed app.');
  const baseUrl = liveBaseUrl as string;
  const hostContext = await browser.newContext();
  const firstPlayerContext = await browser.newContext();
  const secondPlayerContext = await browser.newContext();
  const host = await hostContext.newPage();
  const firstPlayer = await firstPlayerContext.newPage();
  const secondPlayer = await secondPlayerContext.newPage();

  for (const [label, page] of [['host', host], ['player-1', firstPlayer], ['player-2', secondPlayer]] as const) {
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        console.log(`[${label}:${message.type()}] ${message.text()}`);
      }
    });
    page.on('pageerror', (error) => console.log(`[${label}:pageerror] ${error.message}`));
  }

  try {
    await host.goto(`${baseUrl}/#/`);
    await host.getByRole('button', { name: /Spiel erstellen/ }).click();
    await expect(host.getByRole('heading', { name: 'Deine Firma. Deine Geschichte. Dein Chaos.' })).toBeVisible();
    await host.getByLabel('Markenname', { exact: true }).fill('E2E Marke');
    await host.getByLabel('Unternehmensname', { exact: true }).fill('E2E Unternehmen');
    await host.getByLabel('Börsenkürzel', { exact: true }).fill('E2E');
    await host.getByRole('button', { name: 'Lobby erstellen', exact: true }).click();
    await expect(host.getByText('LIVE VERBUNDEN')).toBeVisible({ timeout: 20_000 });
    const gameCode = host.url().match(/#\/host\/([A-Z0-9]+)/)?.[1];
    expect(gameCode).toBeDefined();

    await host.reload();
    await expect(host.getByText('LIVE VERBUNDEN')).toBeVisible({ timeout: 20_000 });
    await expect(host.getByText(/E2E Unternehmen/)).toBeVisible();

    await firstPlayer.goto(`${baseUrl}/#/join/${gameCode}`);
    await expect(firstPlayer.getByText(/E2E Unternehmen/)).toBeVisible({ timeout: 20_000 });
    await firstPlayer.getByLabel('Anzeigename').fill('E2E Spieler Eins');
    await firstPlayer.getByRole('button', { name: 'Partie beitreten' }).click();
    await expect(firstPlayer.getByText('Du bist dabei')).toBeVisible({ timeout: 30_000 });
    await expect(host.getByText('E2E Spieler Eins')).toBeVisible({ timeout: 10_000 });

    await secondPlayer.goto(`${baseUrl}/#/join/${gameCode}`);
    await secondPlayer.getByLabel('Anzeigename').fill('E2E Spieler Zwei');
    await secondPlayer.getByRole('button', { name: 'Partie beitreten' }).click();
    await expect(secondPlayer.getByText('Du bist dabei')).toBeVisible({ timeout: 30_000 });
    await expect(host.getByText('E2E Spieler Zwei')).toBeVisible({ timeout: 10_000 });

    await host.getByRole('button', { name: 'Partie starten' }).click();
    await expect(host.getByRole('button', { name: /Einführung überspringen/ })).toBeVisible({ timeout: 20_000 });
    await expect(firstPlayer).toHaveURL(new RegExp(`#\\/play\\/${gameCode}$`), { timeout: 20_000 });
    await expect(secondPlayer).toHaveURL(new RegExp(`#\\/play\\/${gameCode}$`), { timeout: 20_000 });
    await host.getByRole('button', { name: /berspringen/ }).click();
    await expect(host.getByText('JETZT ENTSCHEIDET IHR')).toBeVisible({ timeout: 20_000 });
    await expect(firstPlayer.getByText(/Gesamtverm/)).toBeVisible({ timeout: 20_000 });
    await expect(firstPlayer.getByText('Jetzt abstimmen')).toBeVisible();
    await expect(firstPlayer.getByRole('button', { name: 'Handeln' })).toHaveCount(0);
    await expect(firstPlayer.locator('.mobile-vote__options button')).toHaveCount(2);
  } finally {
    await Promise.all([
      hostContext.close(),
      firstPlayerContext.close(),
      secondPlayerContext.close(),
    ]);
  }
});
