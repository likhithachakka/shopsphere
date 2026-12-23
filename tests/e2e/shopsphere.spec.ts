import { test, expect } from '@playwright/test';

test.describe('ShopSphere E2E User Journeys', () => {
  test('customer browses storefront, searches, signs in, manages cart & coupon, checks admin RBAC', async ({
    page,
  }) => {
    // 1. Homepage renders curated hero & categories
    await page.goto('/');
    await expect(page.getByText('ShopSphere').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /Objects designed for calm/i })).toBeVisible();
    await expect(page.getByText('Featured Pieces')).toBeVisible();

    // 2. Navigate to catalog & search
    await page.goto('/shop?q=Headphones');
    await expect(page.getByText('Sora ANC Studio Headphones')).toBeVisible();

    // 3. Open product detail page
    await page.getByText('Sora ANC Studio Headphones').first().click();
    await expect(page.getByRole('heading', { name: 'Sora ANC Studio Headphones' })).toBeVisible();
    await expect(page.getByText('Customer Reviews')).toBeVisible();

    // 4. Sign in as seeded customer
    await page.goto('/login');
    await page.fill('#login-email', 'customer@shopsphere.dev');
    await page.fill('#login-password', 'Customer@ShopSphere2026!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/');

    // 5. Verify customer cannot access admin dashboard (redirected to /)
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin$/);

    // 6. Add product to cart and verify coupon preview
    await page.goto('/products/sora-anc-studio-headphones');
    await page.getByRole('button', { name: 'Add to Bag' }).click();
    await expect(page.getByRole('dialog', { name: 'Shopping Bag' })).toBeVisible();
    await page.getByRole('button', { name: 'View Cart' }).click();
    await expect(page.getByRole('heading', { name: 'Shopping Bag' })).toBeVisible();

    await page.getByPlaceholder('Promo code').fill('WELCOME10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(/Discount \(WELCOME10\)/)).toBeVisible();
  });

  test('admin signs in and views live analytics dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#login-email', 'admin@shopsphere.dev');
    await page.fill('#login-password', 'Admin@ShopSphere2026!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin/);
    await expect(page.getByRole('heading', { name: 'Dashboard Overview' })).toBeVisible();
    await expect(page.getByText('Total Revenue')).toBeVisible();
    await expect(page.getByText('Low Stock Alerts')).toBeVisible();
  });
});
