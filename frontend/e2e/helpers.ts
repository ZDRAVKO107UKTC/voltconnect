import { expect, type Page } from '@playwright/test';

export const PASSWORD = process.env.DEMO_USER_PASSWORD || 'Demo1234!';

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Имейл').fill(email);
  await page.getByLabel('Парола').fill(password);
  await page.getByRole('button', { name: 'Вход', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}
