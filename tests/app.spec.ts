import { expect, test } from '@playwright/test';

test('home renders four modes and topic cards', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('今天，想探索点什么');
  await expect(page.locator('.mode-card')).toHaveCount(4);
  await expect(page.locator('.topic-card')).toHaveCount(4);
});

test('mode switching opens chat and sends offline question', async ({ page }) => {
  await page.goto('/');
  await page.locator('.mode-card-english').click();
  await expect(page.locator('.chat-page-heading h1')).toContainText('英语口语');
  await page.locator('.quick-prompts button').first().click();
  await expect(page.locator('.message-assistant').last()).toContainText('panda');
});

test('homework quiz gives hint and checks answer', async ({ page }) => {
  await page.goto('/?mode=homework');
  await page.locator('.mode-card-homework, .mode-nav button').filter({ hasText: '作业辅导' }).first().click();
  await page.locator('.quiz-option').first().click();
  await page.getByRole('button', { name: '检查思路' }).click();
  await expect(page.locator('.practice-feedback.success')).toBeVisible();
});

test('settings dialog opens and install dialog explains PWA', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar-settings').click();
  await expect(page.locator('#modal-title')).toContainText('家长与语音设置');
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await page.locator('.heading-install').click();
  await expect(page.locator('#modal-title')).toContainText('把星芽放到桌面');
});

test('saved view and growth view render', async ({ page }) => {
  await page.goto('/');
  await page.locator('.main-nav button').filter({ hasText: '我的收藏' }).click();
  await expect(page.locator('h1')).toContainText('口袋');
  await page.locator('.main-nav button').filter({ hasText: '成长足迹' }).click();
  await expect(page.locator('h1')).toContainText('好奇心正在发芽');
});

test('no horizontal overflow on mobile', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
