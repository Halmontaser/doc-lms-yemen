import { test, expect } from '@playwright/test';

test.describe('Social Hub End-to-End', () => {
  test('Login, Create, Edit, and Delete Post', async ({ page }) => {
    // 1. Navigate to the login page (or directly to social if it redirects)
    await page.goto('http://localhost:3000/login'); // Adjust URL if necessary

    // 2. Login
    await page.fill('input[type="email"]', 'demo@test.com');
    await page.fill('input[type="password"]', 'passord123!');
    // Look for a submit button. Usually has text like "تسجيل الدخول" or is a button type
    await page.click('button[type="submit"]');

    // 3. Navigate to Social Hub
    await page.goto('http://localhost:3000/social');

    // Wait for the feed to load
    await expect(page.locator('text=تحميل المزيد').first()).toBeVisible({ timeout: 10000 }).catch(() => {});

    // 4. Create a new post
    // Assuming there is a button that opens the modal, something like "مشاركة الآن" or a Plus icon
    const createButton = page.locator('button', { hasText: 'مشاركة' }).first();
    if (await createButton.isVisible()) {
        await createButton.click();
    } else {
        await page.click('button:has(.lucide-plus)');
    }

    // Fill the textarea
    const uniqueText = `Test post from E2E ${Date.now()}`;
    await page.fill('textarea', uniqueText);
    await page.click('button:has-text("نشر التحديث")'); // Text from CreatePostModal.tsx

    // Verify it appeared in the feed
    await expect(page.locator(`text=${uniqueText}`)).toBeVisible();

    // 5. Edit the post
    // Click the edit pencil icon on the FIRST post (which should be ours)
    await page.locator('.lucide-edit2').first().click();
    const editedText = `${uniqueText} - EDITED`;
    await page.fill('textarea', editedText);
    await page.click('button:has-text("حفظ التعديل")');

    // Verify the edited text is visible
    await expect(page.locator(`text=${editedText}`)).toBeVisible();

    // 6. Delete the post
    page.on('dialog', dialog => dialog.accept()); // Accept the confirm() dialog
    await page.locator('.lucide-trash2').first().click();

    // Verify it is gone
    await expect(page.locator(`text=${editedText}`)).not.toBeVisible();
  });
});
