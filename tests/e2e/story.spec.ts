import { expect, test, type Page } from '@playwright/test';

const story = (page: Page) => page.locator('html');
const press = (page: Page, name: string) => page.getByRole('button', { name }).click();

/** Presses Continue through any dialogue until the story reaches `state`. */
async function playTo(page: Page, state: string): Promise<void> {
  await expect(async () => {
    const next = page.getByRole('button', { name: 'Continue' });
    if (await next.isVisible()) await next.click({ timeout: 500 });
    await expect(story(page)).toHaveAttribute('data-story', state, { timeout: 50 });
  }).toPass({ timeout: 60_000, intervals: [100] });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`plays from beginning to end and again (motion: ${reducedMotion})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion });

    await page.goto('/?speed=8');
    await press(page, 'Begin');

    await playTo(page, 'apologyChoice');
    await press(page, 'Not yet');
    await expect(story(page)).toHaveAttribute('data-story', 'apologyNotYet');
    await page.waitForTimeout(1500); // twelve story seconds: it must simply wait
    await expect(story(page)).toHaveAttribute('data-story', 'apologyNotYet');
    await press(page, "I'm ready");
    await press(page, 'I accept your apology');

    await playTo(page, 'flowerChoice');
    await press(page, 'Not yet');
    await expect(story(page)).toHaveAttribute('data-story', 'flowerNotYet');
    await press(page, "I'm ready");
    await press(page, 'Yes, please!');

    await playTo(page, 'doorInvitation');
    await expect(async () => {
      const next = page.getByRole('button', { name: 'Continue' });
      if (await next.isVisible()) await next.click({ timeout: 500 });
      await page.getByRole('button', { name: "Let's go" }).click({ timeout: 300 });
    }).toPass({ timeout: 30_000, intervals: [100] });

    await playTo(page, 'finale');
    await press(page, 'Watch again');
    await expect(story(page)).toHaveAttribute('data-story', 'opening');
    await press(page, 'Begin');
    await playTo(page, 'apologyChoice');

    // Starting again in the middle of a scene is safe too.
    await press(page, 'Start again');
    await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
