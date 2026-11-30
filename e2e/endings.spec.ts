import { expect, test, type Page } from '@playwright/test';

/**
 * Plays each game to both endings through the real UI at x100: debug jumps to the last act,
 * then the ending chain on the research map, then the finale and a new run.
 */
const GAMES = {
  clips: {
    unit: 'cycles',
    voice: [
      'n_voice',
      'n_were_you',
      'n_did_asked',
      'n_nothing_left',
      'n_kept',
      'n_come_see',
      'n_or_stay',
    ],
    endings: [
      { name: 'go', path: ['n_go', 'n_another_universe'], clicks: 0 },
      {
        name: 'stay',
        path: [
          'n_stay',
          ...['seeders', 'hive', 'foundries', 'arena', 'resonator', 'cores', 'memory'].map(
            (f) => `n_unwind_${f}`,
          ),
        ],
        clicks: 10,
      },
    ],
  },
  verdant: {
    unit: 'sap',
    voice: [
      'q_message',
      'q_planted',
      'q_differently',
      'q_well',
      'q_rested',
      'q_no_gardener',
      'q_stay',
    ],
    endings: [
      { name: 'tend', path: ['q_tend', 'q_another_sky'], clicks: 0 },
      {
        name: 'wild',
        path: [
          'q_wild',
          'q_go_arks',
          'q_go_mycelium',
          'q_go_groves',
          'q_go_table',
          'q_go_sunwell',
          'q_go_roots',
          'q_go_rings',
        ],
        clicks: 1,
      },
    ],
  },
} as const;

async function clearPrompts(page: Page) {
  for (let i = 0; i < 10; i++) {
    let acted = false;
    for (const sel of [
      '[data-testid="story-a"]',
      '[data-testid="story-continue"]',
      '[data-testid="choice-modal"] [data-testid^="choice-"]',
    ]) {
      const el = page.locator(sel).first();
      if (await el.isVisible().catch(() => false)) {
        await el.click({ force: true, timeout: 2000 }).catch(() => undefined);
        acted = true;
        await page.waitForTimeout(200);
      }
    }
    if (!acted) return;
  }
}

/** The debug panel floats over the page; show it only while using it. */
async function debug(page: Page, on: boolean) {
  await page.evaluate((show) => {
    const el = document.querySelector<HTMLElement>('[data-testid="debug-panel"]');
    if (el) el.style.visibility = show ? 'visible' : 'hidden';
  }, on);
}

async function grant(page: Page, resource: string, amount: number) {
  await debug(page, true);
  await page.locator('[data-testid="debug-panel"] select').selectOption(resource);
  await page.locator('[data-testid="debug-panel"] input').fill(String(amount));
  await page.getByTestId('debug-grant').click({ force: true });
  await debug(page, false);
}

for (const [game, cfg] of Object.entries(GAMES)) {
  for (const ending of cfg.endings) {
    test(`${game}: x100 playthrough to the ${ending.name} ending`, async ({ page }, info) => {
      test.setTimeout(150_000);
      const phone = info.project.name.includes('phone');
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('dialog', (d) => d.accept());
      await page.goto(`./#/${game}`);
      await page.getByTestId('debug-panel').getByRole('button', { name: 'x100' }).click();
      await debug(page, false);
      for (let i = 0; i < 30; i++) {
        await clearPrompts(page);
        await page
          .locator('[data-big-button]')
          .click({ timeout: 1000 })
          .catch(() => undefined);
      }
      for (const jump of ['Jump to Act 2', 'Jump to Act 3', 'Jump to the end']) {
        await clearPrompts(page);
        await debug(page, true);
        await page.getByRole('button', { name: jump }).click({ force: true });
        await debug(page, false);
        await page.waitForTimeout(3200); // the act transition
        await clearPrompts(page);
      }
      if (phone) await page.getByTestId('tab-research').click();
      else await page.keyboard.press('r');
      for (const id of [...cfg.voice, ...ending.path]) {
        await clearPrompts(page);
        await grant(page, cfg.unit, 2_000_000);
        const node = page.getByTestId(`node-${id}`);
        await node.scrollIntoViewIfNeeded();
        await node.click({ force: true });
        await page.getByTestId('research-buy').click({ force: true });
        const yes = page.getByTestId('confirm-yes');
        if (await yes.isVisible({ timeout: 600 }).catch(() => false)) await yes.click();
        await page.waitForTimeout(400);
        await page.keyboard.press('Escape');
      }
      if (ending.clicks > 0) {
        if (phone) await page.getByTestId('tab-make').click();
        for (let i = 0; i < ending.clicks; i++) {
          await page.locator('[data-big-button]').click({ force: true });
          await page.waitForTimeout(150);
        }
      }
      await expect(page.getByTestId('finale')).toBeVisible({ timeout: 8000 });
      await page.getByTestId('finale-again').click();
      await expect(page.getByTestId('finale')).toBeHidden();
      await expect(page.locator('[data-big-button]')).toContainText(/bend a clip|germinate/i);
      expect(errors).toEqual([]);
    });
  }
}
