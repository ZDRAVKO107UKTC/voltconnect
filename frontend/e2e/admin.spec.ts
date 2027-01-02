import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('admin dashboard shows KPIs and charts', async ({ page }) => {
  await login(page, 'admin@voltconnect.demo');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText('Свободни конектори')).toBeVisible();
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
});

test('admin pages load without errors', async ({ page }) => {
  await login(page, 'admin@voltconnect.demo');
  for (const path of ['/admin/stations', '/admin/users', '/admin/tariffs', '/admin/analytics', '/admin/reports', '/admin/logs', '/admin/settings', '/maintenance', '/admin/ocpp', '/admin/reservations', '/admin/sessions']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByText('Възникна грешка')).toHaveCount(0);
  }
});

test('technician sees the maintenance board but not user management', async ({ page }) => {
  await login(page, 'technician@voltconnect.demo');
  await expect(page).toHaveURL(/\/maintenance/);
  await expect(page.getByRole('region', { name: 'Отворени' })).toBeVisible();
  await page.goto('/admin/users');
  await expect(page.getByText('Нямате достъп до тази страница')).toBeVisible();
});

test('command palette opens with Ctrl+K and navigates', async ({ page }) => {
  await login(page, 'admin@voltconnect.demo');
  // The login page stays on screen briefly after the URL changes; the shortcut is active once the app layout is shown.
  await expect(page.locator('[aria-keyshortcuts~="Control+K"]')).toBeVisible();
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox');
  await expect(box).toBeFocused();
  await box.fill('OCPP');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/admin\/ocpp/);
});

test('OCPP monitor never shows raw idTag values', async ({ page }) => {
  await login(page, 'admin@voltconnect.demo');
  const msgs: { payload: string }[] = await page.evaluate(async () => {
    const rr = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    const token = rr.ok ? ((await rr.json()) as { accessToken: string }).accessToken : null;
    const r = await fetch('/api/v1/admin/ocpp-messages?size=500', { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: 'include' });
    return r.ok ? r.json() : [];
  });
  expect(msgs.length).toBeGreaterThan(0);
  const withTag = msgs.filter((m) => m.payload.includes('"idTag"'));
  for (const m of withTag) expect(m.payload).toMatch(/"idTag":"•+[^"]{0,2}"/);
  await page.goto('/admin/ocpp');
  await expect(page.getByRole('heading', { name: 'OCPP монитор' })).toBeVisible();
  await page.getByRole('region', { name: 'Поток' }).locator('tbody tr').first().click();
  await expect(page.getByText('Correlation ID').first()).toBeVisible();
});
