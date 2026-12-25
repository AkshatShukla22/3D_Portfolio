import { test, expect } from '@playwright/test';

const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==';

test('admin uploads a large image separately and saves gallery order', async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('portfolio_admin_token', 'test-token'));
  const project = {
    _id: 'project-1', title: 'Test Project', slug: 'test-project', category: 'Web App',
    shortDescription: 'A test project', longDescription: 'A test project',
    images: [
      { url: tinyPng, cloudinaryId: 'portfolio/projects/old-one', caption: 'First', order: 1 },
      { url: tinyPng, cloudinaryId: 'portfolio/projects/old-two', caption: 'Second', order: 2 },
    ],
  };
  let uploadBytes = 0;
  let savedPayload;
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (pathname.endsWith('/projects/images') && method === 'POST') {
      uploadBytes = route.request().postDataBuffer().length;
      await route.fulfill({ json: {
        success: true,
        data: { url: tinyPng, cloudinaryId: 'portfolio/projects/new-one', caption: 'large.webp' },
      } });
      return;
    }
    if (pathname.endsWith('/projects/project-1') && method === 'PUT') {
      savedPayload = route.request().postDataJSON();
      await route.fulfill({ json: { success: true, data: project } });
      return;
    }
    const data = pathname.endsWith('/projects') ? [project]
      : pathname.endsWith('/hero') ? { name: 'Tester', titles: ['Developer'], contactLinks: [] }
        : [];
    await route.fulfill({ json: { success: true, data } });
  });

  await page.goto('/admin');
  await page.getByRole('navigation', { name: 'Admin Navigation Tabs' }).getByRole('button', { name: /Curated Works/ }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const dialog = page.getByRole('dialog');

  const rawImageBytes = await dialog.locator('input[type="file"]').evaluate(async (input) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1250;
    canvas.height = 1250;
    const context = canvas.getContext('2d');
    const image = context.createImageData(canvas.width, canvas.height);
    for (let index = 0; index < image.data.length; index += 4) {
      image.data[index] = Math.random() * 255;
      image.data[index + 1] = Math.random() * 255;
      image.data[index + 2] = Math.random() * 255;
      image.data[index + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'large.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return file.size;
  });
  expect(rawImageBytes).toBeGreaterThan(4.5 * 1024 * 1024);
  await expect(dialog.getByText('3 Images')).toBeVisible();

  const cards = dialog.locator('[draggable="true"]');
  await cards.nth(2).dragTo(cards.first());
  await dialog.getByRole('button', { name: /Save Changes/ }).click();

  await expect.poll(() => savedPayload).toBeTruthy();
  expect(uploadBytes).toBeLessThan(3.2 * 1024 * 1024);
  expect(savedPayload.existingImages.map((image) => image.cloudinaryId)).toEqual([
    'portfolio/projects/new-one',
    'portfolio/projects/old-one',
    'portfolio/projects/old-two',
  ]);
  expect(savedPayload.existingImages.map((image) => image.order)).toEqual([1, 2, 3]);
});
