import { test, expect } from '@playwright/test';

const makeEntries = count => Array.from({ length: count }, (_, index) => ({
  _id: String(index + 1), institution: `Institute ${index + 1}`, degree: 'Computer Science & Engineering',
  fieldOfStudy: 'Software Engineering', startYear: '2021', endYear: '2025', status: 'Completed',
  summary: 'Learning to build thoughtful software through practical projects and a strong foundation in computer science.',
  highlights: ['Algorithms', 'Database Systems', 'Software Engineering', 'Web Technologies'], logoUrl: '', order: index,
}));

async function mockApi(page, entries) {
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data = [];
    if (path.endsWith('/education')) data = entries;
    if (path.endsWith('/hero')) data = { name: 'Portfolio Tester', titles: ['Developer'], contactLinks: [] };
    await route.fulfill({ json: { success: true, data } });
  });
}

for (const count of [1, 5]) {
  test(`${count} education spreads turn forward and reverse`, async ({ page }) => {
    await mockApi(page, makeEntries(count));
    await page.goto('/');
    const book = page.locator('#education');
    await expect(book.locator('[data-side="left"]')).toHaveCount(count);
    await book.evaluate(section => window.scrollTo({ top: section.offsetTop + section.offsetHeight - innerHeight - 2, behavior: 'instant' }));
    await expect(book).toHaveAttribute('data-turned', String(count), { timeout: 18000 });
    await expect(book).toHaveAttribute('data-turning', 'none');
    await book.evaluate(section => window.scrollTo({ top: section.offsetTop, behavior: 'instant' }));
    await expect(book).toHaveAttribute('data-turned', '0', { timeout: 18000 });
  });
}

test('an empty book hides the section', async ({ page }) => {
  await mockApi(page, []);
  await page.goto('/');
  await expect(page.locator('#education')).toHaveCount(0);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 650 }, { width: 390, height: 844 }]) {
  test(`bounded text fits pages at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const entries = makeEntries(2);
    entries[0] = { ...entries[0], institution: 'International Institute of Advanced Science and Technology Studies', degree: 'Bachelor of Technology in Computer Science and Software Engineering', fieldOfStudy: 'Advanced Software Engineering and Computer Science Research', summary: 'Professional learning through practical software projects, collaborative research, advanced computer science theory and modern engineering tools. Building reliable applications with thoughtful design, testing, effective communication and a commitment to continuous improvement.', highlights: Array(4).fill('Advanced Software Engineering').map((text, i) => text + i) };
    await mockApi(page, entries);
    await page.goto('/');
    const book = page.locator('#education');
    await expect(book.locator('[data-side="left"]')).toHaveCount(2);
    const overflow = await book.locator('[data-side]').evaluateAll(pages => pages.map(page => ({ side: page.dataset.side, overflow: page.scrollHeight - page.clientHeight })));
    expect(overflow.filter(page => page.overflow > 2)).toEqual([]);
  });
}

test('reduced motion exposes the ordered readable education list', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockApi(page, makeEntries(5));
  await page.goto('/');
  const list = page.getByRole('list', { name: 'Education qualifications' });
  await expect(list.getByRole('heading')).toHaveCount(5);
  await expect(list).toBeVisible();
});

test('admin adds, edits, reorders and confirms deletion', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('portfolio_admin_token', 'test-token'));
  const entries = makeEntries(2);
  await mockApi(page, entries);
  let orderedIds;
  await page.route('**/api/education/reorder', async route => { orderedIds = route.request().postDataJSON().orderedIds; await route.fulfill({ json: { success: true } }); });
  await page.route('**/api/education/1', async route => {
    if (route.request().method() === 'DELETE') await route.fulfill({ json: { success: true } });
    else await route.fulfill({ json: { success: true, data: { ...entries[0], institution: 'Updated Institute' } } });
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: /Education/ }).click();
  const list = page.getByRole('list', { name: 'Education page order' });
  await expect(list.getByRole('heading').first()).toHaveText('Institute 1');
  await page.getByRole('button', { name: 'Move Institute 2 earlier' }).click();
  await expect(list.getByRole('heading').first()).toHaveText('Institute 2');
  await expect.poll(() => orderedIds).toEqual(['2', '1']);
  await page.getByRole('button', { name: 'Drag Institute 1 to reorder' }).dragTo(list.locator(':scope > li').first());
  await expect.poll(() => orderedIds).toEqual(['1', '2']);
  await page.getByRole('button', { name: 'Add education', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a new chapter' });
  await dialog.getByLabel('Institute name').fill('New Institute');
  await dialog.getByLabel(/What did you study/).fill('B.Tech');
  await dialog.getByLabel('Short description').fill(Array(36).fill('one').join(' '));
  await expect(dialog.getByRole('button', { name: 'Add to book' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Institute 1', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Institute name').fill('Updated Institute');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(list.getByRole('heading').first()).toHaveText('Updated Institute');
  await page.getByRole('button', { name: 'Delete Updated Institute' }).click();
  await expect(page.getByRole('dialog', { name: 'Remove this education?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep entry' }).click();
  await expect(list.getByRole('heading')).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete Updated Institute' }).click();
  await page.getByRole('button', { name: 'Remove entry', exact: true }).click();
  await expect(list.getByRole('heading')).toHaveCount(1);
});
