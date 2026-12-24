import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const login = process.env.TRACKER_TEST_LOGIN;
const password = process.env.TRACKER_TEST_PASSWORD;

test.beforeEach(() => {
  if (!login || !password) {
    throw new Error('Set TRACKER_TEST_LOGIN and TRACKER_TEST_PASSWORD for a provisioned test account.');
  }
});

async function signIn(page) {
  await page.getByLabel('Username or email').fill(login);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Equipment inventory' })).toBeVisible();
}

test('authenticated CRUD persists and updates a second tab over WebSockets', async ({ page, context }) => {
  const equipmentName = 'Test ROV ' + randomUUID();
  const sockets = [];
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const second = await context.newPage();
  second.on('pageerror', error => pageErrors.push(error.message));
  second.on('websocket', socket => sockets.push(socket.url()));

  await page.goto('/');
  await signIn(page);
  await second.goto('/');
  await expect(second.getByText('Live', { exact: true })).toBeVisible();
  expect(sockets.some(url => /^wss?:/.test(url) && url.includes('/hubs/equipment'))).toBe(true);

  const stats = second.getByRole('region', { name: 'Equipment statistics' });
  const availableCount = stats.locator('.stat').filter({ hasText: 'Available' }).locator('.stat-number');
  await expect(availableCount).toHaveText(/^\d+$/);
  const initiallyAvailable = Number(await availableCount.textContent());
  const rows = page.getByRole('row').filter({ hasText: equipmentName });
  const remoteRows = second.getByRole('row').filter({ hasText: equipmentName });
  try {
    await page.getByRole('button', { name: 'Add equipment' }).click();
    await page.getByRole('button', { name: 'Save equipment' }).click();
    await expect(page.getByText('Enter an equipment name.')).toBeVisible();
    await page.getByLabel('Equipment name').fill(equipmentName);
    await page.getByLabel('Equipment type').fill('Imaging sonar');
    await page.getByRole('button', { name: 'Save equipment' }).click();
    await expect(page.getByText('Equipment added.')).toBeVisible();
    await expect(remoteRows.getByText('Available', { exact: true })).toBeVisible();
    await expect(availableCount).toHaveText(String(initiallyAvailable + 1));
    await page.reload();
    await expect(rows).toBeVisible();
    const assetId = await rows.locator('.equipment-id').textContent();
    await page.getByRole('searchbox').fill(assetId);
    await expect(rows).toBeVisible();
    await page.getByRole('searchbox').clear();

    await page.getByRole('button', { name: 'Edit ' + equipmentName }).click();
    await page.getByRole('dialog').getByLabel('Status').selectOption('In use');
    await page.getByRole('button', { name: 'Save equipment' }).click();
    await expect(page.getByText('Equipment updated.')).toBeVisible();
    await expect(remoteRows.getByText('In use', { exact: true })).toBeVisible();
    await expect(availableCount).toHaveText(String(initiallyAvailable));

    await page.getByRole('button', { name: /^In use/ }).click();
    await expect(page.getByLabel('Filter by status')).toHaveValue('In use');
    await expect(rows).toBeVisible();
    await page.getByRole('button', { name: /^Total equipment/ }).click();
    await expect(page.getByLabel('Filter by status')).toHaveValue('');

    await page.getByRole('searchbox').fill(equipmentName);
    await page.getByLabel('Filter by status').selectOption('Maintenance');
    await expect(page.getByText('No matching equipment')).toBeVisible();
    await page.getByLabel('Filter by status').selectOption('In use');
    await expect(rows).toBeVisible();

    for (const width of [1440, 768, 375, 320]) {
      await page.setViewportSize({ width, height: 820 });
      await expect(rows).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }

    await page.getByRole('button', { name: 'Delete ' + equipmentName }).click();
    await expect(page.getByRole('dialog')).toContainText(equipmentName);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(rows).toBeVisible();
    await page.getByRole('button', { name: 'Delete ' + equipmentName }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete equipment' }).click();
    await expect(page.getByText('Equipment deleted.')).toBeVisible();
    await expect(remoteRows).toHaveCount(0);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(second.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    const response = await page.request.get('/api/equipment');
    if (response.ok()) {
      const items = await response.json();
      const item = items.find(entry => entry.name === equipmentName);
      if (item) {
        const tokenResponse = await page.request.get('/api/auth/csrf');
        const { token } = await tokenResponse.json();
        await page.request.delete('/api/equipment/' + item.id, { headers: { 'X-CSRF-TOKEN': token } });
      }
    }
  }
});

test('inventory shows loading and retries after an API error', async ({ page }) => {
  let failRequests = true;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/api/equipment', async route => {
    if (!failRequests) return route.continue();
    await gate;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/');
  try {
    await signIn(page);
    await expect(page.getByText(/Loading equipment/)).toBeVisible();
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
  } finally {
    release();
  }

  await expect(page.getByRole('alert')).toContainText('The server could not complete the request.');
  failRequests = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText(/Loading equipment/)).toHaveCount(0);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
});

test('the live connection recovers after an unexpected WebSocket closure', async ({ page }) => {
  let socket;
  let connectionCount = 0;
  await page.routeWebSocket(/\/hubs\/equipment\?/, client => {
    socket = client;
    client.connectToServer();
    connectionCount++;
  });

  await page.goto('/');
  await signIn(page);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/hubs/equipment/negotiate?**', async route => {
    await gate;
    await route.continue();
  });

  try {
    const initialCount = connectionCount;
    await socket.close({ code: 1011, reason: 'Test interruption' });
    await expect(page.getByText('Reconnecting', { exact: true })).toBeVisible();
    release();
    await expect(page.getByText('Live', { exact: true })).toBeVisible({ timeout: 15000 });
    expect(connectionCount).toBeGreaterThan(initialCount);
  } finally {
    release();
  }
});
