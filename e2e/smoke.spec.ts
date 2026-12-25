import { expect, test, type Page } from '@playwright/test';

/** TECH_SPEC §8 smoke tests, run once per game on desktop and phone. */

const GAMES = [
  { id: 'clips', title: 'IdleClips', machine: 'buy-autobender', headline: /clips/ },
  { id: 'verdant', title: 'Verdant Protocol', machine: 'buy-rack', headline: /sprouts/ },
] as const;

/** Answers any story card, choice or result screen with its first option. */
async function clearPrompts(page: Page) {
  for (let i = 0; i < 6; i++) {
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

async function headline(page: Page): Promise<number> {
  const text = await page.getByTestId('headline').innerText();
  const m = text.replace(/,/g, '').match(/[\d.]+/);
  return m ? Number(m[0]) : 0;
}

const overlay = (page: Page) =>
  page
    .locator('[data-testid="story-card"], [data-testid="choice-modal"]')
    .first()
    .isVisible()
    .catch(() => false);

async function press(page: Page, times: number) {
  const big = page.locator('[data-big-button]');
  for (let i = 0; i < times; i++) {
    if (await overlay(page)) await clearPrompts(page);
    await big.click({ timeout: 2000 }).catch(() => undefined);
  }
}

/** Presses until the headline reaches `target`, answering any story card on the way. */
async function pressUntil(page: Page, target: number) {
  for (let i = 0; i < 60 && (await headline(page)) < target; i++) await press(page, 5);
  if (await overlay(page)) await clearPrompts(page);
}

test('the launcher shows both games as separate cards', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page).toHaveTitle(/IdleClips/);
  for (const g of GAMES) {
    await expect(page.getByTestId(`card-${g.id}`)).toContainText(g.title);
    await expect(page.getByTestId(`play-${g.id}`)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

for (const g of GAMES) {
  test.describe(g.title, () => {
    test('deep link loads, the first press makes a unit, no network calls or console errors', async ({
      page,
    }) => {
      const external: string[] = [];
      page.on('request', (r) => {
        if (!r.url().startsWith('http://localhost')) external.push(r.url());
      });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      // CSP violations and failed loads surface as console errors.
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(`./#/${g.id}`);
      await expect(page.getByTestId('headline')).toContainText(g.headline);
      await expect(page.locator('[data-big-button]')).toBeVisible();
      await press(page, 3);
      await expect.poll(() => headline(page)).toBeGreaterThanOrEqual(3);
      expect(external).toEqual([]);
      expect(errors).toEqual([]);
    });

    test('a machine can be bought, and a reload restores the run', async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`./#/${g.id}`);
      const machine = page.getByTestId(g.machine);
      // Press until the first machine is affordable, the way a new player would.
      await expect
        .poll(
          async () => {
            await press(page, 4);
            return machine.getAttribute('data-affordable', { timeout: 200 }).catch(() => null);
          },
          { timeout: 100_000, intervals: [250] },
        )
        .toBe('true');
      await clearPrompts(page);
      await machine.click();
      await expect(machine).toContainText('x1');
      const before = await headline(page);
      await page.reload();
      await clearPrompts(page);
      await expect(page.getByTestId(g.machine)).toContainText('x1');
      expect(await headline(page)).toBeGreaterThanOrEqual(before);
    });

    test('export then import in a fresh browser restores the run', async ({ page, browser }) => {
      await page.goto(`./#/${g.id}`);
      await pressUntil(page, 12);
      const made = await headline(page);
      expect(made).toBeGreaterThanOrEqual(10);
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByTestId('export-save').click();
      const text = await page.getByTestId('export-text').inputValue();
      expect(text.length).toBeGreaterThan(20);

      const fresh = await (await browser.newContext()).newPage();
      await fresh.goto(`./#/${g.id}`);
      await expect(fresh.getByTestId('headline')).toBeVisible();
      expect(await headline(fresh)).toBe(0);
      await fresh.getByRole('button', { name: 'Settings' }).click();
      await fresh.getByTestId('import-text').fill(text);
      await fresh.getByTestId('import-save').click();
      await fresh.keyboard.press('Escape');
      await clearPrompts(fresh);
      await expect.poll(() => headline(fresh)).toBeGreaterThanOrEqual(made);

      // A malformed save is refused without breaking the game.
      await fresh.getByRole('button', { name: 'Settings' }).click();
      await fresh.getByTestId('import-text').fill('not a save');
      await fresh.getByTestId('import-save').click();
      await fresh.keyboard.press('Escape');
      expect(await headline(fresh)).toBeGreaterThanOrEqual(made);
    });

    test('classic text view: plays the same run, and the modern view picks it up', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(`./#/${g.id}/classic`);
      await expect(page.locator('[data-layout="classic"]')).toBeVisible();
      await expect(page.locator('canvas')).toHaveCount(0);
      const machine = page.getByTestId(g.machine);
      await expect
        .poll(
          async () => {
            await press(page, 4);
            return machine.getAttribute('aria-disabled', { timeout: 200 }).catch(() => 'missing');
          },
          { timeout: 100_000, intervals: [250] },
        )
        .toBeNull();
      await clearPrompts(page);
      await machine.click();
      const owned = page.getByTestId(g.machine.replace('buy-', 'owned-'));
      await expect(owned).toContainText('1 owned');
      const made = await headline(page);
      await page.getByTestId('modern-view').click();
      await clearPrompts(page);
      await expect(page.getByTestId(g.machine)).toContainText('x1');
      expect(await headline(page)).toBeGreaterThanOrEqual(made);
      expect(errors).toEqual([]);
    });

    test('explains each part behind a ? button, in both views', async ({ page, isMobile }) => {
      for (const path of [`./#/${g.id}`, `./#/${g.id}/classic`]) {
        await page.goto(path);
        await clearPrompts(page);
        const help = page.getByRole('button', { name: 'How it works: your next goal' });
        if (isMobile) await help.tap();
        else await help.hover();
        const box = page.getByTestId('help');
        await expect(box).toBeVisible();
        // Fully on screen, whatever the width.
        const rect = (await box.boundingBox())!;
        const width = page.viewportSize()!.width;
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        await page.keyboard.press('Escape');
        await expect(box).toHaveCount(0);
        await help.click();
        await expect(box).toBeVisible();
        await help.click();
        await expect(box).toHaveCount(0);
      }
    });

    test('shows the next goal, and plays back time away with a welcome-back card', async ({
      page,
      context,
    }) => {
      await page.goto(`./#/${g.id}`);
      await expect(page.getByTestId('goal')).toContainText(/\d/);
      await press(page, 6);
      await clearPrompts(page);
      await page.close(); // saves on the way out
      const next = await context.newPage();
      await next.goto('./#/');
      await next.evaluate((id) => {
        const key = `idleclips.save.${id}.v1`;
        const save = JSON.parse(localStorage.getItem(key) ?? '{}') as { savedAt: number };
        save.savedAt -= 3 * 3600;
        localStorage.setItem(key, JSON.stringify(save));
      }, g.id);
      await next.goto(`./#/${g.id}`);
      await expect(next.getByTestId('welcome-back')).toBeVisible({ timeout: 30_000 });
      await expect(next.getByTestId('welcome-back')).toContainText('away');
      await next.getByTestId('welcome-continue').click();
      await expect(next.getByTestId('welcome-back')).toHaveCount(0);
    });
  });
}

test('sound: effects and music start on the first click, and mute sticks', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { tones: number };
    w.tones = 0;
    const make = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function (this: AudioContext) {
      w.tones += 1;
      return make.call(this);
    };
  });
  const tones = () => page.evaluate(() => (window as unknown as { tones: number }).tones);
  await page.goto('#/clips');
  await clearPrompts(page);
  await press(page, 3);
  await expect.poll(tones).toBeGreaterThan(5);

  await page.getByTestId('mute').click();
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  const muted = await tones();
  await press(page, 3);
  await page.waitForTimeout(1500);
  expect(await tones()).toBe(muted);

  await page.reload();
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true');
});

test("LOOP's portrait sits by the console in IdleClips only", async ({ page }) => {
  await page.goto('#/clips');
  await clearPrompts(page);
  const mascot = page.getByTestId('mascot');
  await expect(mascot).toBeVisible();
  await expect(mascot).toHaveAttribute('data-mood', /curious|pleased/);
  expect(await mascot.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  await page.goto('#/verdant');
  await expect(page.getByTestId('headline')).toContainText(/sprouts/);
  await expect(mascot).toHaveCount(0);
});

test('Directive cards and the act screen carry pictures', async ({ page }) => {
  await page.goto('#/clips');
  await clearPrompts(page);
  await page.goto('#/');
  await page.evaluate(() => {
    const file = JSON.parse(localStorage.getItem('idleclips.save.clips.v1') ?? '{}');
    file.state.resources.trust = '5';
    file.savedAt = Math.floor(Date.now() / 1000);
    localStorage.setItem('idleclips.save.clips.v1', JSON.stringify(file));
  });
  await page.goto('#/clips');
  const card = page.getByTestId('choice-d_steady');
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() => card.locator('img').evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
});

test('advice and briefing show; holding a price arrow repeats; a clip rush pays', async ({
  page,
}) => {
  await page.goto('#/clips');
  await clearPrompts(page);
  await expect(page.getByTestId('advice')).toBeVisible();
  await expect(page.getByTestId('brief')).toBeVisible();
  await page.goto('#/');
  await page.evaluate(() => {
    const file = JSON.parse(localStorage.getItem('idleclips.save.clips.v1') ?? '{}');
    file.state.counts.autobender = 1;
    file.state.systems.frenzy = { next: 0 };
    file.savedAt = Math.floor(Date.now() / 1000);
    localStorage.setItem('idleclips.save.clips.v1', JSON.stringify(file));
  });
  await page.goto('#/clips');
  await clearPrompts(page);

  // Holding the price arrow moves it several steps.
  const raise = page.getByRole('button', { name: 'Raise Price', exact: true });
  const price = async () =>
    Number((await raise.locator('xpath=..').innerText()).replace(/[^\d.]/g, ''));
  const before = await price();
  await raise.hover();
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  expect(await price()).toBeGreaterThan(before + 0.02);

  await page.getByTestId('frenzy-start').click();
  const start = await headline(page);
  // The whole field is on screen, including on a phone.
  await expect(page.getByTestId('frenzy')).toBeInViewport({ ratio: 0.95 });
  // And nothing lies on top of it.
  const uncovered = await page.getByTestId('frenzy').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.top + 6, r.bottom - 6].every((y) =>
      el.contains(document.elementFromPoint(r.left + 20, y)),
    );
  });
  expect(uncovered).toBe(true);
  await page.getByTestId('frenzy-item').first().click({ force: true });
  await expect.poll(() => headline(page)).toBeGreaterThan(start);
});
