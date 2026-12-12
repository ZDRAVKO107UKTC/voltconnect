import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('public landing shows live network stats and the map loads stations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Бъдещето е свързано');
  await expect(page.getByText(/от \d+ станции на линия/)).toBeVisible();
  await page.getByRole('link', { name: 'Открий зарядна станция' }).first().click();
  await expect(page).toHaveURL(/\/map/);
  await expect(page.getByText(/\d+ станции/)).toBeVisible();
  await expect(page.locator('.vg-marker, .vg-cluster').first()).toBeVisible();
});

test('registration validates input and creates an account', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Регистрация', exact: true }).last().click();
  await expect(page.getByText('Задължително поле').first()).toBeVisible();
  const email = `e2e.${Date.now()}@example.test`;
  await page.getByLabel('Име', { exact: true }).fill('Тест');
  await page.getByLabel('Фамилия').fill('Потребител');
  await page.getByLabel('Имейл').fill(email);
  await page.getByLabel('Парола', { exact: true }).fill('Secret123');
  await page.getByLabel('Потвърдете паролата').fill('Secret123');
  await page.getByText('Приемам политиката за поверителност').click();
  await page.getByRole('button', { name: 'Регистрация', exact: true }).last().click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Тест');
});

test('customer cannot open admin pages', async ({ page }) => {
  await login(page, 'customer@voltconnect.demo');
  await page.goto('/admin/users');
  await expect(page.getByText('Нямате достъп до тази страница')).toBeVisible();
});

test('customer starts and stops a charging session through OCPP', async ({ page }) => {
  await login(page, 'customer9@voltconnect.demo');
  await page.goto('/map');
  // pick the first online station with a free connector via the API the page uses
  const stations = await page.evaluate(async () => (await fetch('/api/v1/stations/map?onlyAvailable=true')).json());
  const target = stations.find((s: { commStatus: string; operationalStatus: string }) => s.commStatus === 'ONLINE' && s.operationalStatus === 'ACTIVE');
  test.skip(!target, 'no online station available (is the simulator running?)');
  await page.goto(`/stations/${target.id}`);
  await page.getByRole('button', { name: 'Стартирай зареждане' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Стартирай зареждане' }).click();
  await expect(page).toHaveURL(/\/charging/, { timeout: 45_000 });
  await expect(page.getByText('Симулирани данни').first()).toBeVisible();
  await expect(page.getByRole('img', { name: /Доставена енергия|Заряд/ })).toBeVisible();
  await expect(page.getByText(/kWh/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Прекрати зареждането' }).click();
  await page.getByRole('button', { name: 'Потвърди' }).click();
  await expect(page.getByText('Разписка за зареждане')).toBeVisible({ timeout: 45_000 });
});

test('map station panel shows the connector matrix', async ({ page }) => {
  await page.goto('/map');
  await page.getByRole('list', { name: 'Списък' }).getByRole('button').first().click();
  await expect(page.getByRole('list', { name: 'Конектори' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Навигация' })).toBeVisible();
});
