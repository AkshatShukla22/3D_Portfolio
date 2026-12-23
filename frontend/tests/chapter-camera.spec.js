import { expect, test } from '@playwright/test';
import { chapterFrame, getActiveChapters, poseFrameAtTime } from '../src/features/car/studioStageConfig.js';

const chapters = getActiveChapters();

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({
    json: { success: true, data: route.request().url().endsWith('/hero') ? {} : [] },
  }));
});

for (const [width, height, unveilScreens] of [[1440, 900, 1.9], [390, 844, 1.65]]) {
  test(`the unveil keeps its original scroll pace at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const stage = page.locator('[data-runway-root]');
    await expect(stage.locator('video')).toHaveAttribute('data-ready', 'true');
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), height * unveilScreens / 2);
    await expect.poll(async () => Math.abs(Number(await stage.getAttribute('data-reveal-frame')) - 360)).toBeLessThanOrEqual(1);
    await expect(stage).toHaveAttribute('data-active-chapter', 'hero');
  });
}

test('a wheel burst lands once, then a fresh gesture advances once', async ({ page }) => {
  await page.goto('/#about');
  const stage = page.locator('[data-runway-root]');
  const video = stage.locator('video');
  await expect(stage).toHaveAttribute('data-active-chapter', 'about');
  await expect(video).toHaveAttribute('data-motion', 'hold');
  const input = await page.context().newCDPSession(page);
  for (const [sign, id] of [[1, 'projects'], [1, 'skills'], [-1, 'projects']]) {
    // Send at trackpad cadence, independently of the decoder's presentation rate.
    await Promise.all([660, 240, 125, 65, 32, 12, 4].map(async (delta, i) => {
      await new Promise(resolve => setTimeout(resolve, i * 18));
      await input.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 10, y: 60, deltaX: 0, deltaY: sign * delta });
    }));
    await expect(stage).toHaveAttribute('data-active-chapter', id);
    await expect(video).toHaveAttribute('data-motion', 'hold');
  }
});

test.describe('phone gestures', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a long swipe and its momentum land on the adjacent chapter', async ({ page, context }) => {
    await page.goto('/#about');
    const stage = page.locator('[data-runway-root]');
    await expect(stage).toHaveAttribute('data-active-chapter', 'about');
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 15, y: 685 }] });
    for (let y = 625; y >= 85; y -= 60) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 15, y }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(stage).toHaveAttribute('data-active-chapter', 'projects');
    await expect(stage.locator('video')).toHaveAttribute('data-motion', 'hold');
    await expect(stage).toHaveAttribute('data-active-chapter', 'projects');
  });
});

test('reversing into the unveil resumes slow-motion scrubbing from the landed pose', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#about');
  const stage = page.locator('[data-runway-root]');
  const video = stage.locator('video');
  await expect(stage).toHaveAttribute('data-active-chapter', 'about');
  await expect(video).toHaveAttribute('data-motion', 'hold');
  const scrollTo = top => page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top);
  await scrollTo(1500);
  await expect(video).toHaveAttribute('data-motion', 'travel');
  await scrollTo(1360);
  await expect(stage).toHaveAttribute('data-active-chapter', 'hero');
  await expect(video).toHaveAttribute('data-motion', 'hold');
  const pose = Number(await stage.getAttribute('data-reveal-frame'));
  expect(Math.round(poseFrameAtTime(await video.evaluate(el => el.currentTime)))).toBe(pose);

  await video.evaluate(el => el.addEventListener('filmphase', () => {
    if (el.dataset.motion === 'coast') el.dataset.resumedCoast = 'true';
  }));
  await scrollTo(1300);
  await expect(video).toHaveAttribute('data-resumed-coast', 'true');
  await expect(video).toHaveAttribute('data-motion', 'hold');
  expect(poseFrameAtTime(await video.evaluate(el => el.currentTime))).toBeLessThan(pose);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`chapter camera settles and holds in both directions at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/#about');
    const stage = page.locator('[data-runway-root]');
    const video = stage.locator('video');
    async function expectShot(id) {
      await expect(stage).toHaveAttribute('data-active-chapter', id);
      const frame = chapterFrame(chapters.find(chapter => chapter.id === id));
      await expect(video).toHaveAttribute('data-motion', 'hold');
      await expect.poll(async () => {
        const time = await video.evaluate(el => el.paused && !el.seeking ? el.currentTime : null);
        return time === null ? null : Math.round(poseFrameAtTime(time));
      }).toBe(frame);
    }

    await expectShot('about');
    const start = await page.evaluate(() => scrollY);
    const projectTop = await stage.locator('[data-chapter-anchor="projects"]').evaluate(el => scrollY + el.getBoundingClientRect().top);
    const spacing = projectTop - start;
    expect(spacing).toBeLessThanOrEqual(228);
    await video.evaluate(el => {
      el.dataset.seeks = '0';
      el.addEventListener('seeking', () => el.dataset.seeks = String(Number(el.dataset.seeks) + 1));
      el.addEventListener('ratechange', () => {
        if (!el.paused && el.playbackRate < .9) el.dataset.slowLanding = 'true';
      });
    });
    await page.mouse.move(8, 20);
    await page.mouse.wheel(0, Math.ceil(.62 * spacing));
    await expectShot('projects');
    await expect(video).toHaveAttribute('data-slow-landing', 'true');
    expect(Number(await video.getAttribute('data-seeks'))).toBeLessThan(4);
    await video.evaluate(el => { el.addEventListener('seeking', () => el.dataset.unexpectedSeek = 'true', { once: true }); });
    for (const delta of [22, -36, 15]) {
      await page.evaluate(async dy => {
        scrollBy({ top: dy, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, delta);
      await expect(stage).toHaveAttribute('data-active-chapter', 'projects');
    }
    expect(await video.getAttribute('data-unexpected-seek')).toBeNull();
    await video.evaluate(el => { delete el.dataset.slowLanding; el.dataset.seeks = '0'; });
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), start);
    await expectShot('about');
    await expect(video).toHaveAttribute('data-slow-landing', 'true');
    expect(Number(await video.getAttribute('data-seeks'))).toBeLessThan(4);
  });
}
